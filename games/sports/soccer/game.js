/*
 * gogo?gogo! — 아바타 축구 (팀마다 11명 · 플레이어 1대1 또는 2대2) · 휴대폰에서 조이스틱 + 버튼 5개로 (2026-12-28 선생님: "피파 같은 게임 … 조이스틱" → "선수 11명 … 선수 교체 버튼 … 롱패스 … 강슛 게이지")
 *  - 규칙 = rule.js(GoSoccerRule) · 3D = soccer3d.js(GoSoccer3D) · 여기 = 조작 · 글자 · 소리 · 온라인
 *  - 휴대폰: 시작하면 저절로 전체 화면 + 가로(되는 기기만). 세로로 들어도 그림 아래에 조작판이 나옴
 *  - 온라인: 방장 기기가 규칙을 계산해 초당 12번 보내고(st), 손님은 조이스틱(in)과 버튼(dn·up)만 보냄. 나머지 선수는 컴퓨터
 *  - 사람이 혼자인 편은 공을 잡은 선수로 저절로 바뀜(피파처럼). 한 편에 사람이 둘이면 서로 다른 선수를 움직임
 */
(function () {
  'use strict';
  const S = window.GoSport, R11 = window.GoSoccerRule, W = 960, H = 540, DIR = 'games/sports/soccer/', V = '?v=522'; const R = R11;   // 팀은 늘 11명 (3명씩 뛰는 작은 경기장 R11.small 은 v515 부터 안 씀)
  const BTN = [['shot', '슛', '태클'], ['pass', '패스', '같이 압박'], ['short', '짧은 슛', '공 뺏기'], ['swap', '선수 교체', '선수 교체']], CODE = { shot: 0, pass: 1, short: 2, swap: 3 }, LONG = { shot: '강슛', pass: '롱패스', short: '칩슛' };
  const ACTS = ['', 'shot', 'flick', 'pass', 'poke', 'throw', 'slide', 'fall', 'stumble', 'dive', 'head'], FULL = R.FULL, SPS = ['', 'throw', 'corner', 'gk', 'free', 'pen'];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), clockText = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  const CSS = `
  .sc-pad { display: none; position: absolute; inset: 0; z-index: 20; pointer-events: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .sc-pad.on { display: block; }
  .cabinet[data-g="soccer"] { position: relative; }
  .sc-zone { position: absolute; left: 0; bottom: 0; width: 46%; height: 82%; pointer-events: auto; touch-action: none; }
  .sc-base { position: absolute; width: 124px; height: 124px; margin: -62px 0 0 -62px; border-radius: 50%; background: rgba(18, 26, 74, .42); border: 3px solid rgba(255, 255, 255, .8); left: 92px; top: calc(100% - 88px); }
  .sc-knob { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%; background: #FFD23F; border: 3px solid #1D2340; box-shadow: 0 3px 0 rgba(10, 14, 36, .5); }
  .sc-b { position: absolute; border-radius: 50%; border: 3px solid #FFFFFF; color: #1D2340; font: 800 17px/1.1 Pretendard, sans-serif; pointer-events: auto; touch-action: none; display: grid; place-items: center; text-align: center; padding: 4px; opacity: .88; box-shadow: 0 4px 0 rgba(10, 14, 36, .45); overflow: hidden; word-break: keep-all; }
  .sc-b.down { transform: translateY(3px) scale(.95); opacity: 1; box-shadow: 0 0 0 5px rgba(255, 255, 255, .45); }
  .sc-b i { position: absolute; left: 0; right: 0; bottom: 0; height: 0; background: rgba(255, 255, 255, .6); } .sc-b span { position: relative; }
  .sc-shot { width: 92px; height: 92px; right: 20px; bottom: 26px; background: #FF6A5A; font-size: 23px; }
  .sc-pass { width: 78px; height: 78px; right: 126px; bottom: 16px; background: #6FE08A; }
  .sc-short { width: 78px; height: 78px; right: 106px; bottom: 106px; background: #FFD23F; }
  .sc-swap { width: 74px; height: 74px; right: 14px; bottom: 134px; background: #7CC4FF; font-size: 16px; }
  .sc-dash { width: 78px; height: 78px; right: 216px; bottom: 24px; background: #FF9A3D; font-size: 18px; } .sc-dash i { background: rgba(111, 224, 138, .8); } .sc-dash.tired { background: #FF6A5A; } .sc-dash.tired i { background: rgba(255, 210, 63, .8); }
  @media (orientation: landscape) and (max-width: 700px) { .sc-dash { width: 72px; height: 72px; right: 84px; bottom: 196px; } }
  .sc-b.long i { background: rgba(255, 90, 60, .75); } .sc-pass.long i { background: rgba(60, 140, 255, .7); }
  .sc-pad.def .sc-b { font-size: 15px; } .sc-pad.def .sc-shot { font-size: 21px; } .sc-pad .sc-shot.sl { font-size: 17px; }
  @media (orientation: portrait) {
    .cabinet[data-g="soccer"]:fullscreen, .cabinet[data-g="soccer"].fs-max { flex-direction: column; justify-content: center; }
    .cabinet[data-g="soccer"]:-webkit-full-screen { flex-direction: column; }
    .cabinet[data-g="soccer"] .sc-pad.on { position: relative; inset: auto; width: 100%; height: 290px; flex: none; margin-top: 8px; background: linear-gradient(180deg, #24358C, #141C52); border-radius: 14px; }
    .sc-pad .sc-zone { height: 100%; width: 50%; } .sc-pad .sc-base { top: 58%; left: 50%; } .sc-pad .sc-dash { width: 74px; height: 74px; right: 84px; bottom: 198px; }
  }`;
  function css() { if (document.getElementById('scCss')) return; const s = document.createElement('style'); s.id = 'scCss'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- 소리 (파일 없이 만들어 냄 · 음악을 끄면 같이 꺼짐) ---------- */
  let AC = null, crowd = null; const mute = () => !!(window.GoBGM && window.GoBGM.isMuted());
  function audio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } }
  const tone = (f0, f1, d, v, type, at) => { const t = AC.currentTime + (at || 0), o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02); };
  function noise(d, v, f, q, up) { if (!crowd) { crowd = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const a = crowd.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = AC.currentTime, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = crowd; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(v, t + (up || 0.01)); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b).connect(g).connect(AC.destination); s.start(t); s.stop(t + d + 0.05); }
  function sound(e) {
    if (!AC || AC.state !== 'running' || mute()) return; const [k, , , a] = e;
    if (k === 'kick') { tone(170 + a * 60, 55, 0.13, 0.25 + a * 0.35); noise(0.05, 0.12 + a * 0.2, 1800, 0.7); } else if (k === 'goal') { noise(3.2, 0.5, 900, 0.5, 0.25); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 0.13, 'triangle', i * 0.13)); } else if (k === 'save') { if (a) { noise(0.12, 0.3, 600, 0.8); noise(1.1, 0.16, 800, 0.5, 0.1); } } else if (k === 'post') { tone(980, 900, 0.5, 0.25, 'triangle'); noise(1, 0.16, 700, 0.5, 0.1); } else if (k === 'tackle' || k === 'block') { noise(0.16, 0.3, 420, 0.7); } else if (k === 'steal') tone(420, 700, 0.09, 0.12, 'triangle'); else if (k === 'wall' || k === 'bounce') { if (a > 0.25) tone(120, 60, 0.08, 0.12 * a); } else if (k === 'whistle') for (let i = 0; i < a; i++) { tone(2300, 2250, i === a - 1 ? 0.45 : 0.16, 0.09, 'square', i * 0.24); }
  }

  /* ---------- 나라 팀 옷 (settings.js teams): 색이 비슷하면 상대 편이 둘째 옷, 골키퍼는 둘 다와 다른 색 ---------- */
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), far = (a, b) => { const p = rgb(a), q = rgb(b), r = (p[0] + q[0]) / 2; return Math.sqrt((2 + r / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - r) / 256) * (p[2] - q[2]) ** 2); }, inkOn = c => { const p = rgb(c); return p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11 > 140 ? '#1D2340' : '#FFFFFF'; };
  function kits(sub) {
    const T = (window.GoSettings.get('soccer') || {}).teams, q = String(sub || '').split('-').map(k => T.find(t => t[0] === k)), a = q[0] || T[0], b = q[1] || T.find(t => t !== a && t !== T[1]), mk = (t, w) => ({ id: t[0], name: t[1], c: w[0], m: w[1], s: w[2], line: !!t[4], ink: inkOn(w[0]) }), A = mk(a, a[2]), B = mk(b, far(a[2][0], b[2][0]) < 260 && far(a[2][0], b[3][0]) > far(a[2][0], b[2][0]) ? b[3] : b[2]);
    const G = ['#FF8A2B', '#9A5BFF', '#2FD58A', '#FF6FB5', '#FFE14A', '#25C7E0', '#B8FF4A', '#FFFFFF'], pick = L => G.map(c => [c, Math.min(...L.map(x => far(c, x)))]).sort((x, y) => y[1] - x[1])[0][0]; if (a === b) { A.name += ' 1편'; B.name += ' 2편'; } A.g = pick([A.c, B.c]); B.g = pick([A.c, B.c, A.g]); return [A, B];
  }
  let KT = null;

  window.GoGames.soccer = {
    id: 'soccer', size: [W, H],
    thumb(ctx, w, h) { ctx.save(); ctx.scale(w / W, h / H); field2(ctx, null); S.drawFighter(ctx, S.myAvatar(), 'kick', 400, 420, 6, 1); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(540, 390, 22, 0, 7); ctx.fill(); ctx.restore(); },
    create(canvas, hooks) {
      css(); const phone = S.touchDevice(), cab = canvas.closest('.cabinet') || canvas.parentElement;
      const dpr = Math.min(phone ? 2 : 3, Math.max(1, window.devicePixelRatio || 1) * Math.max(1, (canvas.clientWidth || W) / W)); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const clock = window.GoPixel.clock(), U = S.ui, cfg = () => window.GoSettings.get('soccer') || {};
      let mode = 'ai', level = 'normal', phase = 'idle', M = null, av = [], raf = 0, last = 0, net = null, my = null, flash = null, wait3 = false, cap = null, dead = false;
      const online = () => mode === 'online', isHost = () => !online() || (net && net.host);
      const view = S.view3d({ canvas, ctx, w: W, h: H, src: DIR + 'soccer3d.js', v: V, keep: true, name: 'GoSoccer3D', busy: () => phase === 'play' && M && M.phase === 'play' });

      // 컴퓨터 선수는 9가지 모습을 나눠 씀(빨리 준비되게) · 모두 유니폼 · 시작 화면에 있는 동안 미리 받아 둠
      const kit = v => Object.assign({}, v, { top: 'tl_soccer', bottom: 'bl_shorts' }), bot = i => { const v = S.cpuAvatar('soccer-' + i % 9); return kit({ g: v.g, hair: v.hair, skin: v.skin, hat: null, face: null, back: null }); };
      const warmT = setInterval(() => { if (dead) return clearInterval(warmT); const m = view.mod(); if (!m || !m.ready() || phase !== 'idle') return; let q = ''; try { q = localStorage.getItem('gogo_teams_soccer') || ''; } catch (e) { /* noop */ } if (q === warmK) return; warmK = q; m.prime(R, kits(q), [kit(S.myAvatar()), ...Array.from({ length: 9 }, (_, i) => bot(i))], phone); }, 300); let warmK = null;   // 팀을 바꾸면 그 팀 옷으로 다시

      /* ---------- 조작: 조이스틱 + 버튼 5개 (글쇠는 피파처럼: 방향키 + W 달리기 · S 패스 · D 슛 · A 롱패스 — 1/2 선생님) ---------- */
      const held = {}, stick = { x: 0, z: 0, id: null };
      // 공격 S 패스 · D 슛 · A 롱패스 · Z 짧은 슛 / 수비 S 선수 교체 · D 공 뺏기 · A 슬라이딩 태클 · Q 같이 압박 / W·E 달리기. 예전 J K L I 도 그대로 됨
      const KEY = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyW: 'dash', KeyE: 'dash', Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyS: 'S', KeyD: 'D', KeyA: 'A', KeyZ: 'short', KeyQ: 'Q', KeyJ: 'shot', KeyK: 'pass', KeyL: 'short', KeyI: 'swap' }, kd = {}, did = {};
      const situ = () => (isHost() ? M.situ(my) : my.si) || '';
      function keyAct(k) { const at = attacking(); return k === 'S' ? (at ? 'pass' : 'swap') : k === 'D' ? (at || situ() ? 'shot' : 'short') : k === 'A' ? (at ? 'pass' : 'shot') : k === 'Q' ? (at ? '' : 'pass') : k; }
      const LOFT = (R.HOLD + 0.05) * 1000; let flat = false;   // A = 처음부터 롱패스(누를수록 멀리) · S = 오래 눌러도 바닥 패스
      const typing = e => /^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
      const onKd = e => { const k = KEY[e.code]; if (!k || typing(e) || e.ctrlKey || e.metaKey || e.altKey || phase !== 'play') return; e.preventDefault(); if (kd[k]) return; kd[k] = true; if ('lrud'.includes(k)) return; const a = M && my ? keyAct(k) : ''; if (!a || held[a] != null) return; did[k] = a; down(a); if (held[a] == null || a !== 'pass') return; flat = k === 'S' || k === 'Q'; if (k === 'A') held.pass -= LOFT; };
      const onKu = e => { const k = KEY[e.code]; if (!k || !kd[k]) return; kd[k] = false; keyUp(k); };
      const keyUp = k => { const a = did[k]; if (!a) return; delete did[k]; up(a); };
      const letGo = () => { Object.keys(kd).forEach(k => { kd[k] = false; delete did[k]; }); Object.keys(held).forEach(up); stick.x = stick.z = 0; stick.id = null; if (pad) { pad.querySelectorAll('.down').forEach(b => b.classList.remove('down')); knob(0, 0); } };
      document.addEventListener('keydown', onKd); document.addEventListener('keyup', onKu); window.addEventListener('blur', letGo);
      function down(b) { if (phase !== 'play' || !M || !my || held[b] != null) return; audio(); held[b] = performance.now(); if (b === 'pass') flat = false; syncStick(); if (b === 'dash') return; if (isHost()) M.press(my, b); else send({ k: 'dn', b: CODE[b], x: my.ix, z: my.iz, d: my.dash ? 1 : 0 }); }
      function up(b) { const t = held[b]; if (t == null) return; delete held[b]; if (!M || !my || phase !== 'play') return; let s = Math.min(2, (performance.now() - t) / 1000); if (b === 'pass' && flat) { s = Math.min(s, R.HOLD * 0.9); flat = false; } syncStick(); if (b === 'dash') return; if (isHost()) M.release(my, b, s); else send({ k: 'up', b: CODE[b], t: Math.round(s * 100) / 100, x: my.ix, z: my.iz, d: my.dash ? 1 : 0 }); }
      function syncStick() { if (!my) return; my.dash = held.dash != null; let x = (kd.r ? 1 : 0) - (kd.l ? 1 : 0), z = (kd.d ? 1 : 0) - (kd.u ? 1 : 0); const n = Math.hypot(x, z); if (n) { x /= n; z /= n; } else { x = stick.x; z = stick.z; } my.ix = Math.round(x * 50) / 50; my.iz = Math.round(z * 50) / 50; }

      let pad = null, base = null, kn = null; const kr = 44;
      const knob = (x, z) => { if (kn) kn.style.transform = `translate(${x * kr}px, ${z * kr}px)`; };
      if (phone) {
        pad = document.createElement('div'); pad.className = 'sc-pad'; pad.innerHTML = '<div class="sc-zone"><div class="sc-base"><div class="sc-knob"></div></div></div>' + BTN.map(b => `<button type="button" class="sc-b sc-${b[0]}" data-b="${b[0]}"><i></i><span>${b[1]}</span></button>`).join('') + '<button type="button" class="sc-b sc-dash" data-b="dash"><i></i><span>달리기</span></button>';
        cab.appendChild(pad); base = pad.querySelector('.sc-base'); kn = pad.querySelector('.sc-knob'); const zone = pad.querySelector('.sc-zone'); let c = [0, 0], p0 = [0, 0], t0 = 0;
        const mv = e => { let x = (e.clientX - c[0]) / kr, z = (e.clientY - c[1]) / kr; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } stick.x = n < 0.16 ? 0 : x; stick.z = n < 0.16 ? 0 : z; knob(x, z); };
        zone.addEventListener('pointerdown', e => { if (stick.id != null) return; e.preventDefault(); audio(); stick.id = e.pointerId; p0 = [e.clientX, e.clientY]; t0 = performance.now(); try { zone.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } const r = zone.getBoundingClientRect(); c = [clamp(e.clientX, r.left + 62, Math.max(r.left + 62, r.right - 20)), clamp(e.clientY, r.top + 40, r.bottom - 50)]; base.style.left = c[0] - r.left + 'px'; base.style.top = c[1] - r.top + 'px'; mv(e); });   // 누른 자리가 조이스틱 가운데가 됨
        zone.addEventListener('pointermove', e => { if (e.pointerId === stick.id) mv(e); });
        const end = e => { if (e.pointerId !== stick.id) return; stick.id = null; if (e.type === 'pointerup' && performance.now() - t0 < 220 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) < 12) pickAt(e.clientX, e.clientY); stick.x = stick.z = 0; knob(0, 0); base.style.left = base.style.top = ''; }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => zone.addEventListener(n, end));
        pad.querySelectorAll('.sc-b').forEach(b => { const k = b.dataset.b; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } b.classList.add('down'); down(k); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, () => { b.classList.remove('down'); up(k); })); });
        pad.addEventListener('contextmenu', e => e.preventDefault());
      }
      let padKey = '';
      function syncPad() {   // 공을 가졌는지에 따라 버튼 이름이 바뀜 + 누른 만큼 차오름
        if (!pad) return; const on = phase === 'play'; if (pad.classList.contains('on') !== on) pad.classList.toggle('on', on); if (!on || !M) return; const at = attacking(), key = at ? 'a' : 'd';
        const sn = shotName(at), se = pad.querySelector('.sc-shot'); if (se.dataset.n !== sn && !se.classList.contains('long')) { se.dataset.n = sn; se.classList.toggle('sl', sn.length > 4); se.lastChild.textContent = sn; }
        if (key !== padKey) { padKey = key; pad.classList.toggle('def', !at); BTN.forEach(b => { if (b[0] !== 'shot') pad.querySelector('.sc-' + b[0] + ' span').textContent = at ? b[1] : b[2]; }); }
        { const p = M.p[my.ctrl], e = pad.querySelector('.sc-dash'), h = Math.round((p ? p.en : 1) * 100) + '%'; if (e.firstChild.style.height !== h) e.firstChild.style.height = h; e.classList.toggle('tired', !!(p && p.tired)); }   // 달리기 버튼도 남은 체력만큼 차 있음
        BTN.forEach(b => { if (b[0] === 'swap') return; const e = pad.querySelector('.sc-' + b[0]), i = e.firstChild, t = held[b[0]], s = t != null && at ? (performance.now() - t) / 1000 : 0, h = s ? Math.round(Math.min(1, s / FULL) * 100) + '%' : '0', lg = s > R.HOLD; if (i.style.height !== h) i.style.height = h; if (e.classList.contains('long') !== lg) { e.classList.toggle('long', lg); e.lastChild.textContent = lg ? LONG[b[0]] : b[0] === 'shot' ? sn : at ? b[1] : b[2]; } });
      }
      let situK = '', situT = 0;
      function shotName(at) {   // 슛 버튼 이름: 지금 누르면 나갈 동작 (글자가 깜빡이지 않게 0.25초는 그대로 둠)
        const k = situ(), t = performance.now(); if (k !== situK && (k === 'head' || k === 'slide' || t - situT > 250)) { situK = k; situT = t; } return situK === 'head' ? '헤딩' : situK === 'slide' ? '슬라이딩 슛' : at || situK === 'shot' ? '슛' : '태클';
      }
      const attacking = () => (isHost() ? M.attacking(my) : !!M.at[my.side]);
      function bigScreen() {   // 휴대폰: 시작하면 전체 화면 + 가로
        if (!phone || !window.GoFullscreen) return; const fs = document.fullscreenElement || document.webkitFullscreenElement; if (fs !== cab && !cab.classList.contains('fs-max')) window.GoFullscreen.toggle(cab);
        setTimeout(() => { try { const o = window.screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* noop */ } }, 350);
      }

      /* ---------- 경기 ---------- */
      const who = i => { const h = M.humans.find(q => q.ctrl === i), p = M.p[i]; return h ? h.nm : p ? (p.side === my.side ? '우리 편 ' : '상대 편 ') + p.no + '번' : ''; };
      const TALK = { throw: '스로인', corner: '코너킥', gk: '골킥', offside: '오프사이드!', foul: '파울! 프리킥', pen: '페널티킥!', half: '전반 끝', so: '승부차기!', nogoal: '골이 안 됐어요!' };
      const say = (text, color, sec) => { flash = { text, color, until: performance.now() + (sec || 1.2) * 1000, t0: performance.now() }; };
      function events(list) {
        list.forEach(e => { sound(e); if (view.use) view.mod().fx(e); const [k, , , a] = e;
          if (TALK[k]) say(TALK[k], k === 'offside' || k === 'foul' || k === 'pen' ? '#FF9A92' : '#FFFFFF', k === 'half' || k === 'so' ? 2.4 : 1.5); else if (k === 'yellow' || k === 'red') card = { red: k === 'red', name: who(a), until: performance.now() + 2200 }; else if (k === 'goal') { const w = M.scorer; say(M.own2 && !M.so ? '자책골!' : (w >= 0 ? who(w) + ' ' : '') + '골인!', '#FFD23F', 2.6); status(); } else if (k === 'save' && a) say('골키퍼가 막았어요!', '#9FE8FF'); else if (k === 'headshot') say('헤딩 슛!', '#FFE45C', 1); else if (k === 'slideshot') say('슬라이딩 슛!', '#FFE45C', 1); else if (k === 'post') say('골대를 맞았어요!', '#FFFFFF'); });
      }
      const status = () => hooks.onTurn({ text: `${KT[0].name} ${M.score[0]} : ${M.score[1]} ${KT[1].name}`, side: my ? my.side : 0 });
      function finish(win, why) {
        if (phase === 'over') return; phase = 'over'; clock.stop(); letGo(); syncPad(); if (net && net.host) send({ k: 'end', w: win, sc: M.score, why: why || '' });
        const sc = M.score.slice(), mine = my ? my.side : 0, s = `${KT[mine].name} ${sc[mine]} : ${sc[1 - mine]} ${KT[1 - mine].name}`, msg = win == null ? why || '경기가 끝났어요' : (win < 0 ? '비겼어요 ' : win === mine ? '승리! ' : '아쉬워요 ') + s + (M.so ? ` (승부차기 ${M.so.sc[mine]} : ${M.so.sc[1 - mine]})` : '') + (why ? ' · ' + why : '');
        hooks.onTurn({ text: msg, side: -1 }); const res = () => { ended = true; if (!dead) hooks.onOver({ winner: win == null || win < 0 ? -1 : online() ? win : win === mine ? 0 : 1, win: win == null || win < 0 ? null : win === mine, title: win === -1 ? '무승부!' : undefined, message: msg, moves: 0, duration_sec: clock.sec(), extra: { score: sc, players: R.isSmall ? 6 : 22 } }); };
        if (why || win == null) res(); else overT = setTimeout(res, 2200);
      }
      let overT = 0, ended = false, card = null, wasPh = '', cutT = 0;

      /* ---------- 온라인 ---------- */
      const SNAP = 80; const send = m => { if (online() && hooks.onMove) { m.n = net.me; hooks.onMove(m); } }, r2 = v => Math.round(v * 100);
      function snap() {
        send({ k: 'st', q: Math.round(performance.now() - net.t0), ph: M.phase, c: Math.round(M.count * 10) / 10, sc: M.score, t: Math.round(M.time * 10) / 10, hf: M.half, fl: M.flip, s: M.sp ? [SPS.indexOf(M.sp.type), M.sp.on ? 1 : 0, M.sp.side] : 0, so: M.so, w: M.win, f: M.scorer, o: M.own2 ? 1 : 0, ow: M.own, to: M.to, b: [r2(M.ball.x), r2(M.ball.y), r2(M.ball.z), r2(M.ball.vx), r2(M.ball.vy), r2(M.ball.vz)], p: M.p.map(p => [r2(p.x), r2(p.z), r2(p.dir), ACTS.indexOf(p.act), r2(p.at), r2(p.vx), r2(p.vz), p.sz < 0 ? -1 : 1]), h: M.humans.map(h => [h.n, h.ctrl, M.situ(h), Math.round(M.p[h.ctrl].en * 100), M.p[h.ctrl].tired ? 1 : 0]), at: [0, 1].map(s => (M.own >= 0 ? M.p[M.own].side === s : M.last >= 0 && M.p[M.last].side === s && M.to >= 0) ? 1 : 0), ev: net.ev.splice(0) });
      }
      function gotSnap(m) {
        const now = performance.now(); if (!net.sm.push(m, Number.isFinite(m.q) ? m.q : now - net.t0, now)) { if (Array.isArray(m.ev)) events(m.ev); return; }   // 뒤늦게 온 옛 상태는 효과만
        M.phase = m.ph; M.count = m.c; M.score = m.sc; M.time = m.t; M.half = m.hf; M.flip = m.fl; M.sp = Array.isArray(m.s) ? { type: SPS[m.s[0]] || '', on: !!m.s[1], side: m.s[2] } : null; M.so = m.so || null; M.win = m.w; M.scorer = m.f; M.own2 = !!m.o; M.own = m.ow; M.at = m.at; m.p.forEach((a, i) => { const p = M.p[i]; if (!p) return; p.act = ACTS[a[3]] || ''; p.at = a[4] / 100; p.vx = a[5] / 100; p.vz = a[6] / 100; p.sz = a[7]; p.off = a[1] < -6000; }); M.ball.vx = m.b[3] / 100; M.ball.vy = m.b[4] / 100; M.ball.vz = m.b[5] / 100;
        M.to = m.to; m.h.forEach(q => { const h = M.humans.find(u => u.n === q[0]); if (h) { h.ctrl = q[1]; h.si = q[2]; const p = M.p[q[1]]; if (p && q.length > 3) { p.en = clamp(+q[3] || 0, 0, 100) / 100; p.tired = !!q[4]; } } }); if (Array.isArray(m.ev)) events(m.ev);
      }
      function guest(dt) {   // 손님: 받은 자리 사이를 이어 그림 + 내 조이스틱 보내기
const w = net.sm.at(performance.now()); if (w) { const { a, b, k, ex } = w, far = Math.hypot(a.b[0] - b.b[0], a.b[2] - b.b[2]) > 600, go = M.phase === 'play' ? ex : 0, f = (x, y, v) => ((far ? y : x + (y - x) * k) + (v || 0) * go) / 100; M.ball.x = f(a.b[0], b.b[0], b.b[3]); M.ball.y = Math.max(0.1, f(a.b[1], b.b[1])); M.ball.z = f(a.b[2], b.b[2], b.b[5]); M.p.forEach((p, i) => { const q = a.p[i], r = b.p[i]; if (Math.hypot(q[0] - r[0], q[1] - r[1]) > 600) { p.x = r[0] / 100; p.z = r[1] / 100; } else { p.x = f(q[0], r[0], r[5]); p.z = f(q[1], r[1], r[6]); } p.dir = r[2] / 100; p.at += dt; }); }
        syncStick(); const key = my.ix + ',' + my.iz + (my.dash ? 'd' : ''), t = performance.now(); if ((key !== net.key && t - net.sent > 50) || t - net.sent > 900) { net.key = key; net.sent = t; send({ k: 'in', x: my.ix, z: my.iz, d: my.dash ? 1 : 0 }); }
      }

      /* ---------- 그리기 ---------- */
      function render(dt) {
        const small = clamp(W / (canvas.clientWidth || W) / 1.25, 1, 1.9), near = (canvas.clientWidth || W) < 520 ? 1.35 : phone ? 1.12 : 1;   // 작은 화면일수록 글자를 키우고 가까이 봄
        ctx.save(); ctx.clearRect(0, 0, W, H); let d3 = false;
        if (M) { const c = held.shot != null && M.own === my.ctrl ? { i: my.ctrl, k: Math.min(1, (performance.now() - held.shot) / 1000 / FULL) } : null; d3 = view.draw({ rule: R, kit: KT, p: M.p, av, ball: M.ball, own: M.own, phase: M.phase, win: M.win, focus: M.scorer >= 0 && !M.so ? M.scorer : null, me: my.ctrl, side: my.side, to: M.to, sp: M.sp && M.sp.on ? M.sp.type : '', ix: my.ix, iz: my.iz, charge: c, phone, close: near, paused: phase === 'paused' }, dt, m => hud(small, i => m.top(i))); }
        if (!d3 && M && view.coming() && (wait3 || M.phase !== 'play' || view.lost())) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2F6BE0'); g.addColorStop(0.55, '#7CC4FF'); g.addColorStop(0.56, '#4DB955'); g.addColorStop(1, '#2E8B45'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }   // 입체 경기장이 곧 나옴: 평면 경기장 대신 하늘·잔디만
        else if (!d3) { field2(ctx, M, my); if (M) hud(small, i => { const q = at2(M.p[i].x, M.p[i].z); return { x: q[0], y: q[1] - 26 }; }); }
        ctx.restore(); view.tip(dt, wait3 ? '경기장을 준비하고 있어요…' : '');
      }
      function hud(k, top) {
        if (phase === 'idle') return; const now = performance.now();
        if (wasPh === 'dead' && M.phase !== 'dead') cutT = now; wasPh = M.phase; if (now - cutT < 260) { ctx.fillStyle = `rgba(10,16,50,${0.75 * (1 - (now - cutT) / 260)})`; ctx.fillRect(0, 0, W, H); }   // 자리가 바뀌는 순간을 살짝 가림
        M.humans.concat(M.to >= 0 && M.p[M.to] && M.p[M.to].side === my.side && !M.humans.some(h => h.ctrl === M.to) ? [{ ctrl: M.to, nm: '받기' }] : []).forEach(h => { const i = h.ctrl, p = M.p[i], q = p && top(i), mine = i === my.ctrl, z = (mine ? 15 : 12.5) * k, w = (h.nm === '받기' ? '' : h.nm + ' ') + (p ? p.no : ''); if (!q || q.back || p.off) return;
          if (q.x < 0 || q.x > W) { if (p.side !== my.side) return; const s = q.x < 0 ? 1 : -1, x = q.x < 0 ? 16 : W - 16, y = clamp(q.y, 110, H - 120); ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = '#1D2340'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - s * 11, y); ctx.lineTo(x + s * 9, y - 13); ctx.lineTo(x + s * 9, y + 13); ctx.closePath(); ctx.fill(); ctx.stroke(); U.text(ctx, w, x + s * 16, y, z, '#FFF0B8', { align: q.x < 0 ? 'left' : 'right' }); return; }   // 화면 밖
          U.tag(ctx, w, q.x, Math.max(20, q.y - (mine ? 24 : 8)), z, { fill: mine ? '#FFD23F' : KT[p.side].c, color: mine ? '#1D2340' : KT[p.side].ink, border: '#1D2340' }); });
        // 체력바: 내 선수 이름표 위 (초록 → 노랑 → 빨강, 지치면 깜빡임)
        { const p = M.p[my.ctrl], q = p && !p.off && !M.so && top(my.ctrl); if (q && !q.back && q.x >= 0 && q.x <= W) { const w = 58 * k, bh = 7 * k, x = clamp(q.x - w / 2, 6, W - w - 6), y = Math.max(20, q.y - 24) - 21 * k; U.box(ctx, x - 2, y - 2, w + 4, bh + 4, 4 * k, '#141A4A', p.tired && now % 400 < 200 ? '#FF5A5F' : '#FFFFFF', 1.5); ctx.fillStyle = p.tired || p.en < 0.25 ? '#FF5A5F' : p.en < 0.55 ? '#FFD23F' : '#6FE08A'; ctx.fillRect(x, y, w * p.en, bh); } }
        // 게이지: 짧게 = 빠른 슛(초록) → 길게 = 강슛(빨강)
        const hb = Object.keys(held).find(b => b !== 'swap' && b !== 'dash'); if (hb && M.phase === 'play' && attacking() && !(M.so && M.so.side !== my.side)) { const q = top(my.ctrl), sec = Math.min((now - held[hb]) / 1000, hb === 'pass' && flat ? R.HOLD * 0.9 : 9), t = Math.min(1, sec / FULL), lg = sec > R.HOLD, hold = R.HOLD / FULL, w = 128 * k, bh = 13 * k, x = clamp(q.x - w / 2, 8, W - w - 8), y = clamp(q.y - 88 * k, 70, H - 60), C = { shot: ['#6FE08A', '#FF5A5F', '빠른 슛'], pass: ['#6FE08A', '#4FA8FF', '패스'], short: ['#FFD23F', '#B98BFF', '짧은 슛'] }[hb]; U.box(ctx, x - 3, y - 3, w + 6, bh + 6, 6, '#141A4A', '#FFFFFF', 2); ctx.fillStyle = C[0]; ctx.fillRect(x, y, w * Math.min(t, hold), bh); if (lg) { const g = ctx.createLinearGradient(x + w * hold, 0, x + w, 0); g.addColorStop(0, hb === 'shot' ? '#FFD23F' : C[1]); g.addColorStop(1, C[1]); ctx.fillStyle = g; ctx.fillRect(x + w * hold, y, w * (t - hold), bh); } ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * hold - 1, y - 2, 2.5, bh + 4); U.text(ctx, lg ? LONG[hb] + (hb === 'shot' && t > 0.93 ? '!!' : '') : C[2], x + w / 2, y + bh + 14 * k, 15 * k, lg ? '#FFE45C' : '#FFFFFF'); }
        // 점수판
        const cx = W / 2, m = Math.min(k, 1.5), nm = s => KT[s].name;
        ctx.save(); ctx.translate(cx, 8); ctx.scale(m, m); U.box(ctx, -190, 0, 380, 44, 14, 'rgba(18,26,74,.88)', '#FFFFFF', 2); [0, 1].forEach(s => { const x = s ? 32 : -78; U.box(ctx, x, 4, 46, 36, 9, KT[s].c, KT[s].m === KT[s].c ? '#FFFFFF' : KT[s].m, 2.5); U.text(ctx, String(M.score[s]), x + 23, 23, 27, KT[s].ink, { line: 0, w: 900 }); }); U.text(ctx, M.so ? '승부차기' : M.half > 1 ? '후반' : '전반', 0, 13, 11.5, '#FFE45C', { line: 0 }); U.text(ctx, M.so ? M.so.sc[0] + ' : ' + M.so.sc[1] : clockText(M.time), 0, 30, 17, M.time < 15 && !M.so ? '#FF9A92' : '#FFFFFF', { line: 0 }); if (M.so) [0, 1].forEach(s => { for (let i = 0; i < Math.max(5, M.so.log[s].length); i++) { const v = M.so.log[s][i]; ctx.fillStyle = v == null ? 'rgba(18,26,74,.8)' : v ? '#5FE08A' : '#FF5A5F'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc((s ? 1 : -1) * (42 + i * 17), 56, 6, 0, 7); ctx.fill(); ctx.stroke(); } }); U.text(ctx, nm(0), -134, 23, (nm(0).length > 7 ? 14.5 : 17), '#FFFFFF', { line: 0, max: 100, w: 800 }); U.text(ctx, nm(1), 134, 23, (nm(1).length > 7 ? 14.5 : 17), '#FFFFFF', { line: 0, max: 100, w: 800 }); ctx.restore();
        // 작은 지도
        if (view.use) { const rw = 164 * m, rh = rw * R.HZ / R.HX, rx = cx - rw / 2, ry = H - rh - 8, X = x => rx + (x + R.HX) / (R.HX * 2) * rw, Z = z => ry + (z + R.HZ) / (R.HZ * 2) * rh; U.box(ctx, rx, ry, rw, rh, 7, 'rgba(16,70,40,.62)', 'rgba(255,255,255,.75)', 1.5); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, ry); ctx.lineTo(cx, ry + rh); ctx.stroke(); M.p.forEach((p, i) => { if (p.off) return; ctx.fillStyle = KT[p.side].c; ctx.strokeStyle = KT[p.side].ink === '#1D2340' ? '#1D2340' : '#FFFFFF'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), (i === my.ctrl ? 5 : 2.9) * m, 0, 7); ctx.fill(); ctx.stroke(); if (i === my.ctrl) { ctx.strokeStyle = '#FFE45C'; ctx.lineWidth = 2.5; ctx.stroke(); } }); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(X(clamp(M.ball.x, -R.HX, R.HX)), Z(M.ball.z), 2.6 * m, 0, 7); ctx.fill(); }
        if (!phone && phase === 'play') {   // 컴퓨터: 지금 쓸 수 있는 글쇠
          const a = attacking(), sn = shotName(a), C = { s: '#FF6A5A', p: '#6FE08A', y: '#FFD23F', b: '#7CC4FF', o: '#FFB066' };
          const L = a ? [['S 패스', C.p], ['D ' + sn, C.s], ['A 롱패스', C.b], ['Z 짧은 슛', C.y]] : [['S 선수 교체', C.b], ['D ' + (sn === '태클' ? '공 뺏기' : sn), C.y], ['A 슬라이딩 태클', C.s], ['Q 같이 압박', C.p]];
          L.forEach((t, i) => U.tag(ctx, t[0], i ? W - 270 + (i - 1) * 105 : W - 165, i ? H - 24 : H - 54, 13, { fill: t[1], color: '#1D2340' })); U.tag(ctx, 'W 달리기', W - 60, H - 54, 13, { fill: C.o, color: '#1D2340' });
        }
        if (M.phase === 'count' && M.count > 0 && M.time > M.halfSec - 0.01) { const f = (my.side ? -1 : 1) * M.flip; U.text(ctx, (M.half > 1 ? '후반' : '전반') + ' ' + Math.ceil(M.count), cx, H / 2 - 30, 74, '#FFD23F', { w: 900 }); U.text(ctx, f > 0 ? '오른쪽 골대로 공격해요 ▶' : '◀ 왼쪽 골대로 공격해요', cx, H / 2 + 46, 22 * m, '#FFFFFF'); }
        if (M.sp && M.sp.on && M.phase === 'play') { const mineK = M.own === my.ctrl && M.sp.side === my.side, pen = M.sp.type === 'pen'; if (mineK || (M.own >= 0 && M.p[M.own].gk && M.sp.side === my.side && M.sp.type === 'gk')) U.tag(ctx, pen ? '방향을 정하고 슛!' : M.sp.type === 'throw' || M.sp.type === 'gk' ? '방향을 정하고 패스!' : '방향을 정하고 패스나 슛!', cx, 84 * Math.min(m, 1.25), 17 * m, { fill: 'rgba(18,26,74,.86)', color: '#FFE45C' }); else if (pen && M.sp.side !== my.side) U.tag(ctx, '골키퍼가 몸을 날릴 쪽으로 조이스틱을 위나 아래로!', cx, 84 * Math.min(m, 1.25), 16 * m, { fill: 'rgba(18,26,74,.86)', color: '#9FE8FF' }); }
        if (card && card.until > now) { const x = cx - 74 * m, y = 150 * Math.min(m, 1.2); U.box(ctx, x, y, 30 * m, 42 * m, 5, card.red ? '#FF3B47' : '#FFD23F', '#FFFFFF', 3); U.text(ctx, card.name + (card.red ? ' 퇴장' : ' 경고'), x + 42 * m, y + 21 * m, 20 * m, '#FFFFFF', { align: 'left' }); }
        if (flash && flash.until > now) { const q = Math.max(0, 1 - (now - flash.t0) / 140); U.tag(ctx, flash.text, cx, 118 * Math.min(m, 1.2), (M.phase === 'goal' ? 38 : 21) * (1 + q * 0.4) * Math.min(m, 1.3), { fill: 'rgba(18,26,74,.86)', border: flash.color, lw: 3, color: flash.color, w: 900 }); }
        if (M.phase === 'over' && !ended) U.text(ctx, '경기 끝!', cx, H / 2 - 20, 62, '#FFD23F', { w: 900 });
        if (phase === 'paused') { ctx.fillStyle = 'rgba(14,20,64,.55)'; ctx.fillRect(0, 0, W, H); U.text(ctx, '일시정지', cx, H / 2 - 20, 48, '#FFFFFF'); U.text(ctx, '화면을 누르면 계속해요', cx, H / 2 + 36, 24, '#FFE45C'); }
      }

      /* ---------- 돌리기 ---------- */
      function advance(dt) { const n = Math.max(1, Math.ceil(dt * 60 - 0.01)); for (let i = 0; i < n; i++) M.step(dt / n); const e = M.takeEv(); if (e.length) { if (net) net.ev.push(...e); events(e); } if (M.phase === 'over') { if (net) snap(); finish(M.win); } }
      function loop(ts) {
        raf = requestAnimationFrame(loop); const gap = ts - (last || ts), dt = Math.min(0.05, gap / 1000); last = ts; wait3 = false; if (phase === 'idle' && !M) return;
        if (phase === 'play') { if (!isHost()) guest(dt); else if (!online() && (M.t === 0 ? view.hold(dt) : view.lost())) wait3 = true; else { syncStick(); advance(dt); if (net && phase === 'play' && ts - net.last >= SNAP) { net.last = ts; snap(); } } } else if (phase === 'over' && isHost() && M.phase === 'over') M.step(dt);
        syncPad(); render(dt); view.fps(gap);
      }
      const vis = () => { if (document.hidden) { letGo(); if (phase === 'play' && !online()) phase = 'paused'; } }; document.addEventListener('visibilitychange', vis);
      const tap = e => { if (phase === 'paused') { phase = 'play'; return; } if (e) pickAt(e.clientX, e.clientY); };
      function pickAt(cx, cy) {   // 화면에서 우리 편 선수를 직접 눌러 바꿈
        if (phase !== 'play' || !M || M.phase !== 'play') return; const r = canvas.getBoundingClientRect(), x = (cx - r.left) / r.width * W, y = (cy - r.top) / r.height * H; let b = -1, bd = 52; M.p.forEach((p, i) => { if (p.side !== my.side || p.gk || p.off) return; const a = view.use ? view.mod().map(p.x, 1, p.z) : { x: at2(p.x, p.z)[0], y: at2(p.x, p.z)[1] }, d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; b = i; } }); if (b < 0) return; if (isHost()) M.pick(my, b); else send({ k: 'pk', i: b });
      } canvas.addEventListener('pointerdown', tap);
      if (window.__GOGO_QA) window.__GOGO_QA.soccer = { get: () => ({ M, phase, my, use: view.use, held, stick }), tick: t => { cancelAnimationFrame(raf); loop(t); }, stop: () => cancelAnimationFrame(raf) };   // 시험용
      raf = requestAnimationFrame(loop);

      return {
        get state() { return phase === 'over' ? 'over' : phase === 'idle' ? 'ready' : 'playing'; },
        start(o) {
          o = o || {}; mode = o.mode === 'online' ? 'online' : 'ai'; 
          KT = kits(o.sub); level = o.level || 'normal'; clearTimeout(overT); letGo(); audio(); ended = false; net = null; const s = cfg(), order = S.slotOrder(4);
          av = Array.from({ length: 22 }, (_, i) => bot(i < 11 ? i : i + 2)); let hs;
          if (online()) {
            const ro = o.roster || []; net = { host: !!o.host, me: o.me, sm: S.flow(SNAP), t0: performance.now(), last: 0, sent: 0, key: '', ev: [] };
            hs = ro.slice(0, 4).map((r, i) => { const c = order[i], side = c < 2 ? 0 : 1, mine = i === o.me; av[side * 11 + (c % 2 ? 9 : 10)] = kit(mine ? S.myAvatar() : r.avatar || S.cpuAvatar('net-' + r.id)); return { side, ctrl: -1, ix: 0, iz: 0, id: r.id, n: i, nm: mine ? S.myName() : r.nick, mine }; }); my = hs.find(h => h.mine);
          } else { av[10] = kit(S.myAvatar()); my = { side: 0, ctrl: 10, ix: 0, iz: 0, nm: S.myName(), mine: true }; hs = [my]; }
          M = R.create({ level, humans: hs, half: s.halfSec }); M.at = [1, 0]; flash = card = null; wasPh = ''; last = 0; phase = 'play'; padKey = '';
          clock.reset(); clock.start(); hooks.onState('playing'); hooks.onButtons(online() ? [] : [{ id: 'pause', label: '일시정지 / 계속' }]); status(); bigScreen();
        },
        remote(m) {
          if (!m || typeof m !== 'object' || !net || !M) return; const num = v => (Number.isFinite(+v) ? clamp(+v, -1, 1) : 0);
          try {
            const gone = m.left && M.humans.find(h => h.id === m.left); if (gone && gone.side !== my.side && !M.humans.some(h => h !== gone && h.side === gone.side)) return finish(my.side, '상대가 나갔어요');   // 상대 편에 사람이 없으면 컴퓨터와 이어 하지 않고 바로 끝냄
            if (m.left) { if (m.wasHost && !net.host) return finish(null, '방장이 나가서 경기가 끝났어요'); if (gone) { say(gone.nm + ' 자리는 컴퓨터가 해요', '#FFFFFF', 2); M.humans.splice(M.humans.indexOf(gone), 1); } return; }
            if (net.host) { const h = M.humans.find(q => !q.mine && q.n === m.n); if (!h) return; if (m.k === 'resign') return finish(1 - h.side, h.nm + ' 기권'); if (m.k === 'pk') return M.pick(h, m.i | 0); h.ix = num(m.x); h.iz = num(m.z); h.dash = m.d === 1; const b = BTN[m.b]; if (m.k === 'dn' && b) M.press(h, b[0]); else if (m.k === 'up' && b) M.release(h, b[0], clamp(+m.t || 0, 0, 2)); }
            else if (m.k === 'st' && Array.isArray(m.p) && Array.isArray(m.b) && Array.isArray(m.sc) && Array.isArray(m.h) && m.p.length === 22 && phase === 'play') gotSnap(m); else if (m.k === 'end' && Array.isArray(m.sc)) { M.score = m.sc; finish(m.w, m.why); }
          } catch (e) { console.warn('[net] 신호 처리 실패', e && e.message); }
        },
        press(id) {
          if (id === 'pause') return this.togglePause(); if (id !== 'resign' || phase === 'over' || phase === 'idle') return;
          if (online() && !net.host) { send({ k: 'resign' }); return; } finish(1 - my.side, online() ? my.nm + ' 기권' : '기권');
        },
        togglePause() { if (online()) return; if (phase === 'play') { letGo(); phase = 'paused'; } else if (phase === 'paused') phase = 'play'; },
        action() {},
        destroy() { dead = true; clearInterval(warmT); clearTimeout(overT); cancelAnimationFrame(raf); view.off(); if (pad) pad.remove(); document.removeEventListener('keydown', onKd); document.removeEventListener('keyup', onKu); window.removeEventListener('blur', letGo); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('pointerdown', tap); try { const c = window.screen.orientation; if (phone && c && c.unlock) c.unlock(); } catch (e) { /* noop */ } }
      };
    }
  };

  /* ---------- 3D 를 못 쓰는 기기: 위에서 내려다본 간단한 그림 ---------- */
  const at2 = (x, z) => [W / 2 + x * 424 / R.HX, 284 + z * 231.4 / R.HZ];
  function field2(c, M, my) {
    const { HX, HZ, GZ, PAX, PAZ, CR } = R; c.fillStyle = '#2E8B45'; c.fillRect(0, 0, W, H); const [x0, y0] = at2(-HX, -HZ), [x1, y1] = at2(HX, HZ), n = 16; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#46AE50' : '#4DB955'; c.fillRect(x0 + i * (x1 - x0) / n, y0, (x1 - x0) / n, y1 - y0); } c.strokeStyle = '#FFFFFF'; c.lineWidth = 3; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.beginPath(); c.moveTo(W / 2, y0); c.lineTo(W / 2, y1); c.stroke(); c.beginPath(); c.arc(W / 2, 284, CR * 424 / R.HX, 0, 7); c.stroke();
    [-1, 1].forEach(s => { const a = at2(s * HX, -PAZ), b = at2(s * (HX - PAX), PAZ), g = at2(s * HX, -GZ), e = at2(s * HX, GZ); c.lineWidth = 3; c.strokeStyle = '#FFFFFF'; c.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.lineWidth = 7; c.strokeStyle = '#FFE45C'; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(e[0], e[1]); c.stroke(); });
    if (!M) return; M.p.forEach((p, i) => { if (p.off) return; const [x, y] = at2(p.x, p.z); c.fillStyle = p.gk ? KT[p.side].g : KT[p.side].c; c.strokeStyle = i === my.ctrl ? '#FFFFFF' : '#1D2340'; c.lineWidth = i === my.ctrl ? 4 : 2.5; c.beginPath(); c.arc(x, y, i === my.ctrl ? 13 : 10, 0, 7); c.fill(); c.stroke(); c.fillStyle = p.gk ? '#1D2340' : KT[p.side].ink; c.font = '800 11px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.no, x, y + 0.5); }); const [bx, by] = at2(M.ball.x, M.ball.z); c.fillStyle = 'rgba(0,30,0,.35)'; c.beginPath(); c.arc(bx, by + 4, 6, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(bx, by - M.ball.y * 7, 6, 0, 7); c.fill();
  }
})();
