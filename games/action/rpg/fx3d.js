/*
 * gogo?gogo! — skillcom RPG · 3D 순간 (선생님 12/26 "3D 넣으면 화려할 것 같은데, 특히 렉이 걸리는지 고민해서")
 *  게임 중에는 3D 를 계산하지 않음. 3D 로 만든 장면을 미리 찍어 두고 틀기만 함 → 그래픽 카드가 약한 학교 컴퓨터·휴대폰도 부담이 거의 없음
 *   ① 보스 등장 장면: vid/bi_<보스>.mp4 (3.4초 · 960×540) — 나오는 동안 게임은 멈추고 뒤 화면도 그리지 않음
 *      접속할 때마다 보스마다 처음 한 번만 · 아무 키나 누르면 건너뜀 · 파티 중에는 안 나옴
 *      영상을 제때 못 받으면(느린 인터넷) 기다리게 하지 않고 그냥 싸움 시작
 *   ② 운석: img/vfx/fx3_meteor.webp 한 장 (떨어지는 8장 + 터지는 18장) — 화염 비가 씀 (vfx.js)
 *  새 보스 장면을 더할 때: 영상을 vid/ 에 넣고 아래 INTRO 에 한 줄
 */
(function () {
  'use strict';
  const INTRO = { 8: { src: 'bi_rb8.mp4', hit: 0.85, roar: 2.45, col: '#FF6A2A', wash: '255,196,110' } };   // 열쇠 = 사냥터 보스 번호(mon.ri)
  const VID = 'games/action/rpg/vid/', VER = 458, WAIT = 700;   // WAIT: 영상이 이만큼(ms) 안에 준비되지 않으면 건너뜀
  const seen = {}, pre = {};
  let on = null;
  const of = M => (M && M.boss && M.mon ? INTRO[M.mon.ri] : null);
  /* 보스 방 바로 앞 맵에 오면 미리 받아 둠 */
  function warm(M) { const I = of(M); if (!I || pre[I.src] || seen[M.id]) return; const v = pre[I.src] = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = VID + I.src + '?v=' + VER; v.load(); }
  /* host = 게임 화면 칸 · o = { M, lv, boom(k), start(), end() } */
  function play(host, o) {
    const I = of(o.M); if (!I || on || seen[o.M.id] || !host) return false;
    warm(o.M); const v = pre[I.src]; seen[o.M.id] = 1;
    const el = document.createElement('div'); el.className = 'rg-bi'; el.innerHTML = '<div class="rg-bi-nm"><b></b><i></i></div><em>아무 키나 누르면 건너뛰기</em>';
    el.style.cssText = '--c:' + I.col; el.querySelector('b').textContent = o.M.mon.name; el.querySelector('i').textContent = 'Lv.' + o.lv;
    el.insertBefore(v, el.firstChild); el.style.opacity = 0; host.appendChild(el);
    let done = false, hit = 0, raf = 0, began = false; const t0 = performance.now();
    const fin = skip => {
      if (done) return; done = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); el.removeEventListener('pointerdown', tap); v.onended = v.onerror = null;
      try { v.pause(); } catch (e) { /* noop */ } delete pre[I.src]; on = null; o.end(!skip && began);
      if (!began) { v.removeAttribute('src'); v.load(); el.remove(); return; }
      el.style.background = `rgba(${I.wash},1)`; v.style.display = 'none'; el.classList.add('out'); v.removeAttribute('src'); v.load(); setTimeout(() => el.remove(), 420);   // 불길이 걷히며 진짜 싸움터가 보임
    };
    const key = e => { if (performance.now() - t0 < 250 || e.repeat) return; e.preventDefault(); e.stopPropagation(); fin(true); }, tap = e => { e.preventDefault(); e.stopPropagation(); fin(true); };
    const tick = () => {
      if (done) return; raf = requestAnimationFrame(tick); const t = v.currentTime;
      if (!began) { if (t > 0) { began = true; el.style.opacity = 1; } else if (performance.now() - t0 > WAIT) fin(); return; }
      if (hit < 1 && t >= I.hit) { hit = 1; o.boom(1); el.classList.add('nm'); }
      if (hit < 2 && t >= I.roar) { hit = 2; o.boom(2); }
      if (performance.now() - t0 > 9000) fin();   // 영상이 중간에 멈춰도 갇히지 않게
    };
    on = { fin, shown: () => began }; o.start(); window.addEventListener('keydown', key, true); el.addEventListener('pointerdown', tap); v.onended = () => fin(); v.onerror = () => fin();
    try { v.currentTime = 0; } catch (e) { /* noop */ } const p = v.play(); if (p && p.catch) p.catch(() => fin()); raf = requestAnimationFrame(tick);
    return true;
  }
  /* 운석 그림 한 장 */
  let mt = null;
  function meteor() { if (!mt) { mt = { im: new Image(), ok: false }; mt.im.onload = () => { const d = () => { mt.ok = true; }; if (mt.im.decode) mt.im.decode().then(d, d); else d(); }; mt.im.src = (window.GOGO_BASE || '') + 'games/action/rpg/img/vfx/fx3_meteor.webp?v=' + VER; } return mt.ok ? mt.im : null; }
  const FALL = { w: 200, h: 300, n: 8, hx: 145, hy: 238 }, BOOM = { w: 320, h: 260, n: 18, hx: 160, hy: 190, dur: 0.65 };
  const fall = (c, im, k, x, y, s) => { const i = Math.min(FALL.n - 1, Math.floor(k * FALL.n)); c.drawImage(im, i * FALL.w, 0, FALL.w, FALL.h, x - FALL.hx * s, y - FALL.hy * s, FALL.w * s, FALL.h * s); };
  const boom = (c, im, k, x, y, s) => { const i = Math.min(BOOM.n - 1, Math.floor(k * BOOM.n)); c.drawImage(im, (i % 6) * BOOM.w, 300 + Math.floor(i / 6) * BOOM.h, BOOM.w, BOOM.h, x - BOOM.hx * s, y - BOOM.hy * s, BOOM.w * s, BOOM.h * s); };
  window.GoRPG3 = { INTRO, warm, play, stop: () => { if (on) on.fin(true); }, busy: () => !!on, shown: () => !!(on && on.shown()), meteor, fall, boom, BOOM_SEC: BOOM.dur, reset: () => { Object.keys(seen).forEach(k => delete seen[k]); } };
})();
