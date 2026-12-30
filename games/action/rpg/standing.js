/* =========================================================
 * skillcom RPG — 플레이어의 평판과 신분 (선생님 2026-12-30 「나라와 상단, 각 마을에서의 평판 수치와 종합 수치를 따져서 계급을 만들자」)
 *  guildui.js 앞에서 부를 것 · 스탯 창 관계 칸(guildui.js meHtml) 맨 위 「신분」
 *
 *  평판 1000 = 나라 400 (세 나라 공로를 더해 하나에 4) + 상단 300 (친분 열 곳을 더해 하나에 0.6) + 마을 300 (친분을 더해 하나에 0.5)
 *  신분 아홉 단계: 종합 평판과 나라 · 상단 · 마을 조건을 모두 채워야 오름. 이름은 공로가 가장 많은 나라의 벼슬 이름
 *  수배자 : 사흘 안에 보부상이나 마차를 세 번 넘게 습격. 배상금이나 벌금을 내거나 사흘이 지나면 풀림
 *  ※ 계급 대전의 「계급」과 헷갈리지 않게 화면에는 늘 「신분」이라고 적음. 새로 저장하는 값은 없음 (있던 수치만 셈함)
 * ========================================================= */
(function () {
  'use strict';
  const CFG = { NAT: [4, 400], GUILD: [0.6, 300], TOWN: [0.5, 300], WANT: 3, OFF: [0, 0.01, 0.01, 0.02, 0.02, 0.03, 0.03, 0.04, 0.05], GLV: 10, NEAR: 420, SPD: 105 };   // OFF 신분마다 포션·장비·강화 할인 (채집물은 되팔 수 있어 뺌) · GLV 수배 중 호위무사 레벨 더하기 · NEAR·SPD 포졸이 알아보는 거리와 걸음
  // [평판, 나라 공로, 상단 [친분, 몇 곳], 마을 [친분, 몇 곳], 색, [조선, 일본, 중국]]
  const STEP = [
    [0, 0, null, null, '#FFFFFF', ['백성', '조닌', '백성']],
    [40, 0, null, null, '#9AE6FF', ['포졸', '아시가루', '포쾌']],
    [120, 3, null, null, '#9AE6FF', ['초관', '도신', '파총']],
    [240, 8, [20, 1], null, '#7CF0A0', ['현감', '요리키', '지현']],
    [380, 15, [20, 2], [20, 3], '#7CF0A0', ['군수', '다이칸', '지주']],
    [530, 25, [50, 1], [50, 1], '#FFD23F', ['목사', '마치부교', '지부']],
    [680, 40, [50, 2], [50, 3], '#FFD23F', ['관찰사', '와카도시요리', '포정사']],
    [820, 55, [80, 1], [80, 1], '#FFB36B', ['판서', '쇼시다이', '상서']],
    [950, 75, [80, 2], [80, 2], '#FF9FD6', ['정승', '로주', '대학사']]
  ];
  const vals = o => Object.values(o || {}).map(Number).filter(n => n > 0), sum = L => L.reduce((a, n) => a + n, 0), part = (n, [k, m]) => Math.min(m, Math.floor(n * k));
  // d = { merit 나라별 공로, fond 상단 친분, town 마을 친분, hate 상단 미움, rob 보부상 습격 }
  function calc(d) {
    const M = [0, 1, 2].map(i => Number((d.merit || {})[i]) || 0), G = vals(d.fond), T = vals(d.town), mer = sum(M), p = [part(mer, CFG.NAT), part(sum(G), CFG.GUILD), part(sum(T), CFG.TOWN)], sc = sum(p), cnt = (L, q) => L.filter(n => n >= q[0]).length;
    const need = s => { const o = []; if (sc < s[0]) o.push(['s', sc, s[0]]); if (mer < s[1]) o.push(['n', mer, s[1]]); if (s[2] && cnt(G, s[2]) < s[2][1]) o.push(['g', cnt(G, s[2]), s[2][1], s[2][0]]); if (s[3] && cnt(T, s[3]) < s[3][1]) o.push(['v', cnt(T, s[3]), s[3][1], s[3][0]]); return o; };
    let k = 0; while (k + 1 < STEP.length && !need(STEP[k + 1]).length) k++;
    const nat = M.indexOf(Math.max(...M)), bad = sum(vals(d.hate)) + sum(vals(d.rob)), x = STEP[k + 1];
    return { k, nat, name: STEP[k][5][nat], color: STEP[k][4], sc, p, mer, bad, wanted: bad >= CFG.WANT, next: x ? { name: x[5][nat], sc: x[0], need: need(x) } : null };
  }
  // 이름표에 쓰는 번호: 단계×3+나라 · WANTED 수배자 · −1 없음(백성이거나 숨김)
  const WANTED = 27, code = z => (z.wanted ? WANTED : z.k ? z.k * 3 + z.nat : -1), tag = n => (n === WANTED ? ['수배자', '#FF8A7A'] : n > 2 && n < WANTED ? [STEP[Math.floor(n / 3)][5][n % 3], STEP[Math.floor(n / 3)][4]] : null);
  const COP = [
    { name: '포졸', img: 'npc_guard', lines: ['게 섰거라! 보부상을 친 자가 너로구나.', '방에 붙은 얼굴과 똑같구나. 순순히 배상하거라.', '이장 댁에서 상단에 배상금을 내면 방을 떼어 주겠다.'] },
    { name: '도신', img: 'tf_jp21', lines: ['거기 멈추시오! 부교쇼에서 찾는 얼굴이군.', '마차를 친 죄가 무겁소. 어서 배상하시오.', '이장 댁에서 배상금을 내면 이름을 지워 주겠소.'] },
    { name: '포쾌', img: 'rs_cn1', lines: ['멈춰라! 아문에서 너를 찾고 있다.', '표국의 짐을 친 자로군. 벌을 면하려면 배상해라.', '이장 댁에서 배상금을 내면 방문을 거두겠다.'] }
  ];
  function engine(X, U) {   // U = { W, FO, VL, onUp }
    const { G } = X, S = () => X.S(); let z = null, at = 0, was = null, sent = null;
    const now = f => { if (f || !z || Date.now() - at > 1000) { at = Date.now(); z = calc({ merit: U.W().merit, fond: U.W().fond, town: (S().tw || {}).f, hate: U.W().hate, rob: U.VL.W().cnt }); } return z; };
    const ready = () => !!(U.W().n && U.W().g), off = () => { if (!ready()) return 0; const q = now(); return q.wanted ? 0 : CFG.OFF[q.k]; };
    const defs = V => { if (!ready() || !now(true).wanted || !V.big) return []; const c = COP[U.FO.natOf(V)]; return [0, 1].map(() => ({ name: c.name, img: c.img, h: 66, color: '#FFB0A0', cop: true, lines: c.lines })); };
    function tick(dt) {
      if (!ready()) return; const q = now(), n = code(q);
      if (was) {   // 처음 읽은 값은 알리지 않음
        if (q.wanted && !was.wanted) G.title = { t: 0, text: '수배자가 되었어요', sub: '배상금을 내거나 사흘이 지나면 풀려요 · 스탯 창의 「신분」에서 볼 수 있어요' };
        else if (!q.wanted && was.wanted) X.say('수배가 풀렸어요. 신분을 되찾았어요', 4); else if (!q.wanted && q.k > was.k) { G.title = { t: 0, text: `「${q.name}」 신분에 올랐어요`, sub: `종합 평판 ${q.sc} · 포션, 장비, 강화를 ${Math.round(CFG.OFF[q.k] * 100)}% 싸게 해요` }; X.Fx.levelUp(G.px, G.py); }
      }
      was = q; if (sent !== n) { sent = n; if (X.retrack) X.retrack(); }
      if (G.map && !G.room && !G.duel) G.npcs.forEach(p => {   // 포졸이 알아보고 쫓아옴 (말만 걸고 싸우지는 않음)
        if (!p.def.cop) return; if (!q.wanted) { p.walker = true; p.moving = false; return; } const dx = G.px - p.x, dy = G.py - p.y, d = Math.hypot(dx, dy), go = d < CFG.NEAR && d > 125 && Math.hypot(p.hx - p.x, p.hy - p.y) < CFG.NEAR * 1.5; p.walker = d >= CFG.NEAR; if (p.walker) { p.hx = p.x; p.hy = p.y; return; }
        p.moving = false; if (d > 4) p.face = dx < 0 ? -1 : 1; if (go) { const vx = dx / d * CFG.SPD * dt, vy = dy / d * CFG.SPD * dt; if (!X.solid(G.map, p.x + vx + Math.sign(vx) * 10, p.y - 4)) { p.x += vx; p.moving = true; } if (!X.solid(G.map, p.x, p.y + vy - 4 + Math.sign(vy) * 4)) { p.y += vy; p.moving = true; } p.walk = (p.walk || 0) + dt; }
        if ((p.cst = (p.cst || 0) - dt) <= 0 && d < 240) { p.cst = 5; p.ci = ((p.ci == null ? Math.floor(Math.random() * 3) : p.ci) + 1) % 3; p.say = p.def.lines[p.ci]; p.sayT = 3.6; }
      });
    }
    const why = () => { if (!ready()) return ''; const q = now(), o = off(); return q.wanted ? '<p class="sub"><b style="color:#FFB36B">수배 중</b> · 신분 할인을 받을 수 없어요</p>' : o ? `<p class="sub"><b style="color:${q.color}">${q.name} 신분</b> · 포션, 장비, 강화를 ${Math.round(o * 100)}% 싸게 해요</p>` : ''; };
    return { now, off, defs, tick, why, code: () => (ready() && !S().sdOff ? code(now()) : -1), guardN: () => (ready() && now().wanted ? 1 : 0), guardLv: () => (ready() && now().wanted ? CFG.GLV : 0) };
  }
  window.GoRPGStanding = { CFG, STEP, WANTED, calc, code, tag, engine };
})();
