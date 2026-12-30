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
  const CFG = { NAT: [4, 400], GUILD: [0.6, 300], TOWN: [0.5, 300], WANT: 3 };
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
  window.GoRPGStanding = { CFG, STEP, calc };
})();
