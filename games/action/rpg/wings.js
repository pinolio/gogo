/* =========================================================
 * skillcom RPG — 무기 숙련도 날개 (선생님 2026-12-31 「가. 작은 날개」)
 *  단계는 weapons.js 의 WINGS(숙련도) · 여기는 그리기만 · 그림 파일 없음
 *  GoWings.draw(c, 무기 종류, 단계 1~4, 발x, 발y, 방향 f|s|b, 얼굴 1|-1, now, { h 그림 높이, mv 걷는지, atk 공격 중, few 흩날리는 깃 없이 }, 층 'back'|'front')
 *  STY 무기마다 이름·색 / ART 무기마다 날개 모양 / SET 단계마다 날개 짝 [크기, 기울기, 아래로, 진하기]
 *  날개 한 짝은 처음 한 번만 그려 두고(wingC) 펄럭임은 돌리기·늘이기로만 → 한 사람에 그림 2~4번
 * ========================================================= */
(function () {
  'use strict';
  const TAU = Math.PI * 2, SC = 4, W = 52, H = 66, AX = 9, AY = 42;
  // s 깃 모양 · c [밝은 속, 가운데, 끝, 테두리]
  const STY = {
    sw: { n: '검', t: '칼날 날개', c: ['#FFFFFF', '#A9D4FF', '#3E7BE0', '#173A86'] },
    st: { n: '마법 지팡이', t: '마법 수정 날개', c: ['#FFF4FF', '#D59BFF', '#7B3FF2', '#3B1590'] },
    bw: { n: '활', t: '활과 화살 날개', c: ['#FFFBE2', '#A6E86B', '#1F9A54', '#0C4A2C'] },
    sp: { n: '창', t: '창끝 날개', c: ['#F2FFFD', '#6FEBDD', '#0C8FA6', '#064556'] },
    ax: { n: '도끼', t: '도끼날 날개', c: ['#FFF0C8', '#F0A85A', '#A8571E', '#4E2408'] },
    dg: { n: '단검', t: '그림자 박쥐 날개', c: ['#E9C8FF', '#8A4BD8', '#35156E', '#1B0840'] },
    gn: { n: '총', t: '총열과 불꽃 날개', c: ['#FFF9C9', '#FFB03A', '#F0441E', '#7A1408'] },
    bo: { n: '봉', t: '구름과 봉 날개', c: ['#FFFFFF', '#FFF0B8', '#F2C04A', '#9A6410'] },
    db: { n: '쌍검', t: '나비 칼춤 날개', c: ['#FFF2FB', '#FF9BD2', '#E0429A', '#6E1450'] },
    md: { n: '월도', t: '언월도 날개', c: ['#FFF3E6', '#FF8A6A', '#C41E30', '#5A0816'] },
    pg: { n: '편곤', t: '사슬 번개 날개', c: ['#FFFFFF', '#FFF06A', '#F5B400', '#8A5200'] },
    sr: { n: '표창', t: '별 표창 날개', c: ['#E2EBFF', '#6C86F0', '#26369C', '#0B1038'] },
    fs: { n: '전투 장갑', t: '장풍 손바닥 날개', c: ['#FFF3B0', '#FF9A3D', '#E3264A', '#6E0A28'] },
    ks: { n: '사슬낫', t: '낫과 사슬 날개', c: ['#FFFFFF', '#D8D0FF', '#7C78E8', '#2E2A8C'] },
    fn: { n: '부채', t: '펼친 부채 날개', c: ['#FFFFFF', '#FFD3E2', '#FF7FA6', '#A82858'] }
  };
  const rnd = i => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

  /* ---------- 그리는 도구 ---------- 날개 자리: (0,0) 어깨, +x 바깥, -y 위 */
  const mix = (g, C) => { g.addColorStop(0, C[0]); g.addColorStop(.45, C[1]); g.addColorStop(1, C[2]); return g; };
  const LW = .55, GOLD = ['#FFFBE0', '#FFE07A', '#E0A02A', '#7A4A08'], WOOD = ['#F6D8A8', '#C98A4A', '#8A5426', '#4A2A10'], IRON = ['#FFFFFF', '#C8D6EE', '#7088B4', '#26345C'];
  const at = (x, p, a, f) => { x.save(); x.translate(p[0], p[1]); x.rotate(a); f(); x.restore(); };
  const shape = (x, C, l, f, lw) => { x.beginPath(); f(); x.fillStyle = mix(x.createLinearGradient(0, 0, l, 0), C); x.fill(); x.strokeStyle = C[3]; x.lineWidth = lw || LW; x.lineJoin = 'round'; x.stroke(); };
  const line = (x, col, w, f) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); f(); x.stroke(); };
  const rod = (x, C, l, w) => { line(x, C[3], w + LW * 1.6, () => { x.moveTo(0, 0); x.lineTo(l, 0); }); line(x, C[1], w, () => { x.moveTo(0, 0); x.lineTo(l, 0); }); line(x, C[0], w * .3, () => { x.moveTo(0, -w * .2); x.lineTo(l, -w * .2); }); };
  const chain = (x, C, pts) => pts.forEach((p, i) => { const q = pts[i + 1] || pts[i - 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]); at(x, p, a, () => { [[1.25, C[3]], [.6, C[0]]].forEach(z => { x.strokeStyle = z[1]; x.lineWidth = z[0]; x.beginPath(); x.ellipse(0, 0, 1.5, i % 2 ? .5 : 1, 0, 0, TAU); x.stroke(); }); }); });
  const arc = (L, n, f) => Array.from({ length: n }, (_, i) => f(n > 1 ? i / (n - 1) : 1, i));
  const star = (x, r, r2, n) => { for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r2 : r; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); };
  const P = {   // 흩날리는 조각
    feather(x, l, w) { x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -w, l, 0); x.quadraticCurveTo(l * .5, w, 0, 0); },
    crystal(x, l, w) { x.moveTo(0, 0); x.lineTo(l * .4, -w * .5); x.lineTo(l, 0); x.lineTo(l * .4, w * .5); x.closePath(); },
    star(x, l) { star(x, l * .5, l * .17, 4); }
  };
  const BIT = { st: 'crystal', ax: 'crystal', pg: 'crystal', sr: 'star' };

  /* ---------- 무기마다 날개 한 짝 ---------- L 크기 · k 단계 1~4 */
  const ART = {
    sw(x, L, k, C) {   // 자루 달린 칼이 부채처럼 펼쳐짐
      const n = 3 + k; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = .95 - 1.95 * t, l = L * (.72 + .6 * Math.sin(t * 2)); at(x, [L * .1, -L * .06], a, () => { const w = L * .11, b = L * .2; rod(x, GOLD, b, 1.1); shape(x, C, l, () => { x.moveTo(b, -w); x.lineTo(l * .86, -w * .85); x.lineTo(l, w * .3); x.lineTo(l * .8, w); x.lineTo(b, w); x.closePath(); }); line(x, C[0], .6, () => { x.moveTo(b + 1, 0); x.lineTo(l * .86, 0); }); shape(x, GOLD, b + 1, () => x.rect(b - .7, -w * 1.7, 1.5, w * 3.4)); }); }
    },
    st(x, L, k, C) {   // 떨어져 떠 있는 수정과 마법 고리
      x.globalAlpha = .9; [[1.5, C[3]], [.8, GOLD[1]]].forEach(q => line(x, q[1], q[0], () => x.arc(L * .1, -L * .1, L * .5, -1.75, .75))); x.globalAlpha = 1;
      const n = 3 + k; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = .8 - 2 * t, l = L * (.42 + .34 * Math.sin(t * 2.2)), w = L * .17, r = L * (.4 + .08 * (i % 2)); at(x, [L * .1 + Math.cos(a) * r, -L * .1 + Math.sin(a) * r], a, () => { shape(x, C, l, () => { x.moveTo(0, 0); x.lineTo(l * .35, -w); x.lineTo(l, 0); x.lineTo(l * .35, w); x.closePath(); }); line(x, C[0], .5, () => { x.moveTo(0, 0); x.lineTo(l, 0); x.moveTo(l * .35, -w); x.lineTo(l * .48, 0); x.lineTo(l * .35, w); }); }); }
      at(x, [L * .2, -L * .2], 0, () => shape(x, GOLD, 3, () => star(x, L * .16, L * .07, 4)));
    },
    bw(x, L, k, C) {   // 활대가 날갯죽지, 화살이 깃
      const n = 2 + k; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = .62 - 1.42 * t, l = L * (.95 + .28 * Math.sin(t * 2)); at(x, [L * .06, -L * .16], a, () => { rod(x, WOOD, l * .86, .9); shape(x, C, l, () => { x.moveTo(l * .8, -L * .1); x.lineTo(l * 1.02, 0); x.lineTo(l * .8, L * .1); x.lineTo(l * .86, 0); x.closePath(); }); for (const s of [-1, 1]) shape(x, C, l * .4, () => { x.moveTo(l * .1, 0); x.lineTo(l * .02, s * L * .12); x.lineTo(l * .26, s * L * .12); x.lineTo(l * .36, 0); x.closePath(); }); }); }
      const B = () => { x.moveTo(L * .2, -L * 1.12); x.bezierCurveTo(L * .42, -L * .98, L * .72, -L * .62, L * .62, -L * .22); x.bezierCurveTo(L * .76, L * .1, L * .5, L * .5, L * .18, L * .62); }; line(x, C[3], 2.9, B); line(x, C[2], 1.9, B); line(x, C[1], .8, B); line(x, '#FFFFFF', .5, () => { x.moveTo(L * .2, -L * 1.12); x.lineTo(L * .1, -L * .2); x.lineTo(L * .18, L * .62); });
    },
    sp(x, L, k, C) {   // 긴 자루와 창끝, 붉은 술
      const n = 2 + k; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = .5 - 1.55 * t, l = L * (1.02 + .34 * Math.sin(t * 2.1)), h = l * .66, w = L * .12; at(x, [0, -L * .04], a, () => { rod(x, WOOD, h, 1); for (const s of [-1, 0, 1]) line(x, s ? '#E8304A' : '#FF7A6A', 1, () => { x.moveTo(h, 0); x.quadraticCurveTo(h - L * .1, s * L * .06 + 1, h - L * .16, s * L * .1 + 1.6); }); shape(x, C, l, () => { x.moveTo(h, -w * .4); x.lineTo(h + (l - h) * .3, -w); x.lineTo(l, 0); x.lineTo(h + (l - h) * .3, w); x.lineTo(h, w * .4); x.closePath(); }); line(x, C[3], .4, () => { x.moveTo(h, 0); x.lineTo(l, 0); }); }); }
    },
    ax(x, L, k, C) {   // 큰 도끼날이 겹친 날개
      const one = (p, a, r) => at(x, p, a, () => { rod(x, WOOD, r * .62, 1.7); shape(x, C, r, () => { x.moveTo(r * .42, -r * .13); x.quadraticCurveTo(r * .68, -r * .16, r * .78, -r * .56); x.quadraticCurveTo(r * 1.22, 0, r * .78, r * .56); x.quadraticCurveTo(r * .68, r * .16, r * .42, r * .13); x.closePath(); }); line(x, '#FFFFFF', .9, () => { x.moveTo(r * .83, -r * .46); x.quadraticCurveTo(r * 1.13, 0, r * .83, r * .46); }); line(x, C[3], .5, () => x.arc(r * .62, 0, r * .07, 0, TAU)); });
      if (k > 1) one([0, L * .02], .5, L * (k > 2 ? .92 : .78)); one([0, -L * .1], -.62, L * 1.22);
    },
    dg(x, L, k, C) {   // 뼈마디 끝이 단검인 박쥐 날개
      const n = 2 + Math.min(2, k), wr = [L * .4, -L * .74], tips = []; for (let i = 0; i <= n; i++) { const a = -.55 + 2.05 * (i / n), r = L * (.92 - .3 * (i / n)); tips.push([wr[0] + Math.cos(a) * r, wr[1] + Math.sin(a) * r, a]); }
      x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * .1, -L * .55, ...wr); x.lineTo(tips[0][0], tips[0][1]); for (let i = 1; i <= n; i++) { const a = tips[i - 1], b = tips[i]; x.quadraticCurveTo((a[0] + b[0]) * .38 + wr[0] * .24, (a[1] + b[1]) * .38 + wr[1] * .24, b[0], b[1]); } x.quadraticCurveTo(L * .16, 0, 0, 0); x.fillStyle = mix(x.createRadialGradient(wr[0], wr[1], 1, wr[0], wr[1], L), C); x.fill(); x.strokeStyle = C[3]; x.lineWidth = LW; x.stroke();
      tips.forEach(t => { line(x, C[3], 1.3, () => { x.moveTo(...wr); x.lineTo(t[0], t[1]); }); at(x, t, t[2], () => shape(x, IRON, L * .26, () => { x.moveTo(-L * .12, -L * .07); x.quadraticCurveTo(L * .12, -L * .1, L * .24, L * .05); x.quadraticCurveTo(L * .06, L * .1, -L * .12, L * .06); x.closePath(); })); });
      line(x, C[3], 2.6, () => { x.moveTo(0, 0); x.quadraticCurveTo(L * .1, -L * .55, ...wr); }); line(x, C[1], 1.3, () => { x.moveTo(0, 0); x.quadraticCurveTo(L * .1, -L * .55, ...wr); });
    },
    gn(x, L, k, C) {   // 총열 끝에서 불을 뿜음, 어깨에 톱니
      const n = 1 + k; for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 1, a = .5 - 1.4 * t, h = L * (.56 + .16 * t), f = L * (.46 + .22 * Math.sin(t * 2)); at(x, [L * .04, -L * .08], a, () => { at(x, [h, 0], 0, () => { const w = L * .2; shape(x, C, f, () => { x.moveTo(0, -w * .5); x.quadraticCurveTo(f * .3, -w * 1.2, f * .62, -w * .9); x.lineTo(f * .56, -w * .35); x.lineTo(f, 0); x.lineTo(f * .56, w * .35); x.lineTo(f * .62, w * .9); x.quadraticCurveTo(f * .3, w * 1.2, 0, w * .5); x.closePath(); }); }); rod(x, IRON, h, L * .1); for (const q of [.45, .72, 1]) line(x, GOLD[2], 1, () => { x.moveTo(h * q, -L * .08); x.lineTo(h * q, L * .08); }); }); }
      at(x, [L * .12, -L * .12], .2, () => { shape(x, GOLD, 5, () => star(x, L * .25, L * .18, 8)); x.fillStyle = IRON[3]; x.beginPath(); x.arc(0, 0, L * .08, 0, TAU); x.fill(); });
    },
    bo(x, L, k, C) {   // 구름과 금테 두른 봉
      const p = []; const n = 4 + k; for (let i = 0; i < n; i++) { const t = i / (n - 1); p.push([L * (.1 + .78 * t), -L * (.12 + .72 * Math.sin(t * 1.7)), L * (.17 + .11 * Math.sin(t * 3))]); if (i) p.push([L * (.16 + .5 * t), L * (.12 - .42 * t), L * .17]); }
      x.fillStyle = C[3]; p.forEach(q => { x.beginPath(); x.arc(q[0], q[1], q[2] + LW, 0, TAU); x.fill(); }); x.fillStyle = mix(x.createLinearGradient(0, -L, L * .3, L * .3), C); p.forEach(q => { x.beginPath(); x.arc(q[0], q[1], q[2], 0, TAU); x.fill(); });
      p.filter((q, i) => i % 3 === 1).forEach(q => line(x, C[2], .8, () => { for (let a = 0; a < 7; a += .4) { const r = q[2] * .75 * (1 - a / 9); x[a ? 'lineTo' : 'moveTo'](q[0] + Math.cos(a + 2) * r, q[1] + Math.sin(a + 2) * r); } }));
      at(x, [-L * .02, L * .18], -.86, () => { const l = L * 1.5; rod(x, ['#FFC9A8', '#D8452E', '#A02418', '#4E0C08'], l, L * .1); for (const q of [0, .12, .88, 1]) line(x, GOLD[1], L * .17, () => { x.moveTo(l * q - .4, 0); x.lineTo(l * q + .4, 0); }); });
    },
    db(x, L, k, C) {   // 나비 날개 앞날이 두 자루 칼
      const lobe = (a, l, w, s) => at(x, [0, -L * .08], a, () => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * .2, -w, l * .95, -w * 1.1, l, -w * .25); x.bezierCurveTo(l * 1.04, w * .3, l * .7, w * .85, 0, 0); x.fillStyle = mix(x.createRadialGradient(l * .3, 0, 1, l * .45, 0, l * .7), C); x.fill(); x.strokeStyle = C[3]; x.lineWidth = LW * 1.6; x.stroke(); x.save(); x.clip(); for (let i = -2; i <= 2; i++) line(x, C[0], .5, () => { x.moveTo(0, 0); x.quadraticCurveTo(l * .5, i * w * .4, l * 1.1, i * w * .55); }); x.fillStyle = C[0]; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(l * .88, -w * .45 + i * w * .36, 1, 0, TAU); x.fill(); } x.restore();
        if (s) at(x, [0, 0], -.5, () => { const h = l * 1.12, q = L * .07; rod(x, GOLD, L * .22, 1); shape(x, IRON, h, () => { x.moveTo(L * .22, -q); x.quadraticCurveTo(h * .7, -q * 1.6, h, q * 1.6); x.quadraticCurveTo(h * .6, q * .9, L * .22, q); x.closePath(); }); line(x, GOLD[2], 1.4, () => { x.moveTo(L * .22, -q * 2); x.lineTo(L * .22, q * 2); }); }); });
      if (k > 1) lobe(.75, L * .8, L * .34, k > 2); lobe(-.5, L * 1.12, L * .46, true);
    },
    md(x, L, k, C) {   // 크게 휜 언월도 날
      const n = k > 2 ? 3 : k > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 1, a = .55 - 1.25 * t, r = L * (.86 + .4 * t); at(x, [0, -L * .04], a, () => { rod(x, WOOD, r * .42, 1.5); shape(x, C, r, () => { x.moveTo(r * .36, -r * .06); x.quadraticCurveTo(r * .6, -r * .1, r * .66, -r * .3); x.quadraticCurveTo(r * .74, -r * .16, r * .86, -r * .2); x.quadraticCurveTo(r * 1.02, -r * .22, r * 1.16, -r * .42); x.quadraticCurveTo(r * 1.22, r * .2, r * .74, r * .28); x.quadraticCurveTo(r * .5, r * .28, r * .36, r * .08); x.closePath(); }); line(x, '#FFFFFF', .9, () => { x.moveTo(r * 1.12, -r * .26); x.quadraticCurveTo(r * 1.1, r * .14, r * .72, r * .2); x.quadraticCurveTo(r * .56, r * .2, r * .46, r * .1); }); line(x, GOLD[1], 1.8, () => { x.moveTo(r * .37, -r * .1); x.lineTo(r * .37, r * .11); }); line(x, '#FFD23F', .9, () => { x.moveTo(r * .34, r * .08); x.quadraticCurveTo(r * .3, r * .2, r * .36, r * .3); }); }); }
    },
    pg(x, L, k, C) {   // 사슬에 매달린 쇠막대와 번개
      const n = 2 + k, B = t => [L * (.04 + .92 * t), -L * (.1 + .86 * Math.sin(t * 1.9))]; 
      for (let i = 0; i < n; i++) { const t = (i + .6) / n, p = B(t), l = L * (.56 + .2 * Math.sin(t * 2.4)); if (i % 2) at(x, p, 1.1 - .5 * t, () => { const w = L * .16; shape(x, C, l, () => { x.moveTo(0, -w * .6); x.lineTo(l * .5, -w); x.lineTo(l * .44, -w * .1); x.lineTo(l * 1.15, w * .1); x.lineTo(l * .4, w); x.lineTo(l * .48, w * .25); x.lineTo(0, w * .5); x.closePath(); }); }); else at(x, p, 1.25 - .5 * t, () => { chain(x, IRON, [[1, 0], [3, 0]]); at(x, [4, 0], 0, () => { rod(x, IRON, l * .62, L * .15); for (const q of [.12, .36, .6]) for (const s of [-1, 1]) shape(x, GOLD, 2, () => { x.moveTo(l * q - .9, s * L * .07); x.lineTo(l * q, s * L * .19); x.lineTo(l * q + .9, s * L * .07); x.closePath(); }); }); }); }
      chain(x, GOLD, arc(L, 7 + k * 2, B));
    },
    sr(x, L, k, C) {   // 크고 작은 표창이 날개꼴로 줄지음
      const S = [[.3, -.3, .3], [.74, -.68, .4], [.26, .16, .22], [1.06, -1.08, .27], [.68, -.12, .27], [.36, -.8, .19], [1.18, -.56, .19], [.58, .26, .16]].slice(0, 1 + k * 2 - (k > 3 ? 1 : 0));
      S.forEach((q, i) => at(x, [L * q[0], L * q[1]], .3 + i * .5, () => { const r = L * q[2] * 1.12; x.beginPath(); star(x, r, r * .34, 4); x.fillStyle = mix(x.createRadialGradient(0, 0, 0, 0, 0, r), C); x.fill(); x.strokeStyle = C[3]; x.lineWidth = LW * 1.3; x.stroke(); for (let j = 0; j < 4; j++) { x.rotate(TAU / 4); line(x, C[0], .45, () => { x.moveTo(r * .26, 0); x.lineTo(r * .84, 0); }); } x.fillStyle = C[3]; x.beginPath(); x.arc(0, 0, r * .17, 0, TAU); x.fill(); line(x, C[0], .5, () => x.arc(0, 0, r * .19, 0, TAU)); }));
    },
    fs(x, L, k, C) {   // 활짝 편 장풍 손바닥
      const f = [[-2.0, .56, .1], [-1.3, .92, .085], [-.9, 1.06, .09], [-.5, .98, .085], [-.08, .76, .075]], p = [L * .36, -L * .16];
      const hand = (q, c) => { x.lineCap = 'round'; x.strokeStyle = x.fillStyle = c; f.forEach(([a, l, w]) => { x.lineWidth = (w * L + q) * 2; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * l * L, p[1] + Math.sin(a) * l * L); x.stroke(); }); x.beginPath(); x.ellipse(p[0], p[1], L * .29 + q, L * .31 + q, -.6, 0, TAU); x.fill(); x.lineWidth = (L * .12 + q) * 2; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(L * .06, L * .02); x.stroke(); };
      if (k > 1) for (let i = 0; i < k; i++) { const a = .3 + .34 * i, r = L * (.98 - .12 * i); at(x, [p[0] * .8, p[1] * .8], a, () => shape(x, [C[1], C[2], C[2], C[3]], r, () => { x.moveTo(L * .3, -L * .16); x.quadraticCurveTo(r * .8, -L * .2, r * 1.06, 0); x.quadraticCurveTo(r * .8, L * .1, L * .3, L * .16); x.closePath(); })); }
      hand(LW, C[3]); hand(0, mix(x.createRadialGradient(p[0], p[1], 1, p[0], p[1], L * 1.05), C)); line(x, C[2], .7, () => { for (let a = 0; a < 9; a += .4) { const r = L * .24 * (1 - a / 10); x[a ? 'lineTo' : 'moveTo'](p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); } });
    },
    ks(x, L, k, C) {   // 사슬 끝마다 달린 낫
      const n = k > 2 ? 3 : k > 1 ? 2 : 1; for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 1, a = .6 - 1.35 * t, r = L * (.72 + .24 * t), q = L * .52; at(x, [0, -L * .04], a, () => { chain(x, GOLD, arc(L, 5, u => [q * u * .9, Math.sin(u * 5) * 1.2])); at(x, [q, 0], 0, () => { rod(x, WOOD, r * .3, 1.4); at(x, [r * .3, 0], 0, () => shape(x, C, r, () => { x.moveTo(-r * .08, r * .06); x.quadraticCurveTo(r * .04, -r * .62, r * .74, -r * .42); x.quadraticCurveTo(r * .98, -r * .3, r * .92, r * .22); x.quadraticCurveTo(r * .72, -r * .22, r * .42, -r * .2); x.quadraticCurveTo(r * .16, -r * .16, r * .08, r * .1); x.closePath(); })); }); }); }
    },
    fn(x, L, k, C) {   // 활짝 펼친 접부채 (매화 무늬)
      const fan = (a0, a1, R, n) => { const r0 = R * .3, zig = (r, i) => [Math.cos(a0 + (a1 - a0) * i / n) * r, Math.sin(a0 + (a1 - a0) * i / n) * r]; x.beginPath(); for (let i = 0; i <= n * 2; i++) { const q = zig(i % 2 ? R * 1.04 : R * .97, i / 2); x[i ? 'lineTo' : 'moveTo'](...q); } for (let i = n; i >= 0; i--) x.lineTo(...zig(r0, i)); x.closePath(); x.fillStyle = mix(x.createRadialGradient(0, 0, r0, 0, 0, R), C); x.fill(); x.strokeStyle = C[3]; x.lineWidth = LW * 1.4; x.stroke();
        for (let i = 0; i <= n; i++) { const e = i === 0 || i === n; line(x, e ? WOOD[3] : C[3], e ? 1.9 : .5, () => { x.moveTo(0, 0); x.lineTo(...zig(R * (e ? .99 : .96), i)); }); if (e) line(x, GOLD[1], .9, () => { x.moveTo(0, 0); x.lineTo(...zig(R * .97, i)); }); } line(x, GOLD[1], 1, () => x.arc(0, 0, R * .9, a0, a1)); for (const i of [.22, .52, .8]) at(x, zig(R * .66, n * i), i * 3, () => { x.fillStyle = '#E0305E'; for (let j = 0; j < 5; j++) { x.rotate(TAU / 5); x.beginPath(); x.arc(R * .07, 0, R * .055, 0, TAU); x.fill(); } x.fillStyle = '#FFE07A'; x.beginPath(); x.arc(0, 0, R * .035, 0, TAU); x.fill(); }); };
      at(x, [L * .02, -L * .02], 0, () => { fan(-1.5, .62 - (4 - k) * .18, L * 1.22, 5 + k); x.fillStyle = GOLD[1]; x.beginPath(); x.arc(0, 0, 1.4, 0, TAU); x.fill(); });
    }
  };
  const wingC = {};
  function wing(id, L, k) {
    const key = id + L + '_' + k; if (wingC[key]) return wingC[key]; const C = STY[id].c, raw = document.createElement('canvas'); raw.width = W * SC; raw.height = H * SC;
    const x = raw.getContext('2d'); x.scale(SC, SC); x.translate(AX, AY); ART[id](x, L, k, C);
    const o = document.createElement('canvas'); o.width = raw.width; o.height = raw.height; const y = o.getContext('2d'); y.shadowColor = C[1]; y.shadowBlur = (1 + k) * SC; y.drawImage(raw, 0, 0); y.shadowBlur = 0; y.drawImage(raw, 0, 0); return (wingC[key] = o);
  }
  const SET = [null, [[15.5, 0, 0, .92]], [[18.5, 0, 0, .95]], [[13, .75, 2, .92], [21.5, -.04, 0, .97]], [[15, .72, 2, .95], [25, -.1, -1, 1]]];

  function draw(c, id, st, px, py, view, face, now, o, layer) {
    const S = STY[id]; if (!S || !st) return; o = o || {}; const front = view === 'b', ga = c.globalAlpha, T = now / 1000, C = S.c, cy = py - (o.h || 60) * .36;
    if (layer === 'back') halo(c, C, st, px, cy, T, ga);
    SET[st].forEach((q, i) => {
      if ((layer === 'front') !== (front && i === SET[st].length - 1)) return;   // 뒷모습은 맨 위 한 쌍만 등 위에
      const [L, rot, dy, al] = q, w = Math.sin(T * (o.mv ? 7 : 2.3) - i * .55), open = (o.atk ? 1.12 : 1) * (o.mv ? .9 : 1), im = wing(id, L, st);
      const one = (sx, ox, k, a) => { c.save(); c.globalAlpha = a * ga; c.translate(px + ox, cy + dy); c.scale(sx * (1 - .09 * (w + 1) / 2 * (o.mv ? 1.8 : 1)) * k * open, k * open); c.rotate(rot * .8 + w * (o.mv ? .11 : .06)); c.drawImage(im, -AX, -AY, W, H); c.restore(); };
      if (view === 's') { const b = face < 0 ? 1 : -1; one(b * .62, b * 1 - b * 5, .92, al * .7); one(b * .95, b * 3, 1, al); }
      else { one(1, 3, 1, al); one(-1, -3, 1, al); }
    });
    if (layer === 'front' && !o.few) bits(c, S, id, st, px, cy, T, view, face, ga);
  }
  function halo(c, C, st, px, cy, T, ga) {   // 마지막 단계: 머리 뒤에서 천천히 도는 고리
    if (st < 4) return; c.save(); c.globalAlpha = .95 * ga; c.translate(px, cy - 21); c.scale(.62, .62);
    [[2.6, C[3], 21], [1.3, C[0], 21], [.8, C[1], 24.5]].forEach(q => { c.strokeStyle = q[1]; c.lineWidth = q[0]; c.beginPath(); c.arc(0, 0, q[2], 0, TAU); c.stroke(); });
    c.rotate(T * .35); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); const l = i % 3 ? 4 : 8; c.fillStyle = i % 3 ? C[1] : C[0]; c.strokeStyle = C[3]; c.lineWidth = .5; c.beginPath(); c.moveTo(25, -1.6); c.lineTo(25 + l, 0); c.lineTo(25, 1.6); c.closePath(); c.fill(); c.stroke(); }
    c.restore();
  }
  function bits(c, S, id, st, px, cy, T, view, face, ga) {   // 흩날리는 작은 깃 (둘째 단계부터)
    if (st < 2) return; const C = S.c, N = [0, 0, 2, 3, 5][st], R = [0, 0, 12, 16, 20][st], sh = P[BIT[id] || 'feather'];
    for (let i = 0; i < N; i++) { const r = rnd(i), ph = (T * (.22 + r * .15) + rnd(i + 40)) % 1, sd = view === 's' ? -face : i % 2 ? 1 : -1, x = px + sd * (12 + R * rnd(i + 9)) + Math.sin(T * 1.6 + i) * 4, y = cy - 22 + ph * 52; c.save(); c.globalAlpha = Math.sin(ph * Math.PI) * .95 * ga; c.translate(x, y); c.rotate(Math.sin(T * 1.8 + i * 2) * 1.1 + i); shape(c, C, 6, () => sh(c, 5 + r * 3, 2.4), .4); c.restore(); }
  }
  window.GoWings = { draw, STY, ART, stat: () => ({ n: Object.keys(wingC).length, px: Object.keys(wingC).length * W * H * SC * SC }) };
})();
