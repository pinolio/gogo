/* v428 Skillcom Fight 효과음 (선생님 12/25 "추천대로") — 파일 없이 브라우저가 바로 만드는 소리. 소리 만드는 법은 skillcom RPG 와 같음
 *  GoSfSfx.cast(sp, vol) 마법·기본 공격 / hit(crit, vol) 때림 / hurt(crit) 내가 맞음 / play(이름) 그 밖
 *  켜기·끄기는 RPG 와 함께 씀 (localStorage gogogogo.sfxMuted) */
(function () {
  'use strict';
  const KEY = 'gogogogo.sfxMuted';
  const SND = { ac: null, last: {}, muted: false };
  const readMute = () => { try { SND.muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* noop */ } return SND.muted; };
  let VOL = 1;   // 이번 소리의 크기 (멀리서 난 소리는 작게)
  function chain(ac) {   // 가벼운 길(L) · 묵직한 길(H)
    const fin = ac.createGain(), cp = ac.createDynamicsCompressor(); fin.gain.value = 0.5; cp.threshold.value = -18; cp.ratio.value = 4; cp.connect(fin); fin.connect(ac.destination);
    const lpL = ac.createBiquadFilter(), lpH = ac.createBiquadFilter(); lpL.type = lpH.type = 'lowpass'; lpL.frequency.value = 6000; lpH.frequency.value = 2600; lpH.Q.value = 0.5;
    SND.outL = ac.createGain(); SND.outL.gain.value = 0.4; SND.outL.connect(lpL); lpL.connect(cp);
    SND.outH = ac.createGain(); SND.outH.gain.value = 0.22;
    const ws = ac.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } ws.curve = cv;   // 살짝 포화 (RPG 와 같은 크기)
    SND.outH.connect(ws); ws.connect(lpH); lpH.connect(cp);
    const n = ac.sampleRate, bw = ac.createBuffer(1, n, n), bb = ac.createBuffer(1, n, n), w = bw.getChannelData(0), d = bb.getChannelData(0); let br = 0;
    for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; br = br * 0.96 + w[i] * 0.3; d[i] = br; } SND.noiseL = bw; SND.noiseH = bb;
  }
  function sndCtx() {
    if (SND.muted || document.hidden) return null;
    if (!SND.ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { SND.ac = new AC(); chain(SND.ac); } catch (e) { SND.ac = null; return null; } }
    if (SND.ac.state === 'suspended') SND.ac.resume().catch(() => {});
    return SND.ac;
  }
  function sndMode(heavy) { SND.out = heavy ? SND.outH : SND.outL; SND.noise = heavy ? SND.noiseH : SND.noiseL; }
  function sndGap(k, ms) { const now = performance.now(); if (now - (SND.last[k] || 0) < ms) return false; SND.last[k] = now; return true; }
  function env(g, t, a, peak, d) { peak = Math.max(0.0002, peak * VOL); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(t, type, f0, f1, a, d, peak) { const ac = SND.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); env(g, t, a, peak, d); o.connect(g); g.connect(SND.out); o.start(t); o.stop(t + a + d + 0.05); }
  function hiss(t, ftype, f0, f1, q, a, d, peak) { const ac = SND.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = SND.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = ftype; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); s.connect(f); f.connect(g); g.connect(SND.out); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); }
  function sfxElL(e, t, k) {   // 가벼운 원소 소리 (v275 처음 것)
    const p = 0.94 + Math.random() * 0.12;
    if (e === 'fire') { hiss(t, 'lowpass', 600, 2400, 0.7, 0.04, 0.32, 0.5 * k); tone(t, 'sawtooth', 90 * p, 60, 0.02, 0.25, 0.08 * k); }
    else if (e === 'water') { tone(t, 'sine', 320 * p, 900 * p, 0.005, 0.12, 0.35 * k); tone(t + 0.07, 'sine', 500 * p, 1200 * p, 0.005, 0.1, 0.22 * k); }
    else if (e === 'wind') hiss(t, 'bandpass', 500, 3000, 2.5, 0.06, 0.3, 0.55 * k);
    else if (e === 'earth') { tone(t, 'sine', 110 * p, 45, 0.005, 0.3, 0.7 * k); hiss(t, 'lowpass', 400, 150, 0.7, 0.005, 0.2, 0.35 * k); }
    else if (e === 'thunder') { hiss(t, 'highpass', 2500, 1200, 0.7, 0.002, 0.18, 0.4 * k); tone(t, 'square', 140 * p, 70, 0.002, 0.15, 0.06 * k); tone(t + 0.05, 'square', 180 * p, 60, 0.002, 0.12, 0.05 * k); }
    else if (e === 'light') { tone(t, 'sine', 1320 * p, 1320 * p, 0.005, 0.45, 0.22 * k); tone(t + 0.04, 'sine', 1980 * p, 1980 * p, 0.005, 0.35, 0.12 * k); }
    else if (e === 'dark') { tone(t, 'sawtooth', 220 * p, 90, 0.04, 0.4, 0.07 * k); tone(t, 'sine', 110 * p, 55, 0.04, 0.4, 0.35 * k); }
    else hiss(t, 'bandpass', 1200, 600, 1, 0.01, 0.15, 0.3 * k);
  }
  function sfxElH(e, t, k) {   // 묵직한 원소 소리 (v275b)
    const p = 0.94 + Math.random() * 0.12;
    if (e === 'fire') { hiss(t, 'lowpass', 300, 1400, 0.8, 0.05, 0.36, 0.75 * k); tone(t, 'sawtooth', 70 * p, 45, 0.03, 0.3, 0.1 * k); }
    else if (e === 'water') { tone(t, 'sine', 160 * p, 420 * p, 0.01, 0.14, 0.5 * k); hiss(t, 'lowpass', 700, 300, 1.5, 0.01, 0.18, 0.35 * k); }
    else if (e === 'wind') hiss(t, 'bandpass', 250, 1100, 1.6, 0.07, 0.32, 0.8 * k);
    else if (e === 'earth') { tone(t, 'sine', 85 * p, 32, 0.005, 0.38, 0.95 * k); hiss(t, 'lowpass', 350, 90, 0.7, 0.005, 0.3, 0.6 * k); }
    else if (e === 'thunder') { hiss(t, 'lowpass', 1600, 300, 0.7, 0.002, 0.25, 0.7 * k); tone(t, 'sawtooth', 75 * p, 40, 0.002, 0.3, 0.12 * k); tone(t + 0.06, 'sine', 60 * p, 30, 0.004, 0.35, 0.6 * k); }
    else if (e === 'light') { tone(t, 'sine', 196 * p, 196 * p, 0.04, 0.4, 0.4 * k); tone(t, 'sine', 294 * p, 294 * p, 0.05, 0.35, 0.22 * k); hiss(t, 'lowpass', 900, 400, 0.7, 0.03, 0.25, 0.25 * k); }
    else if (e === 'dark') { tone(t, 'sawtooth', 110 * p, 55, 0.05, 0.42, 0.1 * k); tone(t, 'sine', 70 * p, 38, 0.05, 0.45, 0.6 * k); }
    else hiss(t, 'lowpass', 700, 250, 0.8, 0.01, 0.18, 0.5 * k);
  }
  const begin = (k, ms, vol) => { if (!sndGap(k, ms)) return 0; const ac = sndCtx(); if (!ac) return 0; VOL = vol == null ? 1 : vol; return ac.currentTime + 0.005; };
  const PLAY = {
    potion(t) { sndMode(false); [520, 700, 940].forEach((f, i) => tone(t + i * 0.06, 'sine', f, f * 1.15, 0.01, 0.12, 0.3)); },
    dash(t) { sndMode(false); hiss(t, 'bandpass', 500, 2600, 1.6, 0.03, 0.2, 1.4); },
    count(t) { sndMode(false); tone(t, 'triangle', 520, 520, 0.005, 0.14, 0.4); },
    go(t) { sndMode(false); tone(t, 'triangle', 1040, 1040, 0.005, 0.4, 0.45); tone(t, 'triangle', 780, 780, 0.005, 0.4, 0.25); },
    down(t) { sndMode(true); tone(t, 'sine', 150, 35, 0.005, 0.5, 0.9); hiss(t, 'lowpass', 700, 100, 0.7, 0.01, 0.45, 0.6); },
    win(t) { sndMode(false); [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.12, 'triangle', f, f, 0.01, i === 3 ? 0.6 : 0.2, 0.4)); },
    lose(t) { sndMode(false); [440, 370, 294].forEach((f, i) => tone(t + i * 0.18, 'triangle', f, f * 0.97, 0.01, 0.32, 0.32)); }
  };
  window.GoSfSfx = {
    muted: readMute,
    toggle() { readMute(); SND.muted = !SND.muted; try { localStorage.setItem(KEY, SND.muted ? '1' : '0'); } catch (e) { /* noop */ } if (SND.muted && SND.ac) SND.ac.suspend().catch(() => {}); return SND.muted; },
    cast(sp, vol) {
      const t = begin(sp.basic ? 'basic' : 'cast', 60, vol); if (!t) return;
      if (sp.basic) { sndMode(false); hiss(t, 'bandpass', 900, 2200, 1.4, 0.01, 0.09, 1); return; }
      if (sp.kind === 'heal') { sndMode(false); [660, 880, 1100].forEach((f, i) => tone(t + i * 0.07, 'sine', f, f, 0.01, 0.3, 0.18)); return; }
      if (sp.kind === 'shield') { sndMode(false); tone(t, 'triangle', 440, 660, 0.02, 0.35, 0.2); hiss(t, 'bandpass', 800, 1600, 3, 0.03, 0.3, 0.2); return; }
      const els = sp.els || [], big = sp.fused || sp.kind === 'nova' || sp.kind === 'rain', el = big ? sfxElH : sfxElL, k = big ? 1 : 0.75;
      sndMode(big); el(els[0], t, k); if (els[1] && els[1] !== els[0]) el(els[1], t + 0.03, k * 0.75);
      if (big) tone(t, 'sine', 70, 35, 0.01, 0.35, 0.5);
    },
    hit(crit, vol) {   // 때림: 보통 = 가벼운 '탁' · 치명 = 묵직한 '쾅'
      const t = begin('hit', crit ? 30 : 50, vol), p = 0.92 + Math.random() * 0.16; if (!t) return;
      if (!crit) { sndMode(false); hiss(t, 'bandpass', 1800 * p, 700 * p, 1.2, 0.002, 0.07, 0.4); tone(t, 'sine', 170 * p, 60, 0.003, 0.1, 0.5); return; }
      sndMode(true); hiss(t, 'lowpass', 900 * p, 250, 0.8, 0.002, 0.14, 0.9); tone(t, 'sine', 130 * p, 42, 0.003, 0.24, 0.95); tone(t + 0.045, 'sine', 80 * p, 35, 0.004, 0.28, 0.8);
    },
    hurt(crit) {   // 내가 맞음: 낮은 '퍽'
      const t = begin('hurt', 60, 1); if (!t) return; sndMode(true);
      hiss(t, 'lowpass', 600, 180, 0.8, 0.002, 0.12, 0.7); tone(t, 'sine', 105, 42, 0.003, crit ? 0.28 : 0.15, crit ? 1 : 0.8);
    },
    play(name, vol) { const t = begin(name, 60, vol); if (t && PLAY[name]) PLAY[name](t); },
    _snd: SND
  };
  readMute();
})();
