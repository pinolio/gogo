/* 시즌 2 「촌장 부탁」 (선생님 12/24 11:47): 오늘의 부탁(날마다 3개 · 다 하면 전설 장비) · 마을 이야기(9개가 이어짐 · 끝내면 타이틀 「팔도의 은인」)
 *  저장 S.q = { d: 날짜(한국), k: [부탁 셋], n: [한 만큼], got: 보상 받음, let: 편지 받을 마을(지역 번호) 또는 -1, st: 끝낸 이야기 수, on: 지금 이야기 하는 중 }
 *  이야기의 한 걸음(step)은 사냥터에 다시 들어가면 그 이야기 처음부터. 역사 내용 = 한국민족문화대백과 · 한국학중앙연구원 위키에서 확인
 *  샛길 부탁(sidepath.js 40갈래)과 길가 부탁(mapquest.js 30개)도 같은 걸음(step)을 씀: A.s.sd = 그 갈래 · 샛길 끝 사람에게 말을 걸어 시작하고, 다 하면 그 사람에게 돌아가 보상 */
(function () {
  'use strict';
  const JS = window.GoRPGJobSkill, SD = window.GoRPGSide, spr = JS.spr, { tag, mark, banner, arrow } = window.GoRPGRoad.ui;
  /* 오늘의 부탁: 셋 = 사냥 하나 + 길 하나 + 심부름 하나 (날짜로 정해져서 모두에게 같은 부탁) · lv = 이 레벨부터 */
  const DAILY = {
    hunt: { g: 0, n: 30, t: '사냥터 몬스터 30마리 잡기', s: '어느 사냥터든 괜찮아요.' },
    wae: { g: 0, n: 15, lv: 5, t: '왜군 15명 물리치기', s: '이름에 왜군·왜장·왜성이 들어간 적이에요. 의주에서는 위쪽 길의 「귀주 벌판」에 있어요.' },
    chest: { g: 1, n: 2, t: '보물 상자 2개 열기', s: '사냥터 풀숲 어딘가에 숨어 있어요. 들어갈 때 「보물 상자가 있어요」라고 나오면 찾아보세요.' },
    help: { g: 1, n: 1, t: '길에서 만난 사람 도와주기', s: '사냥터를 다니면 상인, 길 잃은 아이, 약초 할머니를 만나요.' },
    gob: { g: 1, n: 1, lv: 10, t: '황금 도깨비 잡기', s: '혼자 사냥할 때 나와요. 달아나기 전에 잡아 주세요.' },
    let: { g: 2, n: 1, t: '옆 마을 이장님께 편지 전하기', s: '이장님께 편지를 받아서 옆 마을 이장 댁에 전해 주세요.' },
    boss: { g: 2, n: 1, lv: 12, t: '사냥터 대장 1마리 쓰러뜨리기', s: '번호가 10·20·30처럼 0으로 끝나는 사냥터에 있어요.' },
    far: { g: 2, n: 3, lv: 3, t: '서로 다른 사냥터 3곳 둘러보기', s: '사냥터마다 몬스터를 한 마리씩 잡으면 둘러본 것으로 쳐요.' }
  };
  /* 마을 이야기: 지역 순서대로 하나씩 · map = 사냥터 번호 · step = [하는 일, 숫자…] */
  const STORY = [
    { map: 4, name: '피란길의 보따리', year: '1592년 6월', ask: '임금님까지 의주로 피란을 오셨네. 그런데 이상하지? 왜군은 평양에 있다는데 여기에도 그림자 같은 왜군이 나타났어. 놀란 피란민들이 보따리를 잃어버렸다네. 좀 찾아 주겠나?', step: [['get', 6, 'q_bundle', '잃어버린 보따리 찾기']], end: '보따리를 모두 찾았어요!', his: '1592년 4월에 전쟁이 나자 선조 임금은 한양을 떠나 6월에 나라의 서쪽 끝 의주까지 피란했어요. 백성들도 짐을 이고 지고 길을 떠났답니다. 실제 왜군은 평양까지만 올라왔어요. 의주의 왜군은 요괴왕이 불러낸 그림자랍니다.' },
    { map: 18, name: '평양성 되찾기', year: '1593년 1월', ask: '이제 평양성을 되찾을 때일세! 성 밖 왜군 진지를 치고, 우리 깃발을 세워 주게.', step: [['kill', 12, '왜군 물리치기'], ['get', 4, 'q_flag', '평양성에 깃발 세우기', 'set']], end: '평양성에 우리 깃발이 휘날려요!', his: '1593년 1월, 조선군과 명나라군이 함께 평양성을 되찾았어요. 휴정(서산대사)과 유정(사명대사)이 이끄는 승병도 모란봉 쪽에서 용감하게 싸웠답니다.' },
    { map: 27, name: '행주산성의 돌', year: '1593년 2월', ask: '권율 장군이 행주산성에서 왜군과 맞서고 계시네. 화살이 떨어져 간다니, 성벽으로 돌을 날라 주게!', step: [['carry', 5, 'q_rock', '성벽으로 돌 나르기', 'q_wall']], end: '돌이 산처럼 쌓였어요!', his: '1593년 2월 행주대첩은 권율 장군이 훨씬 많은 왜군을 막아 낸 싸움이에요. 두 달쯤 뒤인 4월에 왜군은 한양에서 물러갔어요. 부녀자들이 치마에 돌을 담아 날랐다는 이야기가 전해 오지요. 다만 「행주치마」라는 말은 그보다 앞선 1500년대 책에도 나온답니다.' },
    { map: 31, name: '탄금대의 병사들', year: '1592년 4월', ask: '신립 장군의 군사가 탄금대에서 크게 졌다네. 강가에 흩어진 병사 셋을 찾아 모닥불까지 데려와 주게.', step: [['find', 3, 'q_soldier', '흩어진 병사 찾기', 'q_fire']], end: '병사들이 모두 돌아왔어요!', his: '1592년 4월 28일, 신립 장군은 충주 탄금대에서 강을 등지고 왜군과 싸우다 졌어요. 그 뒤 한양까지 길이 열리고 말았답니다.' },
    { map: 46, name: '남원성의 이름들', year: '1597년 8월', ask: '정유년에 이 성에서 많은 사람이 끝까지 싸웠네. 흩어진 이름패를 모아 비석 앞에 놓아 주겠나? 이름을 잊지 말아야지.', step: [['get', 5, 'q_name', '흩어진 이름패 모으기'], ['go', 1, 'q_stone', '비석 앞에 이름패 놓기']], end: '이름을 잊지 않을게요.', his: '1597년 8월 남원성에서 군사와 백성이 끝까지 싸우다 함께 목숨을 잃었어요. 남원의 「만인의총」은 그분들을 모신 무덤이랍니다.' },
    { map: 55, name: '진주성의 횃불', year: '1592년 10월', ask: '왜군이 진주성을 에워쌌네! 밤이 깊었으니 산마다 횃불을 밝혀 우리 편이 많아 보이게 해 주게. 서둘러야 하네!', step: [['get', 8, 'q_torch0', '산에 횃불 밝히기', 'lit', 100]], end: '산이 온통 횃불로 환해졌어요!', his: '1592년 10월 김시민 장군과 군사 약 3,800명이 진주성을 지켰어요. 곽재우 장군이 보낸 심대승과 의병 200여 명은 밤에 뒷산에서 횃불을 들고 뿔피리를 불어 왜군을 놀라게 했답니다.' },
    { map: 63, name: '학익진을 펼쳐라', year: '1592년 7월', ask: '한산도 앞바다에서 이순신 장군이 학이 날개를 편 모양으로 진을 치셨네. 깃발을 순서대로 세워 그 진을 연습해 보게!', step: [['order', 7, 'q_blue', '학익진 깃발 순서대로 세우기', 'set', 90]], end: '학이 날개를 활짝 폈어요!', his: '1592년 7월 8일 한산도 대첩에서 이순신 장군은 왜군 배를 넓은 바다로 꾀어낸 다음 학익진으로 에워싸 크게 이겼어요.' },
    { map: 75, name: '동래 부사의 부채', year: '1592년 4월', ask: '송상현 부사께서 성이 무너지기 전에 부채에 글을 써서 아버지께 보내셨다네. 왜군을 피해 이 부채를 전해 주게.', step: [['run', 1, 'q_fan', '부채를 무사히 전하기', 'q_soldier', 100]], end: '부채가 무사히 전해졌어요.', his: '1592년 4월 15일, 동래 부사 송상현은 항복하지 않고 끝까지 성을 지키다 목숨을 잃었어요. 마지막에 부채에 글을 써서 아버지께 보냈다고 전해져요.' },
    { map: 89, name: '부산진의 마지막 싸움', year: '1592년 4월', ask: '자네는 나라의 북쪽 끝에서 남쪽 끝까지 걸어, 드디어 전쟁의 첫날에 닿았네. 바로 여기 부산진일세. 이제 자네가 이 이야기를 끝내 주게. 왜군 선봉장이 몰려오고 있네!', step: [['wave', [6, 8], '왜군 선봉대 막아 내기'], ['wave', [1], '왜군 선봉장 쓰러뜨리기', 1]], end: '왜군 선봉장을 물리쳤어요!', his: '1592년 4월 13일 왜군의 배가 부산 앞바다를 뒤덮으며 임진왜란이 시작됐어요. 이튿날 정발 장군과 성안 사람들은 부산진성에서 끝까지 싸웠답니다.' }
  ];
  const SHARD = '이 땅의 시간이 조각났다네. 마을마다 서로 다른 날에 멈춰 있어. 자네가 가는 곳마다 멈춘 하루를 도와주게.';   // v432 의주 이야기를 마친 뒤 이장님 말 (마을마다 연도가 다른 까닭)
  const RW = { gold: 200, exp: 80, pot: 5 };   // 이야기 보상: 그 사냥터 몬스터 몇 마리 몫 · 물약 · 정예 장비 1개
  const day = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const rnd = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h >>> 0) / 4294967296; };

  function engine(X) {
    const { G, Fx, float } = X, A = { map: null, s: null };
    const M = () => G.map.M, near = (o, r) => Math.hypot(G.px - o.x, G.py - o.y) < r, vid = () => (G.room && G.room.village) || M().id, reg = () => { const m = /^v(\d)$/.exec(vid() || ''); return m ? +m[1] - 1 : -9; }, vis = () => (X.S().visited || []).filter(v => /^v\d$/.test(v)).map(v => +v.slice(1) - 1);
    const pick3 = (d, lv) => [0, 1, 2].map(g => { const L = Object.keys(DAILY).filter(k => DAILY[k].g === g && lv >= (DAILY[k].lv || 1) && (k !== 'let' || vis().length > 1)); return L.length ? L[Math.floor(rnd(d + 'g' + g) * L.length)] : 'help'; });
    const st = () => {
      const S = X.S(), q = S.q && typeof S.q === 'object' && !Array.isArray(S.q) ? S.q : (S.q = {}), d = day();
      q.st = Math.max(0, Math.min(STORY.length, Math.floor(+q.st || 0))); q.on = q.on && q.st < STORY.length ? 1 : 0;
      if ((!(q.d >= d) && !(q.d && !q.got && Array.isArray(q.k) && q.k.length === 3 && q.k.every(k => DAILY[k]) && Array.isArray(q.n) && all(q))) || !Array.isArray(q.k) || q.k.length !== 3 || q.k.some(k => !DAILY[k]) || !Array.isArray(q.n)) { q.d = d; q.k = pick3(d, S.lv); if (new Set(q.k).size < 3) q.k[2] = 'hunt' === q.k[0] ? 'chest' === q.k[1] ? 'help' : 'chest' : 'hunt'; q.n = [0, 0, 0]; q.got = 0; q.let = -1; q.far = []; }
      return q;
    };
    const need = (q, i) => DAILY[q.k[i]].n, done = (q, i) => q.n[i] >= need(q, i), all = q => [0, 1, 2].every(i => done(q, i));
    function bump(k, n) {
      const q = st(), i = q.k.indexOf(k); if (i < 0 || done(q, i)) return; q.n[i] = Math.min(need(q, i), q.n[i] + (n || 1)); X.dirty();
      if (done(q, i)) { X.ding(); X.say(all(q) ? '오늘의 부탁을 모두 끝냈어요! 이장님께 가서 전설 장비를 받으세요!' : `오늘의 부탁 끝: ${DAILY[k].t}`, 4); } else if (need(q, i) <= 5 || q.n[i] % 10 === 0) float(G.px, G.py - 108, `부탁 ${q.n[i]}/${need(q, i)}`, '#FFE98A');
    }

    /* ---- 마을 이야기 ---- */
    const spots = (lo, hi, f) => { f = f || { x: G.px, y: G.py }; const L = X.spots(G.map), a = L.filter(p => { const d = Math.hypot(p.x - f.x, p.y - f.y); return d > lo && d < hi; }); return a.length ? a : L; };
    const pick = L => L[Math.floor(Math.random() * L.length)];
    const open = p => { for (let j = 0; j <= 4; j++) for (let i = -1; i <= 1; i++) if (X.solid(p.x + i * 32, p.y + j * 32)) return false; return true; };   // 앞에 나무가 없어 잘 보이는 자리
    const scatter = (n, lo, hi, see) => { const o = [], W = G.map.w * 32; for (let i = 0; i < n; i++) { let b = null, bd = -1; let L = spots(lo, hi || W); if (see) { const Z = L.filter(open); if (Z.length > n * 4) L = Z; } for (let k = 0; k < 14; k++) { const p = pick(L), d = Math.min(...o.map(q => Math.hypot(q.x - p.x, q.y - p.y)), 9999); if (d > bd) { bd = d; b = p; } } o.push({ x: b.x, y: b.y }); } return o; };
    const cur = () => A.s.sd || STORY[A.s.i], BACK = ['back', 1], step = () => cur().step[A.s.k] || BACK;   // 샛길 부탁의 마지막 걸음 = 부탁한 사람에게 돌아가기
    const npcAt = () => (G.map && G.map.sideNpc) || null, sideOf = () => (G.map && !G.room && !G.duel ? SD.at(M()) : null), sideDone = R => !!(X.S().sq && X.S().sq[R.key]);
    function mob(boss, p) {
      const R = A.s.sd && A.s.sd.foe ? A.s.sd : null, def = Object.assign({}, R ? R.foe(boss) : boss ? X.mon(79) : X.mon(18), R ? { kind: 'aggro' } : { name: boss ? (A.s.sd ? '적 우두머리' : '왜군 선봉장') : A.s.sd ? '몰려온 적' : '왜군 선봉대', kind: 'aggro' }); const m = X.mk(def, M().rec); const h = boss ? 1.55 : 1;
      Object.assign(m, { qs: 1, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, aggro: true, spr: Object.assign({}, m.spr) }); if (boss) { m.max = m.hp = m.max * (R ? R.bossK : 22); m.atk = Math.round(m.atk * 1.5); m.spr.w *= h; m.spr.h *= h; } G.mons.push(m); Fx.burst(p.x, p.y - 26, 12, Fx.pal('fire')); return m;
    }
    function begin(k) {
      const s = A.s; s.k = k; s.n = 0; s.t = 0; s.pts = []; s.to = null; s.has = 0; s.hit = 0; s.mv = null; const [t, n, id, , id2, sec] = step(); s.left = t === 'order' || t === 'get' || t === 'run' ? sec || 0 : 0; s.fall = [];
      if (t === 'get') s.pts = scatter(n, 120); else if (t === 'hold') { s.pts = scatter(n, 160, 0, 1); s.pts.forEach(p => { p.h = 0; }); } else if (t === 'catch') { s.pts = scatter(n, 220); s.pts.forEach(p => { Object.assign(p, { f: 1, run: 0, tired: 0, def: {}, a: 0 }); }); }
      else if (t === 'order') { const W = G.map.w * 32, H = G.map.h * 32, L = X.spots(G.map); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2), tx = W / 2 + a * Math.min(170, W / (n + 2)), ty = H * 0.34 + (3 - Math.abs(a)) * H * 0.11; const p = L.filter(q => !s.pts.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 70)).sort((u, v) => Math.hypot(u.x - tx, u.y - ty) - Math.hypot(v.x - tx, v.y - ty))[0]; s.pts.push({ x: p.x, y: p.y }); } }
      else if (t === 'carry') { const a = pick(spots(90, 260)), b = pick(spots(260, 430, a)); s.from = { x: a.x, y: a.y }; s.to = { x: b.x, y: b.y }; }
      else if (t === 'find') { s.pts = scatter(n, 200); const b = id2 === '@' ? npcAt() : pick(spots(60, 170)); s.to = { x: b.x, y: b.y }; }
      else if (t === 'go') { const b = pick(spots(260, 620)); s.to = { x: b.x, y: b.y }; }
      else if (t === 'run') { const L = X.spots(G.map).slice().sort((u, v) => Math.hypot(v.x - G.px, v.y - G.py) - Math.hypot(u.x - G.px, u.y - G.py)), b = L[Math.floor(L.length * 0.04)]; s.to = { x: b.x, y: b.y }; }
      else if (t === 'wave') { s.w = 0; s.mv = []; s.rest = 1.6; }
      X.say(txt(), 4);
    }
    const txt = () => { const s = A.s, [t, n, a, b] = step(), nm = t === 'kill' || t === 'wave' ? a : b; return t === 'back' ? `${s.sd.npc[0]}에게 돌아가기` : t === 'wave' ? (Array.isArray(n) && n.length > 1 ? `${nm} ${Math.min(n.length, s.w + 1)}/${n.length}` : nm) : t === 'go' ? nm : t === 'run' ? `${nm} · 맞은 횟수 ${s.hit}/6` : t === 'kill' && s.sd ? `${a} ${s.n}/${n}` : `${nm} ${s.n}/${n}`; };
    function next() { const s = A.s, D = cur(); if (s.sd && s.sd.done && s.k + 1 >= D.step.length) { X.ding(); A.s = null; D.done(); return; }   // 나라 견제 부탁은 돌아가지 않고 그 자리에서 끝 (rival.js)
      if (s.sd && s.k < D.step.length) { X.ding(); Fx.levelUp(G.px, G.py); if (s.k + 1 >= D.step.length) G.title = { t: 0, text: D.end, sub: `${D.npc[0]}에게 돌아가 이야기하세요` }; begin(s.k + 1); return; } if (s.sd) { sideEnd(); return; } if (s.k + 1 < D.step.length) { X.ding(); Fx.levelUp(G.px, G.py); begin(s.k + 1); return; } finish(); }
    function sideEnd() {   // 샛길 부탁 끝: 스탯 포인트 또는 속성 저항 (캐릭터마다 한 번 · 환생해도 남음)
      const R = A.s.sd, S = X.S(), r = R.rw, t = X.rwTxt(r), p = npcAt(); A.s = null; A.met = 1; if (sideDone(R)) return; S.sq = SD.fix(S.sq); S.sq[R.key] = 1; if (r.sp) S.sp += r.sp; X.restat();
      G.title = { t: 0, text: t, sub: `「${R.name}」 끝 · 환생해도 사라지지 않아요` }; Fx.levelUp(G.px, G.py); Fx.burst(p.x, p.y - 50, 50, ['#FFF6C2', '#FFD23F', '#FFE98A', '#9CF0FF'], { min: 80, max: 260, shape: 'star', lmin: 0.6, lmax: 1.3 }); G.flash = Math.max(G.flash, 0.35); X.ding(); X.save();
      X.say(`${R.npc[0]}: ${R.thx}`, 6);
    }
    // 하늘에서 떨어지는 돌·벼락: 땅에 원이 보이고 1.2초 뒤에 떨어짐 · 나르는 중이면 맞은 횟수, 아니면 최대 체력의 6%
    function falling(kind, dt) {
      const s = A.s; if ((s.fw = (s.fw == null ? 2 : s.fw) - dt) <= 0) { s.fw = 0.9 + Math.random() * 0.7; const a = Math.random() * 6.28, r = Math.random() * 120; s.fall.push({ x: G.px + Math.cos(a) * r, y: G.py + Math.sin(a) * r * 0.7, t: 1.2 }); }
      s.fall.forEach(f => { f.t -= dt; if (f.t > 0 || f.hit) return; f.hit = 1; G.shake = Math.max(G.shake, 3); Fx.burst(f.x, f.y - 10, 16, Fx.pal(kind === 'bolt' ? 'thunder' : 'earth')); if (Math.hypot(G.px - f.x, (G.py - f.y) * 1.3) < 46) { if (step()[0] === 'run') E.hit(); else X.hurt(0.06); } }); s.fall = s.fall.filter(f => f.t > -0.35);
    }
    function finish() {
      const q = st(), D = STORY[A.s.i], S = X.S(), lv = M().rec, reg = M().region, g = Math.round(X.F.monGold(lv) * RW.gold); q.st = A.s.i + 1; q.on = 0; A.s = null;
      S.gold += g; X.exp(Math.round(X.F.monExp(lv) * RW.exp)); const t = Math.min(9, reg + 1); X.item('hp' + t, RW.pot); X.item('mp' + t, RW.pot); const n = X.gear(reg, true); const last = q.st >= STORY.length;
      G.title = { t: 0, text: last ? '타이틀 「팔도의 은인」' : D.end, sub: last ? '아홉 마을 이야기를 모두 끝냈어요!' : `「${D.name}」 끝 · ${g.toLocaleString()} G${n ? ` · 장비 「${n}」` : ''}` };
      Fx.levelUp(G.px, G.py); Fx.burst(G.px, G.py - 50, 50, ['#FFF6C2', '#FFD23F', '#FFE98A', '#9CF0FF'], { min: 80, max: 260, shape: 'star', lmin: 0.6, lmax: 1.3 }); G.flash = Math.max(G.flash, 0.35); X.ding(); X.save(); X.say(last ? '스탯 창에서 타이틀 「팔도의 은인」을 고를 수 있어요!' : q.st === 1 ? `의주 이장님: “${SHARD}” 다음은 ${X.vill(1)} 이장님이에요.` : `${X.vill(q.st)} 이장님이 다음 이야기를 들려줄 거예요.`, q.st === 1 ? 10 : 6);
    }
    const fail = why => { const s = A.s; (s.mv || []).forEach(m => { m.dead = true; }); X.say(why, 3.5); begin(s.k); };
    const here = () => { const q = st(); return q.on && G.map && !G.room && !G.duel && M().kind === 'field' && !M().hell && !M().sid && M().no === STORY[q.st].map; };

    const E = {
      A, DAILY, STORY, st, bump, day, done, all, vis,
      want: k => { const q = st(), i = q.k.indexOf(k); return i >= 0 && !done(q, i); }, busy: () => !!A.s,
      reset() { A.map = null; A.s = null; },
      kill(m) {
        if (m.qs) { return; } const F = G.map && G.map.M; if (!F || F.kind !== 'field' || F.hell || G.room || G.duel || m.dummy || m.isClone) return;
        bump('hunt'); if (/왜군|왜장|왜성/.test(m.def.name)) bump('wae'); if (m.boss) bump('boss'); const q = st(); if (q.k.includes('far')) { q.far = Array.isArray(q.far) ? q.far : []; if (!q.far.includes(F.no) && q.far.length < 3) { q.far.push(F.no); bump('far'); } }
        if (A.s && step()[0] === 'kill') { A.s.n++; if (A.s.n >= step()[1]) next(); }
      },
      hit() { if (A.s && step()[0] === 'run') { A.s.hit++; float(G.px, G.py - 100, `${cur().hit || '부채가 위험해요!'} ${A.s.hit}/6`, '#FF9A7A', true); } },
      /* 샛길 부탁: 지금 샛길 끝 사람 · 부탁 창 (html) · 시작 */
      side: sideOf, sideDone,
      run(R) { if (A.s || !G.map) return; A.map = G.map; A.s = { sd: R, k: 0 }; begin(0); }, stop() { if (A.s && A.s.sd && A.s.sd.done) { (A.s.mv || []).forEach(m => { m.dead = true; }); A.s = null; } },   // rival.js
      sideGo() { const R = sideOf(); if (!R || A.s || sideDone(R)) return; if (X.sync()) { X.say('이 부탁은 혼자 있을 때 할 수 있어요.', 3); return; } A.s = { sd: R, k: 0 }; A.met = 1; G.title = { t: 0, text: R.name, sub: `${R.spot || '샛길 ' + M().sid} · ${R.npc[0]}의 부탁` }; begin(0); },
      sideHtml() {
        const R = sideOf(); if (!R) return ''; const n = R.npc[1], src = n.startsWith('v:') ? `games/action/rpg/img/v79/${n.slice(2)}.png` : JS.url(n), say = t => t.replace(/[<>&]/g, '');
        return `<div class="rg-npc">${X.face(n.replace('v:', ''), src)}<div><b style="color:#9CE8FF">${R.npc[0]}</b><p>“${say(R.ask)}”</p></div></div><div class="rg-region"><p style="margin:0 0 6px;color:#FFE98A">할 일: ${R.step.map(s => (s[0] === 'kill' ? `${s[2]} ${s[1]}마리` : s[0] === 'wave' ? s[2] : `${s[3]}${s[1] > 1 ? ` (${s[1]}${s[0] === 'carry' ? '번' : s[0] === 'hold' ? '곳' : s[0] === 'catch' || String(s[2]).startsWith('s_') ? '마리' : s[0] === 'find' ? '명' : '개'})` : ''}`)).join(' → ')}</p><p style="margin:0">보상: <b style="color:#FFD23F">${X.rwTxt(R.rw)}</b> (이 캐릭터가 한 번만 받아요. 환생해도 사라지지 않아요.)</p><button type="button" class="rg-petgo" data-qdo="side">부탁 들어주기</button></div>`;
      },
      // 편지: 받기 · 전하기 / 이야기 시작 / 보상
      letTo() { const r = M().region, v = vis().filter(x => x !== r); return v.sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0]; },
      takeLet() { const q = st(), t = E.letTo(); if (t == null || !E.want('let')) return; q.let = t; X.dirty(); X.say(`편지를 받았어요. ${X.vill(t)} 이장님께 전해 주세요!`, 4); },
      giveLet() { const q = st(); if (q.let !== reg()) return; q.let = -1; bump('let'); },
      take() { const q = st(); if (q.st >= STORY.length || q.on || reg() !== q.st) return; q.on = 1; X.save(); },
      reward() { const q = st(); if (!all(q) || q.got) return ''; const low = X.S().lv < 100; if (!X.room(low ? 2 : 1)) { X.say(`가방이 가득 찼어요. ${low ? '두 칸을' : '한 칸을'} 비우고 다시 받아 주세요!`, 3); return ''; } const n = X.legend(); if (!n) return ''; const f = low ? X.fit() : ''; q.got = 1; X.save(); X.ding(); G.title = { t: 0, text: '오늘의 부탁 보상!', sub: `전설 장비 「${n}」${f ? ` · 바로 쓰는 장비 「${f}」` : ''}` }; X.say(f ? `「${f}」은(는) 지금 입을 수 있어요! 「${n}」은(는) 레벨 100부터예요.` : `전설 장비 「${n}」을(를) 받았어요!`, 6); return n; },   // v441 Lv.100 전에는 지금 레벨에 맞는 정예 장비도 함께
      talkAt() {   // 부탁하는 사람 = 「대화하기」 대상 (game.js talkTick)
        const R = !A.s && A.map === G.map && sideOf(), p = R && !sideDone(R) && npcAt(); return p ? { x: p.x, y: p.y, r: 62, top: p.y - R.npc[2] - 24, go: () => { if (X.sync()) X.say('이 부탁은 혼자 있을 때 할 수 있어요.', 4); else if (X.free()) X.open(); } } : null;
      },
      tick(dt) {
        if (A.map !== G.map) { A.map = G.map; A.s = null; A.w = 0.9; A.met = 0; A.hint = null; }
        if (!G.map || G.dead || G.ptDown) { if (G.dead && A.s && A.s.k != null) { (A.s.mv || []).forEach(m => { m.dead = true; }); A.s = null; A.w = 1; } return; }
        if (!A.s) { const R = sideOf(), p = R && npcAt(); if (p) { const d = Math.hypot(G.px - p.x, G.py - p.y); if (R.spot && !sideDone(R)) { if (A.hint == null && d > 170 && (A.w -= dt) <= 0) { A.hint = 12; X.say(`이 근처에서 「${R.npc[0]}」의 부탁을 들을 수 있어요. 하늘색 화살표 쪽이에요!`, 4); } else if (A.hint > 0) A.hint -= dt; }   // 들어온 뒤 12초 동안만 화살표
          return; } if (!here()) return; if (X.sync()) { if (!A.told) { A.told = 1; X.say('마을 이야기는 혼자 있을 때 할 수 있어요.', 4); } return; } if ((A.w -= dt) > 0) return; const i = st().st; A.s = { i, k: 0 }; G.title = { t: 0, text: STORY[i].name, sub: `${STORY[i].year} · 마을 이야기 ${i + 1}/9` }; begin(0); return; }
        const s = A.s; if (X.sync()) { (s.mv || []).forEach(m => { m.dead = true; }); if (s.sd) { A.met = 2; X.say('파티원이 와서 부탁을 멈췄어요. 혼자 있을 때 다시 할 수 있어요.', 4); } A.s = null; A.told = 0; return; } const [t, n, a, , how, sec] = step(); s.t += dt;
        if (s.left > 0) { s.left -= dt; if (s.left <= 0) return fail('시간이 다 됐어요. 처음부터 다시 해 볼까요?'); }
        if (cur().fall && t !== 'back') falling(cur().fall, dt); if (!A.s || step()[0] !== t) return;
        if (t === 'back') { const p = npcAt(); if (near(p, 62)) next(); }
        else if (t === 'get' || t === 'order') { const L = t === 'order' ? [s.pts[s.n]] : s.pts; L.forEach(p => { if (p && !p.got && near(p, 38)) { p.got = 1; s.n++; X.ding(); float(p.x, p.y - 60, `${s.n}/${n}`, '#FFE98A', true); Fx.burst(p.x, p.y - 24, 16, Fx.pal(how === 'lit' ? 'fire' : 'light')); } }); if (s.n >= n) next(); }
        else if (t === 'carry') { if (!s.has && near(s.from, 46)) { s.has = 1; X.ding(); float(G.px, G.py - 90, cur().got || '돌을 들었어요!', '#FFE98A'); } else if (s.has && near(s.to, 54)) { s.has = 0; s.n++; G.shake = Math.max(G.shake, 4); X.ding(); Fx.burst(s.to.x, s.to.y - 20, 14, Fx.pal('earth')); float(s.to.x, s.to.y - 70, `${s.n}/${n}`, '#FFE98A', true); if (s.n >= n) next(); } }
        else if (t === 'find') { let i = 0; s.pts.forEach(p => { if (p.home) return; if (!p.got) { if (near(p, 48)) { p.got = 1; X.ding(); float(p.x, p.y - 80, cur().found || '살았다!', '#9CFFB0', true); } return; } i++; const d = Math.hypot(G.px - p.x, G.py - p.y), gap = 26 + i * 26; if (d > gap) { const v = Math.min(d - gap, (d > 220 ? 360 : 190) * dt); p.x += (G.px - p.x) / d * v; p.y += (G.py - p.y) / d * v; p.f = G.px > p.x ? 1 : -1; p.mv = 0.2; } else p.mv = Math.max(0, (p.mv || 0) - dt); }); if (near(s.to, 70)) s.pts.forEach((p, j) => { if (p.got && !p.home) { p.home = 1; p.x = s.to.x + (j - (s.pts.length - 1) / 2) * 46; p.y = s.to.y + 34; s.n++; X.ding(); Fx.levelUp(p.x, p.y); } }); if (s.n >= n) next(); }
        else if (t === 'hold') { s.pts.forEach(p => { if (p.got) return; if (near(p, 62)) { p.h += dt; if (p.h >= sec) { p.got = 1; s.n++; X.ding(); float(p.x, p.y - 80, `${s.n}/${n}`, '#FFE98A', true); Fx.levelUp(p.x, p.y); } } else p.h = Math.max(0, p.h - dt * 0.5); }); if (s.n >= n) next(); }   // 원 안에 서 있으면 차오르고, 나가면 천천히 줄어듦
        else if (t === 'catch') {   // 가까이 가면 2.2초 달아나고 1.6초 지쳐서 멈춤
          s.pts.forEach(p => { if (p.got) return; const d = Math.hypot(p.x - G.px, p.y - G.py); if (d < 40) { p.got = 1; s.n++; X.ding(); float(p.x, p.y - 60, `${s.n}/${n}`, '#FFE98A', true); Fx.burst(p.x, p.y - 24, 16, Fx.pal('light')); return; }
            p.mv = 0; if (p.tired > 0) { p.tired -= dt; return; } if (d > 170 && !(p.run > 0)) return; if (!(p.run > 0)) { p.run = 2.2; p.a = Math.atan2(p.y - G.py, p.x - G.px) + (Math.random() - 0.5) * 0.8; }
            p.run -= dt; if (p.run <= 0) p.tired = 1.6; const sp = 175 * dt, x0 = p.x, y0 = p.y; X.move(p, Math.cos(p.a) * sp, Math.sin(p.a) * sp); if (Math.hypot(p.x - x0, p.y - y0) < sp * 0.35) p.a += 1.2 + Math.random(); p.mv = 1; if (Math.abs(p.x - x0) > 0.1) p.f = p.x > x0 ? 1 : -1; }); if (s.n >= n) next(); }
        else if (t === 'go') { if (near(s.to, 56)) next(); }
        else if (t === 'run') { if (s.hit >= 6) return fail(cur().drop || '부채를 떨어뜨렸어요. 다시 해 볼까요?'); if (near(s.to, 56)) next(); }
        else if (t === 'wave') { if (s.rest > 0) { s.rest -= dt; if (s.rest <= 0) { const B = !!step()[3]; for (let i = 0; i < n[s.w]; i++) { const L = spots(190, 330); s.mv.push(mob(B, L[Math.floor((i + Math.random()) / n[s.w] * L.length)])); } if (B) { G.shake = Math.max(G.shake, 9); G.title = { t: 0, text: s.sd ? s.sd.bossName || '적 우두머리' : '왜군 선봉장', sub: s.sd ? s.sd.name : '부산진의 마지막 싸움' }; } } return; } if (s.mv.every(m => m.dead)) { s.mv = []; s.w++; s.rest = 1.4; if (s.w >= n.length) next(); } }
      },
      list(L, now) {
        sideNpc(L, now); const s = A.s; if (!s) return; const [t, n, id0, , id2] = step(), id = Array.isArray(id0) ? id0[0] : id0, idN = i => (Array.isArray(id0) ? id0[i % id0.length] : id0), pic = (i2, x, y, h, f, a) => L.push({ y, drp: c => art(c, i2, x, y + 4, h, f || 1, a == null ? 1 : a) }), glow = (x, y, r, col) => L.push({ y: y - 1, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 20, r, col, 0.5 + 0.2 * Math.sin(now / 220)); c.restore(); } });
        const night = id2 === 'lit' || (s.sd && s.sd.night && t !== 'back'), FL = s.sd && s.sd.fall;
        if (FL) (s.fall || []).forEach(f => { const k = clamp01(1 - f.t / 1.2), col = FL === 'bolt' ? '#FFE45C' : '#FF6A5A'; if (!f.hit) L.push({ y: 1, drp: c => { c.save(); c.globalAlpha = 0.85; c.lineWidth = 3; c.strokeStyle = col; c.beginPath(); c.ellipse(f.x, f.y, 46, 34, 0, 0, 7); c.stroke(); c.globalAlpha = 0.35; c.fillStyle = col; c.beginPath(); c.ellipse(f.x, f.y, 46 * k, 34 * k, 0, 0, 7); c.fill(); c.restore(); } });
          if (FL === 'rock' && !f.hit && f.t < 0.4) L.push({ y: f.y + 1, drp: c => spr(c, 'q_rock', f.x, f.y - f.t * 900, 46, 1, 1) });
          if (FL === 'bolt' && f.hit) L.push({ y: 99997, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, 1 + f.t / 0.35); [[9, '#FFD23F'], [3.5, '#FFFFFF']].forEach(([w, q]) => { c.lineWidth = w; c.strokeStyle = q; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 8; i++) c[i ? 'lineTo' : 'moveTo'](f.x + (i === 8 ? 0 : Math.sin(f.x + i * 9.7) * 26), f.y - (8 - i) * 60); c.stroke(); }); c.restore(); } }); });
        if (night) L.push({ y: 99990, drp: c => {   // 진주성의 밤: 어둡다가 횃불을 켤수록 밝아짐
          const x = G.px, y = G.py - 30, dk = 0.72 - 0.45 * s.n / n, g = c.createRadialGradient(x, y, 80, x, y, 440); g.addColorStop(0, 'rgba(6,10,40,0)'); g.addColorStop(1, `rgba(6,10,40,${dk})`); c.save(); c.fillStyle = g; c.fillRect(x - 2400, y - 1800, 4800, 3600); c.globalCompositeOperation = 'lighter'; s.pts.forEach(p => { if (p.got) Fx.drawGlow(c, p.x, p.y - (id2 === 'lit' ? 50 : 34), 95 + 6 * Math.sin(now / 90 + p.x), id === 'q_fox' ? '#6AC8FF' : id === 'v:dc_crystal' ? '#B48CFF' : '#FF9A3D', 0.45); }); c.restore(); } });
        if (t === 'get' || t === 'order') s.pts.forEach((p, i) => { const on = t === 'get' || i === s.n; if (!p.got) { if (on) glow(p.x, p.y, 42, '#FFD23F'); if (how2(id2)) pic(id2 === 'lit' ? 'q_torch0' : id, p.x, p.y, id2 === 'lit' ? 62 : 74, 1, on ? (s.sd ? 0.75 : 0.45) : (s.sd ? 0.5 : 0.25)); else pic(idN(i), p.x, p.y, s.sd ? 48 : 42); if (t === 'order') L.push({ y: 99998, drp: c => tag(c, String(i + 1), p.x, p.y - 84, on ? '#FFE45C' : '#BFE8FF', 18) }); } else if (how2(id2)) { if (id2 === 'lit') glow(p.x, p.y - 26, 90, '#FF9A3D'); pic(id2 === 'lit' ? 'q_torch1' : id, p.x, p.y, id2 === 'lit' ? 76 : 78); } });
        if (t === 'carry') { pic(id, s.from.x - 14, s.from.y, 44); pic(id, s.from.x + 16, s.from.y + 6, 40); if (!s.has) glow(s.from.x, s.from.y, 46, '#FFD23F'); else glow(s.to.x, s.to.y, 56, '#7CFF9A'); pic(id2, s.to.x, s.to.y - 6, s.sd ? 104 : 78); for (let i = 0; i < s.n; i++) pic(id, s.to.x - 44 + i * 22, s.to.y + 12, 30); if (s.has) L.push({ y: G.py + 1, drp: c => art(c, id, G.px, G.py - 52, 34, 1, 1) }); }
        if (t === 'find') { glow(s.to.x, s.to.y, 80, '#FF9A3D'); if (id2 !== '@') pic(id2, s.to.x, s.to.y, 62); s.pts.forEach((p, i) => { pic(idN(i), p.x, p.y - (p.mv > 0 ? Math.abs(Math.sin(now / 90)) * 4 : 0), id === 's_rabbit' ? 50 : 70, p.f || 1); if (!p.got) L.push({ y: 99998, drp: c => mark(c, p.x, p.y - 92, now) }); }); }
        if (t === 'hold') s.pts.forEach(p => { const k = p.got ? 1 : p.h / step()[5]; if (!p.got) glow(p.x, p.y, 56, '#FFD23F'); L.push({ y: 1, drp: c => { c.save(); c.lineWidth = 4; c.strokeStyle = p.got ? '#7CFF9A' : '#FFE45C'; c.globalAlpha = 0.9; c.beginPath(); c.ellipse(p.x, p.y, 62, 44, 0, 0, 7); c.stroke(); c.globalAlpha = 0.35; c.fillStyle = c.strokeStyle; c.beginPath(); c.ellipse(p.x, p.y, 62 * k, 44 * k, 0, 0, 7); c.fill(); c.restore(); } }); pic(id, p.x, p.y - 4, 74); if (!p.got && p.h > 0) L.push({ y: 99998, drp: c => tag(c, String(Math.ceil(step()[5] - p.h)), p.x, p.y - 88, '#FFE45C', 20) }); });
        if (t === 'catch') s.pts.forEach(p => { if (p.got) return; pic(id, p.x, p.y - (p.mv ? Math.abs(Math.sin(now / 80 + p.a)) * 7 : 0), 54, p.f); L.push({ y: 99998, drp: c => (p.tired > 0 ? tag(c, '헉헉', p.x, p.y - 62, '#9CFFB0', 13) : mark(c, p.x, p.y - 74, now)) }); });
        if (t === 'go') { glow(s.to.x, s.to.y, 60, '#9CF0FF'); pic(id, s.to.x, s.to.y, 88); }
        if (t === 'run') { glow(s.to.x, s.to.y, 60, '#FFD23F'); pic(id2, s.to.x, s.to.y, 72, -1); L.push({ y: 99998, drp: c => mark(c, s.to.x, s.to.y - 94, now) }); L.push({ y: G.py + 1, drp: c => spr(c, id, G.px + 14, G.py - 40, 26, 1, 1) }); }
      },
      hud(c, now, cam, W, H, y) {
        const s = A.s; if (!s && A.hint > 0 && !G.dead && sideOf() && !sideDone(sideOf())) { const p = npcAt(); if (p) arrow(c, G, cam, now, p.x, p.y - 40, '#6AD8FF'); }
        if (!s || G.dead) return; const [t] = step(), T = [];
        const sec = s.left > 0 ? Math.ceil(s.left) : 0; banner(c, txt() + (sec ? ` · ${sec}초` : ''), W, y || 62, sec && sec <= 15);
        if (t === 'get' || t === 'hold' || t === 'catch') s.pts.forEach(p => { if (!p.got) T.push([p.x, p.y - 20, '#FFD23F']); }); else if (t === 'order') { const p = s.pts[s.n]; if (p) T.push([p.x, p.y - 20, '#FFD23F']); } else if (t === 'carry') { const p = s.has ? s.to : s.from; T.push([p.x, p.y - 20, s.has ? '#7CFF9A' : '#FFD23F']); }
        else if (t === 'find') { s.pts.forEach(p => { if (!p.got) T.push([p.x, p.y - 30, '#FFD23F']); }); if (s.pts.some(p => p.got && !p.home)) T.push([s.to.x, s.to.y - 20, '#FF9A3D']); } else if (t === 'back') { const p = npcAt(); T.push([p.x, p.y - 40, '#7CFF9A']); } else if (t === 'go' || t === 'run') T.push([s.to.x, s.to.y - 30, '#FFD23F']); else if (t === 'wave') (s.mv || []).forEach(m => { if (!m.dead) T.push([m.x, m.y - 30, '#FF7A5A']); });
        T.forEach(p => arrow(c, G, cam, now, p[0], p[1], p[2]));
      },
      /* 이장 댁 「부탁」 칸 */
      html(o) {
        const q = st(), r = reg(), fin = q.st >= STORY.length, Z = all(q), num = q.k.filter((k, i) => done(q, i)).length; let h = '';
        h += `<div class="rg-region"><b style="color:#FFE45C">오늘의 부탁 (${num}/3)</b><p class="sub">날마다 밤 12시에 새 부탁 세 가지로 바뀌어요. (캐릭터가 여럿이어도 하루 한 번) 셋을 모두 하면 <b style="color:#FFD23F">전설 장비 1개</b>를 드려요. 전설 장비는 Lv.100 부터 입을 수 있고, 친구와 거래할 수 없어요.${X.S().lv < 100 ? ' <b style="color:#7DFFC4">Lv.100 전에는 지금 바로 입을 수 있는 장비도 1개 함께 드려요.</b>' : ''}</p><ul class="rg-list">${q.k.map((k, i) => { const D = DAILY[k], ok = done(q, i); let b = ''; if (k === 'let' && !ok) b = q.let === r ? '<button type="button" class="rg-mini" data-qdo="give">편지 전하기</button>' : q.let >= 0 ? `<b style="color:#9CE8FF">${X.vill(q.let)} 이장님께</b>` : '<button type="button" class="rg-mini" data-qdo="let">편지 받기</button>'; return `<li class="rg-row"><img class="rg-sk" src="${JS.url(k === 'let' ? 'q_letter' : k === 'chest' ? 'chest' : k === 'gob' ? 'goblin' : k === 'boss' ? 'q_banner' : 'q_scroll')}" alt=""><span class="grow"><span class="nm" style="color:${ok ? '#7DFFC4' : '#FFFFFF'}">${ok ? '✔ ' : ''}${D.t}</span><span class="ds">${D.s}</span></span>${b || `<b style="color:${ok ? '#7DFFC4' : '#FFE45C'}">${q.n[i]}/${D.n}</b>`}</li>`; }).join('')}</ul>`;
        h += q.got ? '<p class="sub" style="color:#7DFFC4">오늘 보상을 받았어요. 내일 또 만나요!</p>' : `<button type="button" class="go" data-qdo="reward" ${Z ? '' : 'disabled'}>${Z ? '전설 장비 받기' : `전설 장비 받기 (${3 - num}개 남았어요)`}</button>`; h += '</div>';
        const daily = h; h = '';   // v439 마을 이야기가 남아 있으면 오늘의 부탁보다 위에
        h += `<div class="rg-region"><b style="color:#FFE45C">마을 이야기 (${q.st}/9)</b><p class="sub">의주에서 부산까지 아홉 마을의 임진왜란 이야기가 이어져요. 모두 끝내면 타이틀 <b style="color:#FFD23F">「팔도의 은인」</b>을 드려요.</p>${q.st ? `<p style="margin:0 0 6px;color:#9CFFB0">“${SHARD}”</p>` : ''}`;
        if (fin) h += '<p style="color:#7DFFC4">아홉 이야기를 모두 끝냈어요. 스탯 창에서 타이틀을 골라 보세요!</p>';
        else { const D = STORY[q.st], id = 'f' + D.map, can = o.visited(id), at = o.name(id); h += `<div class="rg-fuse" style="text-align:left;line-height:1.7"><b style="color:#9CE8FF">${q.st + 1}. ${D.name} <small>(${D.year} · ${X.vill(q.st)})</small></b>`; if (!q.on && r !== q.st) h += `<p style="margin:4px 0 0">${X.vill(q.st)} 이장님께 가면 이야기를 들을 수 있어요.</p>`; else { h += `<p style="margin:4px 0 6px">“${D.ask}”</p><p style="margin:0 0 6px;color:#FFE98A">할 일: ${D.step.map(s => (s[0] === 'kill' ? `왜군 ${s[1]}명 물리치기` : s[0] === 'wave' ? s[2] : s[3])).join(' → ')} (${D.map}. ${at})</p>`; h += !q.on ? '<button type="button" class="rg-petgo" data-qdo="take">부탁 들어주기</button>' : can ? `<button type="button" class="rg-petgo" data-go="${id}">${D.map}. ${at} 으로 가기</button>` : `<p style="margin:0;color:#9CFFB0">사냥터를 차례로 지나 「${D.map}. ${at}」까지 가 주세요.</p>`; } h += '</div>'; }
        if (q.st) h += `<ul class="rg-list">${STORY.slice(0, q.st).map((D, i) => `<li class="rg-row"><span class="grow"><span class="nm" style="color:#7DFFC4">✔ ${i + 1}. ${D.name} <small>(${D.year})</small></span><span class="ds">${D.his}</span></span></li>`).reverse().join('')}</ul>`;
        h += '</div>'; return fin ? daily + h : h + daily;
      },
      // 이장 댁 탭의 점: 할 일이 있을 때
      fresh() { const q = st(); return q.st === 0 && !q.on; },   // v439 마을 이야기를 아직 시작하지 않음
      dot() { const q = st(); return (all(q) && !q.got) || (q.st < STORY.length && !q.on && reg() === q.st) || (q.let >= 0 && q.let === reg()); }
    };
    const clamp01 = v => Math.max(0, Math.min(1, v));
    // 그림: 'v:이름' = img/v79 · 그 밖 = img/js
    function art(c, id, x, y, h, f, a) {
      if (id.startsWith('v:')) { const im = X.img(id.slice(2)); if (!im) return; const w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha = a == null ? 1 : a; if (!/dc_|prop_/.test(id)) { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y - 1, h * 0.26, 5, 0, 0, 7); c.fill(); } c.imageSmoothingQuality = 'high'; c.translate(x, y); c.scale(f || 1, 1); c.drawImage(im, -w / 2, -h, w, h); c.restore(); return; }
      spr(c, id, x, y, h, f || 1, a == null ? 1 : a);
    }
    function sideNpc(L, now) {   // 샛길 끝에 서 있는 사람
      const R = sideOf(), p = R && npcAt(); if (!p) return; const [nm, id, h] = R.npc, dn = sideDone(R), bk = A.s && A.s.sd && step()[0] === 'back', bob = id === 'v:jo_hurt1' ? 0 : Math.sin(now / 520) * 1.2, f = G.px < p.x - 6 ? -1 : 1;
      L.push({ y: p.y, drp: c => art(c, id, p.x, p.y + bob, h, f, 1) });
      L.push({ y: 99996, drp: c => { tag(c, nm, p.x, p.y - h - 8, '#9AE6FF'); if (bk || (!dn && !A.s && !(G.talkN && G.talkN.x === p.x))) mark(c, p.x, p.y - h - 38, now); if (dn && near(p, 110)) tag(c, '덕분에 잘 지내고 있어요. 고마워요!', p.x, p.y + 20, '#FFF6C2', 12); } });
    }
    const how2 = v => v === 'set' || v === 'lit';
    return E;
  }
  window.GoRPGQuest = { DAILY, STORY, engine };
})();
