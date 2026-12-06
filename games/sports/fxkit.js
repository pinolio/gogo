/*
 * gogo?gogo! — 빛 효과 도구 (v291, 메카 대전 · 일단 덤벼 공용)
 *  네모 점 대신 빛나는 동그라미·불꽃 줄·충격파·번개를 그림.
 *  무거운 shadowBlur 는 쓰지 않고, 색마다 한 번 만든 '빛 번짐' 그림(64px)을 다시 씀 → 렉이 적음.
 *  쓰는 법: const X = window.GoFx; X.glow(ctx, x, y, r, '#FFD23F', 0.8)
 */
(function () {
  'use strict';
  const cache = new Map();
  function rgb(c) {
    c = String(c || '#FFFFFF');
    if (c[0] === '#') { let h = c.slice(1); if (h.length === 3) h = h.split('').map(s => s + s).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2]] : [255, 255, 255];
  }
  // 가운데는 흰빛, 바깥으로 갈수록 그 색으로 옅어지는 동그라미 (한 번 만들어 둠)
  function sprite(color) {
    let c = cache.get(color); if (c) return c;
    const [r, g, b] = rgb(color), S = 64;
    c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, `rgba(${Math.min(255, r + 90)},${Math.min(255, g + 90)},${Math.min(255, b + 90)},.95)`);
    gr.addColorStop(0.45, `rgba(${r},${g},${b},.55)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    if (cache.size > 80) cache.clear();
    cache.set(color, c); return c;
  }
  const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
  function add(ctx, fn) { const o = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = o; }

  const X = {
    rgba,
    sprite,
    // 빛 번짐 동그라미 (r = 바깥 반지름)
    glow(ctx, x, y, r, color, a) {
      if (r <= 0.5 || a <= 0) return;
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, a == null ? 1 : a);
      add(ctx, () => ctx.drawImage(sprite(color), x - r, y - r, r * 2, r * 2));
      ctx.globalAlpha = ga;
    },
    // 빛나는 줄 (탄 꼬리·불꽃 줄): 넓고 옅은 줄 + 가운데 밝은 줄
    streak(ctx, x1, y1, x2, y2, color, w, a) {
      a = a == null ? 1 : a;
      add(ctx, () => {
        ctx.lineCap = 'round';
        const gr = ctx.createLinearGradient(x1, y1, x2, y2);
        gr.addColorStop(0, rgba(color, 0)); gr.addColorStop(1, rgba(color, 0.55 * a));
        ctx.strokeStyle = gr; ctx.lineWidth = w * 2.4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        const g2 = ctx.createLinearGradient(x1, y1, x2, y2);
        g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, `rgba(255,255,255,${0.9 * a})`);
        ctx.strokeStyle = g2; ctx.lineWidth = Math.max(1, w * 0.7); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.lineCap = 'butt';
      });
    },
    // 충격파 고리 (t: 0 → 1 로 커지며 옅어짐)
    shock(ctx, x, y, r, color, t, sq) {
      const rr = r * (0.35 + 0.65 * t), a = 1 - t; if (a <= 0) return;
      sq = sq || 1;
      add(ctx, () => {
        ctx.save(); ctx.translate(x, y); ctx.scale(1, sq);
        ctx.strokeStyle = rgba(color, 0.35 * a); ctx.lineWidth = 14 * a + 4; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.85 * a})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
    },
    // 폭발: 불덩이 빛 + 충격파 + 불꽃 조각 (t: 0 → 1)
    boom(ctx, x, y, r, color, t, seed) {
      const a = 1 - t;
      X.glow(ctx, x, y, r * (0.5 + 0.9 * Math.min(1, t * 3)) * (1.1 - t * 0.4), '#FFF1A8', a);
      X.glow(ctx, x, y, r * (0.8 + 0.7 * t), color, a * 0.9);
      X.shock(ctx, x, y, r * 1.15, color, Math.min(1, t * 1.4));
      let s = seed || 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < 10; k++) {
        const an = rnd() * Math.PI * 2, d0 = r * (0.2 + 0.9 * t) * (0.6 + rnd() * 0.6), len = r * 0.35 * a;
        const x1 = x + Math.cos(an) * d0, y1 = y + Math.sin(an) * d0;
        X.streak(ctx, x1 - Math.cos(an) * len, y1 - Math.sin(an) * len, x1, y1, k % 2 ? '#FFD23F' : color, 2.2, a);
      }
    },
    // 번개: 매번 모양이 바뀌는 지그재그 + 빛 + 잔가지
    bolt(ctx, x1, y1, x2, y2, color, a, w) {
      a = a == null ? 1 : a; w = w || 3;
      const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, n = Math.max(4, Math.round(l / 22));
      const pts = [[x1, y1]];
      for (let k = 1; k < n; k++) { const o = (Math.random() - 0.5) * Math.min(28, l * 0.18); pts.push([x1 + dx * k / n + nx * o, y1 + dy * k / n + ny * o]); }
      pts.push([x2, y2]);
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); };
      add(ctx, () => {
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(color, 0.28 * a); ctx.lineWidth = w * 5; path(); ctx.stroke();
        ctx.strokeStyle = rgba(color, 0.8 * a); ctx.lineWidth = w * 1.8; path(); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = Math.max(1, w * 0.6); path(); ctx.stroke();
        // 잔가지 2개
        for (let b = 0; b < 2; b++) {
          const i = 1 + Math.floor(Math.random() * (pts.length - 2)), p = pts[i], an = Math.atan2(dy, dx) + (Math.random() - 0.5) * 2.2, bl = 12 + Math.random() * 18;
          ctx.strokeStyle = rgba(color, 0.7 * a); ctx.lineWidth = w * 0.8; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + Math.cos(an) * bl, p[1] + Math.sin(an) * bl); ctx.stroke();
        }
        ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
      });
      X.glow(ctx, x2, y2, 16 * w / 3, color, a);
    },
    // 칼날 궤적 (초승달): 가운데 a 방향, 벌어진 각 arc, 반지름 r, t 0→1
    slash(ctx, x, y, r, ang, arc, color, t, sq) {
      const a = 1 - t; if (a <= 0) return;
      const sweep = arc * (0.55 + 0.45 * Math.min(1, t * 2.5)), s0 = ang - arc / 2, s1 = s0 + sweep;
      sq = sq || 1;
      add(ctx, () => {
        ctx.save(); ctx.translate(x, y); ctx.scale(1, sq);
        const th = r * 0.28;
        const gr = ctx.createRadialGradient(0, 0, r - th, 0, 0, r + 2);
        gr.addColorStop(0, rgba(color, 0)); gr.addColorStop(0.7, rgba(color, 0.65 * a)); gr.addColorStop(1, `rgba(255,255,255,${0.95 * a})`);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r + 2, s0, s1); ctx.arc(0, 0, r - th, s1, s0, true); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, s0 + sweep * 0.25, s1); ctx.stroke();
        ctx.restore();
      });
    },
    // 빛 알갱이 (네모 점 대신): 움직이는 방향으로 짧은 꼬리
    spark(ctx, x, y, vx, vy, color, a, size) {
      size = size || 3;
      X.streak(ctx, x - vx * 2.2, y - vy * 2.2, x, y, color, size * 0.9, a);
      X.glow(ctx, x, y, size * 3, color, a);
    }
  };
  window.GoFx = X;
})();
