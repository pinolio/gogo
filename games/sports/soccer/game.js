/*
 * gogo?gogo! — 아바타 축구 (2:2) · 휴대폰에서 조이스틱 + 버튼 3개로 (2026-12-28 선생님: "피파 같은 게임 … 2대2 … 키 3개 … 조이스틱")
 *  - 규칙 = rule.js(GoSoccerRule) · 3D = soccer3d.js(GoSoccer3D) · 여기 = 조작 · 글자 · 소리 · 온라인
 *  - 휴대폰: 시작하면 저절로 전체 화면 + 가로(되는 기기만). 세로로 들어도 그림 아래에 조작판이 나옴
 *  - 온라인: 방장 기기가 규칙을 계산해 초당 12번 보내고(st), 손님은 조이스틱(in)과 버튼(dn·up)만 보냄. 빈자리는 컴퓨터
 *  - 사람이 혼자인 편은 공을 잡은 선수로 저절로 바뀜(피파처럼). 한 편에 사람이 둘이면 각자 자기 선수만
 */
(function () {
  'use strict';
  const S = window.GoSport, R = window.GoSoccerRule, W = 960, H = 540, DIR = 'games/sports/soccer/', V = '?v=508';
  const BTN = [['shot', '슛', '태클'], ['pass', '패스', '선수 바꾸기'], ['short', '짧은 슛', '공 뺏기']], CODE = { shot: 0, pass: 1, short: 2 };
  const ACTS = ['', 'shot', 'flick', 'pass', 'poke', 'throw', 'slide', 'fall', 'stumble', 'dive'], FULL = 0.75;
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
  .sc-pad.def .sc-b { font-size: 15px; } .sc-pad.def .sc-shot { font-size: 21px; }
  @media (orientation: portrait) {
    .cabinet[data-g="soccer"]:fullscreen, .cabinet[data-g="soccer"].fs-max { flex-direction: column; justify-content: center; }
    .cabinet[data-g="soccer"]:-webkit-full-screen { flex-direction: column; }
    .cabinet[data-g="soccer"] .sc-pad.on { position: relative; inset: auto; width: 100%; height: 250px; flex: none; margin-top: 8px; background: linear-gradient(180deg, #24358C, #141C52); border-radius: 14px; }
    .sc-pad .sc-zone { height: 100%; width: 50%; } .sc-pad .sc-base { top: 58%; left: 50%; }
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

  window.GoGames.soccer = {
    id: 'soccer', size: [W, H],
    thumb(ctx, w, h) { ctx.save(); ctx.scale(w / W, h / H); field2(ctx, null); S.drawFighter(ctx, S.myAvatar(), 'kick', 400, 420, 6, 1); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(540, 390, 22, 0, 7); ctx.fill(); ctx.restore(); },
    create(canvas, hooks) {
      css(); const phone = S.touchDevice(), cab = canvas.closest('.cabinet') || canvas.parentElement;
      const dpr = Math.min(phone ? 2 : 3, Math.max(1, window.devicePixelRatio || 1) * Math.max(1, (canvas.clientWidth || W) / W)); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const clock = window.GoPixel.clock(), U = S.ui, cfg = () => window.GoSettings.get('soccer') || {};
      let mode = 'ai', level = 'normal', phase = 'idle', M = null, av = [], names = [], raf = 0, last = 0, net = null, my = null, flash = null, left = null, wait3 = false, cap = null, dead = false;
      const online = () => mode === 'online', isHost = () => !online() || (net && net.host);
      const view = S.view3d({ canvas, ctx, w: W, h: H, src: DIR + 'soccer3d.js', v: V, name: 'GoSoccer3D', busy: () => phase === 'play' && M && M.phase === 'play' });

      /* ---------- 조작: 조이스틱 + 버튼 3개 (글쇠: WASD·방향키 + J K L) ---------- */
      const held = {}, stick = { x: 0, z: 0, id: null };
      const KEY = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyJ: 'shot', KeyK: 'pass', KeyL: 'short' }, kd = {};
      const typing = e => /^(input|textarea|select)$/i.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
      const onKd = e => { const k = KEY[e.code]; if (!k || typing(e) || e.ctrlKey || e.metaKey || e.altKey || phase !== 'play') return; e.preventDefault(); if (kd[k]) return; kd[k] = true; if (k.length > 1) down(k); };
      const onKu = e => { const k = KEY[e.code]; if (!k || !kd[k]) return; kd[k] = false; if (k.length > 1) up(k); };
      const letGo = () => { Object.keys(kd).forEach(k => { if (kd[k] && k.length > 1) up(k); kd[k] = false; }); Object.keys(held).forEach(up); stick.x = stick.z = 0; stick.id = null; if (pad) { pad.querySelectorAll('.down').forEach(b => b.classList.remove('down')); knob(0, 0); } };
      document.addEventListener('keydown', onKd); document.addEventListener('keyup', onKu); window.addEventListener('blur', letGo);
      function down(b) { if (phase !== 'play' || !M || !my || held[b] != null) return; audio(); held[b] = performance.now(); syncStick(); if (isHost()) M.press(my, b); else send({ k: 'dn', b: CODE[b], x: my.ix, z: my.iz }); }
      function up(b) { const t = held[b]; if (t == null) return; delete held[b]; if (!M || !my || phase !== 'play') return; const s = Math.min(2, (performance.now() - t) / 1000); syncStick(); if (isHost()) M.release(my, b, s); else send({ k: 'up', b: CODE[b], t: Math.round(s * 100) / 100, x: my.ix, z: my.iz }); }
      function syncStick() { if (!my) return; let x = (kd.r ? 1 : 0) - (kd.l ? 1 : 0), z = (kd.d ? 1 : 0) - (kd.u ? 1 : 0); const n = Math.hypot(x, z); if (n) { x /= n; z /= n; } else { x = stick.x; z = stick.z; } my.ix = Math.round(x * 50) / 50; my.iz = Math.round(z * 50) / 50; }

      let pad = null, base = null, kn = null; const kr = 44;
      const knob = (x, z) => { if (kn) kn.style.transform = `translate(${x * kr}px, ${z * kr}px)`; };
      if (phone) {
        pad = document.createElement('div'); pad.className = 'sc-pad'; pad.innerHTML = '<div class="sc-zone"><div class="sc-base"><div class="sc-knob"></div></div></div>' + BTN.map(b => `<button type="button" class="sc-b sc-${b[0]}" data-b="${b[0]}"><i></i><span>${b[1]}</span></button>`).join('');
        cab.appendChild(pad); base = pad.querySelector('.sc-base'); kn = pad.querySelector('.sc-knob'); const zone = pad.querySelector('.sc-zone'); let c = [0, 0];
        const mv = e => { let x = (e.clientX - c[0]) / kr, z = (e.clientY - c[1]) / kr; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } stick.x = n < 0.16 ? 0 : x; stick.z = n < 0.16 ? 0 : z; knob(x, z); };
        zone.addEventListener('pointerdown', e => { if (stick.id != null) return; e.preventDefault(); audio(); stick.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } const r = zone.getBoundingClientRect(); c = [clamp(e.clientX, r.left + 62, Math.max(r.left + 62, r.right - 20)), clamp(e.clientY, r.top + 40, r.bottom - 50)]; base.style.left = c[0] - r.left + 'px'; base.style.top = c[1] - r.top + 'px'; mv(e); });   // 누른 자리가 조이스틱 가운데가 됨
        zone.addEventListener('pointermove', e => { if (e.pointerId === stick.id) mv(e); });
        const end = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.z = 0; knob(0, 0); base.style.left = base.style.top = ''; }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => zone.addEventListener(n, end));
        pad.querySelectorAll('.sc-b').forEach(b => { const k = b.dataset.b; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* noop */ } b.classList.add('down'); down(k); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, () => { b.classList.remove('down'); up(k); })); });
        pad.addEventListener('contextmenu', e => e.preventDefault());
      }
      let padKey = '';
      function syncPad() {   // 공을 가졌는지에 따라 버튼 이름이 바뀜 + 누른 만큼 차오름
        if (!pad) return; const on = phase === 'play'; if (pad.classList.contains('on') !== on) pad.classList.toggle('on', on); if (!on || !M) return; const at = attacking(), key = at ? 'a' : 'd';
        if (key !== padKey) { padKey = key; pad.classList.toggle('def', !at); BTN.forEach(b => { pad.querySelector('.sc-' + b[0] + ' span').textContent = at ? b[1] : b[2]; }); }
        BTN.forEach(b => { const i = pad.querySelector('.sc-' + b[0] + ' i'), t = held[b[0]], h = t != null && at ? Math.round(Math.min(1, (performance.now() - t) / 1000 / FULL) * 100) + '%' : '0'; if (i.style.height !== h) i.style.height = h; });
      }
      const attacking = () => (isHost() ? M.attacking(my) : !!M.at[my.side]);
      function bigScreen() {   // 휴대폰: 시작하면 전체 화면 + 가로
        if (!phone || !window.GoFullscreen) return; const fs = document.fullscreenElement || document.webkitFullscreenElement; if (fs !== cab && !cab.classList.contains('fs-max')) window.GoFullscreen.toggle(cab);
        setTimeout(() => { try { const o = window.screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* noop */ } }, 350);
      }

      /* ---------- 경기 ---------- */
      const teamName = s => { const h = [s * 2, s * 2 + 1].filter(i => left[i]).map(i => names[i]); return h.length ? h.join('·') : s ? '상대 편' : '우리 편'; };
      const say = (text, color, sec) => { flash = { text, color, until: performance.now() + (sec || 1.2) * 1000, t0: performance.now() }; };
      function events(list) {
        list.forEach(e => { sound(e); if (view.use) view.mod().fx(e); const [k, , , a] = e;
          if (k === 'goal') { const w = M.scorer; say(M.own2 ? '자책골!' : (w >= 0 ? names[w] + ' ' : '') + '골인!', '#FFD23F', 2.6); status(); } else if (k === 'save' && a) say('골키퍼가 막았어요!', '#9FE8FF'); else if (k === 'post') say('골대를 맞았어요!', '#FFFFFF'); else if (k === 'whistle' && a === 2) say('연장! 먼저 넣으면 끝', '#FFD23F', 2); });
      }
      const status = () => hooks.onTurn({ text: `${teamName(0)} ${M.score[0]} : ${M.score[1]} ${teamName(1)}`, side: my ? my.side : 0 });
      function finish(win, why) {
        if (phase === 'over') return; phase = 'over'; clock.stop(); letGo(); syncPad(); if (net && net.host) send({ k: 'end', w: win, sc: M.score, why: why || '' });
        const sc = M.score.slice(), mine = my ? my.side : 0, s = `${sc[mine]} : ${sc[1 - mine]}`, msg = win == null ? why || '경기가 끝났어요' : (win < 0 ? '비겼어요 ' : win === mine ? '승리! ' : '아쉬워요 ') + s + (why ? ' · ' + why : '');
        hooks.onTurn({ text: msg, side: -1 }); const res = () => { ended = true; if (!dead) hooks.onOver({ winner: win == null || win < 0 ? -1 : online() ? win : win === mine ? 0 : 1, win: win == null || win < 0 ? null : win === mine, title: win === -1 ? '무승부!' : undefined, message: msg, moves: 0, duration_sec: clock.sec(), extra: { score: sc, players: 4 } }); };
        if (why || win == null) res(); else overT = setTimeout(res, 2200);
      }
      let overT = 0, ended = false;

      /* ---------- 온라인 ---------- */
      const SNAP = 80; const send = m => { if (online() && hooks.onMove) { m.n = net.me; hooks.onMove(m); } }, r2 = v => Math.round(v * 100);
      function snap() {
        send({ k: 'st', ph: M.phase, c: Math.round(M.count * 10) / 10, sc: M.score, t: Math.round(M.time * 10) / 10, g: M.golden ? 1 : 0, w: M.win, f: M.scorer, o: M.own2 ? 1 : 0, ow: M.own, b: [r2(M.ball.x), r2(M.ball.y), r2(M.ball.z), r2(M.ball.vx), r2(M.ball.vy), r2(M.ball.vz)], p: M.p.map(p => [r2(p.x), r2(p.z), r2(p.dir), ACTS.indexOf(p.act), r2(p.at), r2(p.vx), r2(p.vz), p.sz < 0 ? -1 : 1]), h: M.humans.map(h => [h.n, h.ctrl]), at: [0, 1].map(s => (M.own >= 0 ? M.p[M.own].side === s : M.last >= 0 && M.p[M.last].side === s && M.to >= 0) ? 1 : 0), ev: net.ev.splice(0) });
      }
      function gotSnap(m) {
        net.sm.push(m); M.phase = m.ph; M.count = m.c; M.score = m.sc; M.time = m.t; M.golden = !!m.g; M.win = m.w; M.scorer = m.f; M.own2 = !!m.o; M.own = m.ow; M.at = m.at; m.p.forEach((a, i) => { const p = M.p[i]; if (!p) return; p.act = ACTS[a[3]] || ''; p.at = a[4] / 100; p.vx = a[5] / 100; p.vz = a[6] / 100; p.sz = a[7]; }); M.ball.vx = m.b[3] / 100; M.ball.vy = m.b[4] / 100; M.ball.vz = m.b[5] / 100;
        m.h.forEach(q => { const h = M.humans.find(u => u.n === q[0]); if (h) h.ctrl = q[1]; }); if (Array.isArray(m.ev)) events(m.ev);
      }
      function guest(dt) {   // 손님: 받은 자리 사이를 이어 그림 + 내 조이스틱 보내기
        const sm = net.sm; if (sm.ready) { const a = sm.prev || sm.cur, b = sm.cur, far = Math.hypot(a.b[0] - b.b[0], a.b[2] - b.b[2]) > 600, f = (x, y) => (far ? y : sm.mix(x, y)) / 100; M.ball.x = f(a.b[0], b.b[0]); M.ball.y = f(a.b[1], b.b[1]); M.ball.z = f(a.b[2], b.b[2]); M.p.forEach((p, i) => { const q = a.p[i], r = b.p[i]; p.x = f(q[0], r[0]); p.z = f(q[1], r[1]); p.dir = r[2] / 100; p.at += dt; }); }
        syncStick(); const key = my.ix + ',' + my.iz, t = performance.now(); if ((key !== net.key && t - net.sent > 50) || t - net.sent > 900) { net.key = key; net.sent = t; send({ k: 'in', x: my.ix, z: my.iz }); }
      }

      /* ---------- 그리기 ---------- */
      function render(dt) {
        const small = clamp(W / (canvas.clientWidth || W) / 1.25, 1, 1.9), near = (canvas.clientWidth || W) < 520 ? 1.3 : 1;   // 작은 화면일수록 글자를 키우고 가까이 봄
        ctx.save(); ctx.clearRect(0, 0, W, H); let d3 = false;
        if (M) { const c = held.shot != null && M.own === my.ctrl ? { i: my.ctrl, k: Math.min(1, (performance.now() - held.shot) / 1000 / FULL) } : null; d3 = view.draw({ p: M.p, av, ball: M.ball, own: M.own, phase: M.phase, win: M.win, focus: M.scorer >= 0 ? M.scorer : null, me: my.ctrl, ix: my.ix, iz: my.iz, charge: c, phone, close: near, paused: phase === 'paused' }, dt, m => hud(small, i => m.top(i))); }
        if (!d3) { field2(ctx, M, my); if (M) hud(small, i => { const q = at2(M.p[i].x, M.p[i].z); return { x: q[0], y: q[1] - 26 }; }); }
        ctx.restore(); view.tip(dt, wait3 ? '경기장을 준비하고 있어요…' : '');
      }
      function hud(k, top) {
        if (phase === 'idle') return; const now = performance.now();
        M.p.forEach((p, i) => { if (p.gk) return; const q = top(i), mine = i === my.ctrl, z = (mine ? 15 : 12.5) * k, w = names[i]; if (q.back) return;
          if (q.x < 0 || q.x > W) { if (p.side !== my.side) return; const s = q.x < 0 ? 1 : -1, x = q.x < 0 ? 16 : W - 16, y = clamp(q.y, 110, H - 120); ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = '#1D2340'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - s * 11, y); ctx.lineTo(x + s * 9, y - 13); ctx.lineTo(x + s * 9, y + 13); ctx.closePath(); ctx.fill(); ctx.stroke(); U.text(ctx, w, x + s * 16, y, z, '#FFF0B8', { align: q.x < 0 ? 'left' : 'right' }); return; }   // 화면 밖 우리 편
          U.tag(ctx, w, q.x, Math.max(20, q.y - (mine ? 24 : 8)), z, { fill: mine ? '#FFD23F' : p.side ? 'rgba(28,78,170,.82)' : 'rgba(150,92,0,.82)', color: mine ? '#1D2340' : '#FFFFFF', border: mine ? '#1D2340' : null }); });
        // 차는 세기
        const hb = Object.keys(held)[0]; if (hb && M.phase === 'play' && attacking()) { const q = top(my.ctrl), t = Math.min(1, (now - held[hb]) / 1000 / FULL), w = 86 * k, x = clamp(q.x - w / 2, 6, W - w - 6), y = q.y + 6; U.box(ctx, x - 3, y - 3, w + 6, 10 * k + 6, 6, '#141A4A', '#FFFFFF', 2); ctx.fillStyle = hb !== 'shot' ? (t * FULL > R.HOLD ? '#6FC4FF' : '#7DFF9E') : t > 0.88 ? '#FF5A5F' : t > 0.35 ? '#7DFF9E' : '#FFD23F'; ctx.fillRect(x, y, w * t, 10 * k); }
        // 점수판
        const cx = W / 2, m = Math.min(k, 1.5), nm = s => { const t = teamName(s); return t.length > 9 ? t.slice(0, 8) + '…' : t; };
        ctx.save(); ctx.translate(cx, 8); ctx.scale(m, m); U.box(ctx, -190, 0, 380, 44, 14, 'rgba(18,26,74,.88)', '#FFFFFF', 2); U.box(ctx, -78, 4, 46, 36, 9, '#FFC531'); U.box(ctx, 32, 4, 46, 36, 9, '#3E9BFF'); U.text(ctx, String(M.score[0]), -55, 23, 27, '#1D2340', { line: 0, w: 900 }); U.text(ctx, String(M.score[1]), 55, 23, 27, '#FFFFFF', { line: 0, w: 900 }); U.text(ctx, clockText(M.time), 0, 23, 17, M.golden ? '#FFD23F' : M.time < 15 ? '#FF9A92' : '#FFFFFF', { line: 0 }); U.text(ctx, nm(0), -134, 23, 14, '#FFF0B8', { line: 0, max: 100 }); U.text(ctx, nm(1), 134, 23, 14, '#CFEAFF', { line: 0, max: 100 }); ctx.restore();
        // 작은 지도
        if (view.use) { const rw = 150 * m, rh = rw * 0.6, rx = cx - rw / 2, ry = H - rh - 8, X = x => rx + (x + R.HX) / (R.HX * 2) * rw, Z = z => ry + (z + R.HZ) / (R.HZ * 2) * rh; U.box(ctx, rx, ry, rw, rh, 7, 'rgba(16,70,40,.62)', 'rgba(255,255,255,.75)', 1.5); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, ry); ctx.lineTo(cx, ry + rh); ctx.stroke(); M.p.forEach((p, i) => { ctx.fillStyle = p.side ? '#6FC4FF' : '#FFD23F'; ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), (i === my.ctrl ? 5.5 : 3.8) * m, 0, 7); ctx.fill(); if (i === my.ctrl) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke(); } }); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(X(clamp(M.ball.x, -20, 20)), Z(M.ball.z), 2.8 * m, 0, 7); ctx.fill(); }
        if (!phone && phase === 'play') { const a = attacking(); ['J ' + (a ? '슛' : '태클'), 'K ' + (a ? '패스' : '선수 바꾸기'), 'L ' + (a ? '짧은 슛' : '공 뺏기')].forEach((t, i) => U.tag(ctx, t, W - 330 + i * 125, H - 24, 14, { fill: ['#FF6A5A', '#6FE08A', '#FFD23F'][i], color: '#1D2340' })); }
        if (M.phase === 'count' && M.count > 0) { if (M.score[0] + M.score[1] === 0 && !M.golden && M.count > 0) { U.text(ctx, String(Math.ceil(M.count)), cx, H / 2 - 30, 92, '#FFD23F', { w: 900 }); if (my.side) U.text(ctx, '왼쪽 골대로 공격해요', cx, H / 2 + 50, 22 * m, '#FFFFFF'); else U.text(ctx, '오른쪽 골대로 공격해요', cx, H / 2 + 50, 22 * m, '#FFFFFF'); } }
        if (flash && flash.until > now) { const q = Math.max(0, 1 - (now - flash.t0) / 140); U.tag(ctx, flash.text, cx, 118 * Math.min(m, 1.2), (M.phase === 'goal' ? 38 : 21) * (1 + q * 0.4) * Math.min(m, 1.3), { fill: 'rgba(18,26,74,.86)', border: flash.color, lw: 3, color: flash.color, w: 900 }); }
        if (M.phase === 'over' && !ended) U.text(ctx, '경기 끝!', cx, H / 2 - 20, 62, '#FFD23F', { w: 900 });
        if (phase === 'paused') { ctx.fillStyle = 'rgba(14,20,64,.55)'; ctx.fillRect(0, 0, W, H); U.text(ctx, '일시정지', cx, H / 2 - 20, 48, '#FFFFFF'); U.text(ctx, '화면을 누르면 계속해요', cx, H / 2 + 36, 24, '#FFE45C'); }
      }

      /* ---------- 돌리기 ---------- */
      function advance(dt) { const n = Math.max(1, Math.ceil(dt * 60 - 0.01)); for (let i = 0; i < n; i++) M.step(dt / n); const e = M.takeEv(); if (e.length) { if (net) net.ev.push(...e); events(e); } if (M.phase === 'over') { if (net) snap(); finish(M.win); } }
      function loop(ts) {
        raf = requestAnimationFrame(loop); const gap = ts - (last || ts), dt = Math.min(0.05, gap / 1000); last = ts; wait3 = false; if (phase === 'idle' && !M) return;
        if (phase === 'play') { if (!isHost()) guest(dt); else if (!online() && M.t === 0 && view.hold(dt)) wait3 = true; else { syncStick(); advance(dt); if (net && phase === 'play' && ts - net.last >= SNAP) { net.last = ts; snap(); } } } else if (phase === 'over' && isHost() && M.phase === 'over') M.step(dt);
        syncPad(); render(dt); view.fps(gap);
      }
      const vis = () => { if (document.hidden) { letGo(); if (phase === 'play' && !online()) phase = 'paused'; } }; document.addEventListener('visibilitychange', vis);
      const tap = () => { if (phase === 'paused') phase = 'play'; }; canvas.addEventListener('pointerdown', tap);
      if (window.__GOGO_QA) window.__GOGO_QA.soccer = { get: () => ({ M, phase, my, use: view.use, held, stick }), tick: t => { cancelAnimationFrame(raf); loop(t); }, stop: () => cancelAnimationFrame(raf) };   // 시험용
      raf = requestAnimationFrame(loop);

      return {
        get state() { return phase === 'over' ? 'over' : phase === 'idle' ? 'ready' : 'playing'; },
        start(o) {
          o = o || {}; mode = o.mode === 'online' ? 'online' : 'ai'; level = o.level || 'normal'; clearTimeout(overT); letGo(); audio(); ended = false; net = null; const s = cfg(), order = S.slotOrder(4), bot = i => S.cpuAvatar('soccer-' + level + i); av = [0, 1, 2, 3, 4, 5].map(bot); left = {}; let hs;
          if (online()) {
            const ro = o.roster || []; net = { host: !!o.host, me: o.me, sm: S.smoother(SNAP), last: 0, sent: 0, key: '', ev: [] }; names = ['컴퓨터', '컴퓨터', '컴퓨터', '컴퓨터'];
            hs = ro.slice(0, 4).map((r, i) => { const c = order[i], mine = i === o.me; av[c] = mine ? S.myAvatar() : r.avatar || S.cpuAvatar('net-' + r.id); names[c] = mine ? S.myName() : r.nick; left[c] = 1; return { side: c < 2 ? 0 : 1, ctrl: c, ix: 0, iz: 0, id: r.id, n: i, mine }; }); my = hs.find(h => h.mine);
          } else { names = [S.myName(), '우리 편', '컴퓨터 1', '컴퓨터 2']; av[0] = S.myAvatar(); left[0] = 1; my = { side: 0, ctrl: 0, ix: 0, iz: 0, mine: true }; hs = [my]; }
          M = R.create({ level, humans: hs, sec: s.matchSec, golden: s.goldenSec }); M.at = [1, 0]; flash = null; last = 0; phase = 'play'; padKey = '';
          clock.reset(); clock.start(); hooks.onState('playing'); hooks.onButtons(online() ? [] : [{ id: 'pause', label: '일시정지 / 계속' }]); status(); bigScreen();
        },
        remote(m) {
          if (!m || typeof m !== 'object' || !net || !M) return; const num = v => (Number.isFinite(+v) ? clamp(+v, -1, 1) : 0);
          try {
            if (m.left) { if (m.wasHost && !net.host) return finish(null, '방장이 나가서 경기가 끝났어요'); const i = M.humans.findIndex(h => h.id === m.left); if (i >= 0 && net.host) { const h = M.humans[i]; names[h.side * 2 + (h.ctrl & 1)] += '(컴퓨터)'; M.humans.splice(i, 1); } return; }
            if (net.host) { const h = M.humans.find(q => !q.mine && q.n === m.n); if (!h) return; if (m.k === 'resign') return finish(1 - h.side, '상대 기권'); h.ix = num(m.x); h.iz = num(m.z); const b = BTN[m.b]; if (m.k === 'dn' && b) M.press(h, b[0]); else if (m.k === 'up' && b) M.release(h, b[0], clamp(+m.t || 0, 0, 2)); }
            else if (m.k === 'st' && Array.isArray(m.p) && Array.isArray(m.b) && Array.isArray(m.sc) && Array.isArray(m.h) && phase === 'play') gotSnap(m); else if (m.k === 'end' && Array.isArray(m.sc)) { M.score = m.sc; finish(m.w, m.why); }
          } catch (e) { console.warn('[net] 신호 처리 실패', e && e.message); }
        },
        press(id) {
          if (id === 'pause') return this.togglePause(); if (id !== 'resign' || phase === 'over' || phase === 'idle') return;
          if (online() && !net.host) { send({ k: 'resign' }); return; } finish(1 - my.side, online() ? names[my.ctrl] + ' 기권' : '기권');
        },
        togglePause() { if (online()) return; if (phase === 'play') { letGo(); phase = 'paused'; } else if (phase === 'paused') phase = 'play'; },
        action() {},
        destroy() { dead = true; clearTimeout(overT); cancelAnimationFrame(raf); view.off(); if (pad) pad.remove(); document.removeEventListener('keydown', onKd); document.removeEventListener('keyup', onKu); window.removeEventListener('blur', letGo); document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('pointerdown', tap); try { const c = window.screen.orientation; if (phone && c && c.unlock) c.unlock(); } catch (e) { /* noop */ } }
      };
    }
  };

  /* ---------- 3D 를 못 쓰는 기기: 위에서 내려다본 간단한 그림 ---------- */
  const at2 = (x, z) => [W / 2 + x * 21.5, 290 + z * 18.5];
  function field2(c, M, my) {
    c.fillStyle = '#2E8B45'; c.fillRect(0, 0, W, H); const [x0, y0] = at2(-20, -12), [x1, y1] = at2(20, 12); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#46AE50' : '#4DB955'; c.fillRect(x0 + i * (x1 - x0) / 10, y0, (x1 - x0) / 10, y1 - y0); } c.strokeStyle = '#FFFFFF'; c.lineWidth = 3; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.beginPath(); c.moveTo(W / 2, y0); c.lineTo(W / 2, y1); c.stroke(); c.beginPath(); c.arc(W / 2, 290, 62, 0, 7); c.stroke(); c.lineWidth = 7; [-20, 20].forEach(x => { const a = at2(x, -2.5), b = at2(x, 2.5); c.strokeStyle = '#FFE45C'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
    if (!M) return; M.p.forEach((p, i) => { const [x, y] = at2(p.x, p.z); c.fillStyle = p.gk ? (p.side ? '#9A6BFF' : '#FF7A3D') : p.side ? '#3E9BFF' : '#FFC531'; c.strokeStyle = i === my.ctrl ? '#FFFFFF' : '#1D2340'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(p.dir) * 22, y + Math.cos(p.dir) * 22); c.stroke(); }); const [bx, by] = at2(M.ball.x, M.ball.z); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(bx, by + 4, 8, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(bx, by - M.ball.y * 9, 8, 0, 7); c.fill();
  }
})();
