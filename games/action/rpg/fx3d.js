/*
 * gogo?gogo! — skillcom RPG · 3D 순간 (선생님 12/26 "3D 넣으면 화려할 것 같은데, 특히 렉이 걸리는지 고민해서")
 *  게임 중에는 3D 를 계산하지 않음. 3D 로 만든 장면을 미리 찍어 두고 틀기만 함 → 그래픽 카드가 약한 학교 컴퓨터·휴대폰도 부담이 거의 없음
 *   보스 등장 장면: vid/bi_<보스>.mp4 (4.4~5초 · 960×540) — 나오는 동안 게임은 멈추고 뒤 화면도 그리지 않음
 *      접속할 때마다 보스마다 처음 한 번만 · 「건너뛰기」 단추나 Enter·Esc 로만 건너뜀 (12/31: 공격·이동을 누르던 손에 바로 닫혀서 바꿈) · 파티 중에는 안 나옴
 *      영상을 제때 못 받으면(느린 인터넷) 기다리게 하지 않고 그냥 싸움 시작
 *  새 보스 장면을 더할 때: 영상을 vid/ 에 넣고 아래 INTRO 에 한 줄
 */
(function () {
  'use strict';
  /* 열쇠 = 사냥터 보스 번호(mon.ri) · hit 쿵 소리 나는 때(초, 첫 번째에 이름이 나옴) · wash 끝나며 덮는 색 */
  const INTRO = {
    0: { src: 'bi_rb0.mp4', hit: [1.75, 2.42, 4.1], col: '#6BE84A', wash: '120,232,84' },     // 거대 슬라임 왕
    1: { src: 'bi_rb1.mp4', hit: [0.95, 2.8, 3.98], col: '#8CFF4A', wash: '196,214,140' },    // 숲의 수호 골렘
    2: { src: 'bi_rb2.mp4', hit: [1.35, 1.97, 4.08], col: '#3AE0A0', wash: '60,190,130' },     // 늪의 여왕 슬라임
    3: { src: 'bi_rb3.mp4', hit: [1.92, 2.47, 4.0], col: '#FFB83A', wash: '246,206,128' },     // 모래 왕 전갈
    4: { src: 'bi_rb4.mp4', hit: [1.0, 2.36, 2.9, 4.34], col: '#FF7A3A', wash: '255,178,90' },   // 바위산 거인
    5: { src: 'bi_rb5.mp4', hit: [1.35, 2.35, 3.78], col: '#5AC8FF', wash: '226,246,255' },    // 얼음 여왕 골렘
    6: { src: 'bi_rb6.mp4', hit: [1.55, 2.45, 3.92], col: '#A070FF', wash: '206,186,255' },    // 수정 골렘 왕
    7: { src: 'bi_rb7.mp4', hit: [1.72, 2.62, 3.08, 4.12], col: '#5AB4FF', wash: '214,236,255' },   // 폭풍 거인
    8: { src: 'bi_rb8.mp4', hit: [1.95, 2.6, 3.72], col: '#FF6A2A', wash: '255,196,110' }     // 흑룡 이무기
  };
  /* 12/27 색이 다른 지역 보스 (regionboss.js): 바탕 장면과 때는 같고 영상만 다름 */
  const SKIN = { '0b': ['#FF8A3A', '255,186,110'], '0c': ['#C060FF', '214,150,255'], '1b': ['#FF9A3A', '236,190,130'], '1c': ['#7AA0FF', '170,190,240'], '2b': ['#FF6A90', '230,120,150'], '2c': ['#FFD83A', '220,200,90'],
    '3b': ['#4AD8FF', '150,226,240'], '3c': ['#FF4A5A', '250,150,150'], '4b': ['#4AB8FF', '110,190,255'], '4c': ['#B070FF', '190,140,255'], '5b': ['#A890FF', '226,220,255'], '5c': ['#FF8AC8', '255,226,242'],
    '6b': ['#FFD070', '255,230,180'], '6c': ['#4AFFC0', '180,255,226'], '7b': ['#FFD23F', '255,236,190'], '7c': ['#6AFF9A', '206,255,220'], '8b': ['#4AB0FF', '130,200,255'], '8c': ['#4AFFB0', '130,240,190'] };
  Object.keys(SKIN).forEach(k => { INTRO[k] = { src: `bi_rb${k}.mp4`, hit: INTRO[k[0]].hit, col: SKIN[k][0], wash: SKIN[k][1] }; });
  const VID = 'games/action/rpg/vid/', VER = 468, WAIT = 700;   // WAIT: 영상이 이만큼(ms) 안에 준비되지 않으면 건너뜀
  const seen = {}, pre = {};
  let on = null;
  const who = M => (M && (M.lair ? M.bossMon : M.boss ? M.mon : null)), of = M => { const b = who(M); return b ? INTRO[b.ri + (b.skin || '')] : null; };
  /* 보스 방 바로 앞 맵에 오면 미리 받아 둠 */
  function warm(M) { const I = of(M); if (!I || pre[I.src] || seen[M.id]) return; const v = pre[I.src] = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = VID + I.src + '?v=' + VER; v.load(); }
  /* host = 게임 화면 칸 · o = { M, lv, boom(k), start(), end() } */
  function play(host, o) {
    const I = of(o.M); if (!I || on || seen[o.M.id] || !host) return false;
    warm(o.M); const v = pre[I.src]; seen[o.M.id] = 1;
    const el = document.createElement('div'); el.className = 'rg-bi'; el.innerHTML = '<div class="rg-bi-nm"><b></b><i></i></div><button type="button" tabindex="-1">건너뛰기 ▶▶</button>';
    el.style.cssText = '--c:' + I.col; el.querySelector('b').textContent = who(o.M).name; el.querySelector('i').textContent = 'Lv.' + o.lv;
    el.insertBefore(v, el.firstChild); el.style.opacity = 0; host.appendChild(el);
    let done = false, hit = 0, raf = 0, began = false; const t0 = performance.now();
    const fin = skip => {
      if (done) return; done = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); el.removeEventListener('pointerdown', tap); v.onended = v.onerror = null;
      try { v.pause(); } catch (e) { /* noop */ } delete pre[I.src]; on = null; o.end(!skip && began);
      if (!began) { delete seen[o.M.id]; v.removeAttribute('src'); v.load(); el.remove(); return; }   // 늦어서 못 보여 줬으면 다음에 들어올 때 다시
      el.style.background = `rgba(${I.wash},1)`; v.style.display = 'none'; el.classList.add('out'); v.removeAttribute('src'); v.load(); setTimeout(() => el.remove(), 420);   // 불길이 걷히며 진짜 싸움터가 보임
    };
    /* 싸우던 손이 닿아도 닫히지 않게: 다른 키·다른 곳은 게임으로도 보내지 않고 그냥 넘김 (F5·Ctrl 은 브라우저가 씀) */
    const key = e => { e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return; e.preventDefault(); if (began && !e.repeat && (e.key === 'Enter' || e.key === 'Escape')) fin(true); };
    const tap = e => { e.preventDefault(); e.stopPropagation(); if (began && e.target.closest('button')) fin(true); };
    const tick = () => {
      if (done) return; raf = requestAnimationFrame(tick); const t = v.currentTime;
      if (!began) { if (t > 0) { began = true; el.style.opacity = 1; } else if (performance.now() - t0 > WAIT) fin(); return; }
      if (hit < I.hit.length && t >= I.hit[hit]) { if (!hit) el.classList.add('nm'); hit++; o.boom(); }
      if (performance.now() - t0 > 10000) fin();   // 영상이 중간에 멈춰도 갇히지 않게
    };
    on = { fin, shown: () => began }; o.start(); window.addEventListener('keydown', key, true); el.addEventListener('pointerdown', tap); el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); v.onended = () => fin(); v.onerror = () => fin();
    try { v.currentTime = 0; } catch (e) { /* noop */ } const p = v.play(); if (p && p.catch) p.catch(() => fin()); raf = requestAnimationFrame(tick);
    return true;
  }
  window.GoRPG3 = { INTRO, warm, play, stop: () => { if (on) on.fin(true); }, busy: () => !!on, shown: () => !!(on && on.shown()), reset: () => { Object.keys(seen).forEach(k => delete seen[k]); } };
})();
