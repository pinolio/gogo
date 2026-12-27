/* 스킬 모양 크기 (12/28 선생님: 「케릭터에 비해 스킬 모양이 너무 큼」)
 *  그림만 줄임 · 맞는 넓이와 피해는 그대로. 보스·몬스터 기술(Fx.mon)은 줄이지 않음
 *  Fx.K = 크기 배수 (1 = 예전 크기)
 *  방법: 스킬 하나가 만드는 그림·입자를 모두 그 자리(sz.x, sz.y)를 가운데로 줄여 그림. 장판·탄·보호막은 그릴 때 줄임. 스승 스킬(art, jobfuse 의 pic·ring·dot)은 그림마다 줄임 */
(function () {
  'use strict';
  const Fx = window.GoRPGFx; if (!Fx) return;
  Fx.fit = (c, z) => { c.translate(z.x, z.y); if (z.a != null) { c.rotate(z.a); c.scale(z.kx, z.k); c.rotate(-z.a); } else c.scale(z.k, z.k); c.translate(-z.x, -z.y); };
  Fx.K = 0.64;
  const on = () => Fx.K < 1 && !Fx.mon && !Fx.sz && !Fx.inFit;
  // 스킬 그림을 만드는 함수: at = 줄이는 가운데와 배수
  const wrap = (n, at) => { const f = Fx[n]; if (!f) return; Fx[n] = (...q) => { if (!on()) return f(...q); Fx.sz = at(...q); try { return f(...q); } finally { Fx.sz = null; } }; };
  const mid = (x, y) => ({ x, y, k: Fx.K });
  ['nova', 'fall', 'castCircle', 'shieldCast', 'heal'].forEach(n => wrap(n, mid));
  // 길게 뻗는 스킬: 두께를 더 줄이고 길이는 조금만 (어디까지 닿는지 보이게)
  ['beam', 'lance'].forEach(n => wrap(n, (x, y, dx, dy) => ({ x, y, k: Fx.K, kx: Math.min(1, Fx.K + 0.24), a: Math.atan2(dy, dx) })));
  // 그릴 때 줄이는 것
  const draw = (n, at) => { const f = Fx[n]; if (!f) return; Fx[n] = (...q) => { const z = on() && at(...q); if (!z) return f(...q); const c = q[0]; c.save(); Fx.fit(c, z); Fx.inFit = true; try { return f(...q); } finally { Fx.inFit = false; c.restore(); } }; };
  draw('drawShot', (c, s) => (s.mine !== false && !s.wsh ? { x: s.x, y: s.y, k: Fx.K } : null));
  draw('drawPool', (c, p) => ({ x: p.x, y: p.y, k: Math.min(1, Fx.K + 0.12) }));
  draw('drawShield', (c, x, y) => ({ x, y, k: Math.min(1, Fx.K + 0.12) }));
})();
