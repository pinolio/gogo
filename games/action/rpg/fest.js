/* =========================================================
 * skillcom RPG — 명절 행사: 설 윷놀이 · 단오 씨름과 그네 · 추석 강강술래 (선생님 2027-01-01 「명절 행사」)
 *  alive.js 다음, guildui.js 앞에서 부를 것 · guildui.js 의 engine 이 여기 engine 을 불러 씀 (fs)
 *
 *  서버에 적는 것 없음. 명절은 게임 달력(folk.js cal)으로만 열림 = 한 해(실제 90일)에 세 번. 실제 날짜와는 상관없음
 *  상    : 명절 기간에만, 놀이마다 게임 하루에 한 번 (이기면 품삯 세 배, 져도 친분 조금). 세기에 영향 없음
 *  연습  : 명절이 아닐 때도 주막 「명절 놀이」에서 언제나 놀 수 있음 (상은 없음)
 *  저장  : S.tw (계정이 같이 씀) { fw 오늘 이긴 놀이, fl 오늘 해 본 놀이, fe 오늘 먹은 마을, fs { 놀이: 이긴 번 } }
 * ========================================================= */
(function () {
  'use strict';
  const FO = window.GoRPGFolk, H = 3600e3, CFG = { WIN: 3, PAY: 3, FR: [2, 5], TITLE: 3 };
  // 명절: 달, 첫날, 끝날, 나라마다 부르는 이름, 음식
  const LIST = [
    { id: 'seol', m: 1, a: 1, b: 30, n: ['설', '쇼가쓰', '춘절', '새해맞이'], food: ['떡국', '오조니', '교자', '새해 만두'], games: ['yut'], color: '#FF9F8A', say: ['새해 복 많이 받으세요!', '올 한 해도 건강하세요.', '윷판이 벌어졌대요. 구경 가요!'] },
    { id: 'dano', m: 5, a: 1, b: 12, n: ['단오', '단고노셋쿠', '단오절', '단오'], food: ['수리취떡', '가시와모치', '쫑쯔', '좁쌀떡'], games: ['ssi', 'swing'], color: '#7CF0A0', say: ['창포물에 머리를 감았더니 향기가 나요.', '단오 부채 하나 장만하셨어요?', '씨름판에 황소가 걸렸대요!'] },
    { id: 'chu', m: 8, a: 9, b: 20, n: ['추석', '달맞이', '중추절', '달맞이'], food: ['송편', '당고', '월병', '햇곡식 떡'], games: ['gang'], color: '#FFD23F', say: ['더도 말고 덜도 말고 한가위만 같아라!', '햇곡식으로 차례를 지냈어요.', '달이 정말 크고 밝아요.'] }
  ];
  const GAME = {
    yut: { n: '윷놀이', t: 'f_yut', img: 'fe_yut', h: 62, who: ['윷판을 벌인 어른', ['tf_kr8', 'tf_jp8', 'tf_cn8', 'npc_ju4']], say: '한판 놀아 보세!', how: '말 두 개를 먼저 모두 내보내면 이겨요', keys: '스페이스 던지기 · 1, 2 말 고르기' },
    ssi: { n: '씨름', t: 'f_ssi', img: 'fe_sand', h: 70, who: ['씨름판의 장사', ['tf_kr26', 'tf_jp11', 'tf_cn11', 'npc_ju2']], say: '나와 겨루어 볼 사람 없소?', how: '뜨는 기술과 같은 쪽을 때맞춰 눌러 상대를 넘겨요 · 세 판에 두 판', keys: '← ↑ →' },
    swing: { n: '그네', t: 'f_swing', img: 'fe_swing', h: 168, who: ['그네를 매는 사람', ['tf_kr23', 'tf_jp23', 'tf_cn23', 'npc_ju3']], say: '높이 올라 방울을 차 보세요!', how: '가장 낮은 곳을 지날 때 굴러서 방울을 세 번 차요 · 40초', keys: '스페이스 구르기' },
    gang: { n: '강강술래', t: 'f_gang', img: 'n_kr_lamp', h: 80, who: ['앞소리를 메기는 사람', ['tf_kr0', 'tf_jp23', 'tf_cn23', 'npc_ju3']], say: '손에 손을 잡고 돌아요!', how: '노란 등불 앞에서 발을 굴러요 · 파란 등불은 그냥 지나가요', keys: '스페이스 발 구르기' }
  };
  const at = (k, F) => k.m === F.m && k.d >= F.a && k.d <= F.b, now = t => { const k = FO.cal(t == null ? Date.now() : t); return LIST.find(F => at(k, F)) || null; }, DAY = FO.HD * H;
  const inDays = F => { const k = FO.cal(Date.now()), d = (F.m - 1) * 30 + F.a - 1 - k.n; return d < 0 ? d + 360 : d; }, untilEnd = F => { const k = FO.cal(Date.now()); return FO.T0 + (FO.dayNo(Date.now()) + F.b - k.d + 1) * DAY; };
  const wins = (S, g) => (((S && S.tw) || {}).fs || {})[g] || 0, title = (S, id) => { const g = Object.keys(GAME).find(k => GAME[k].t === id); return !!g && wins(S, g) >= CFG.TITLE; };

  /* ---------- 윷판 (자리 29곳) ----------
     바깥 0 참먹이 → 5 모 → 10 뒷모 → 15 찌모 → 0 · 모에서 안쪽 20 21 22방 23 24 → 15 · 뒷모에서 안쪽 25 26 22 27 28 → 0 */
  const nxt = (n, prev, first) => (first && n === 5 ? 20 : first && n === 10 ? 25 : n === 22 ? (first || prev === 26 ? 27 : 23) : n === 21 || n === 26 ? 22 : n === 24 ? 15 : n === 28 || n === 19 ? 0 : n === 0 ? -2 : n + 1);
  function walk(p, v) {   // p = { pos, h 지나온 자리 }. v = −1 이면 빽도. 돌려주는 것 { path, pos, h, out }
    if (v < 0) { if (p.pos < 0) return null; const h = p.h.slice(), q = h.length ? h.pop() : p.pos === 0 ? 19 : 0; return { path: [q], pos: q, h, out: false }; }
    const path = [], h = p.h.slice(); let n = p.pos, prev = h[h.length - 1];
    for (let i = 0; i < v; i++) { const q = n < 0 ? 1 : nxt(n, prev, i === 0); if (q === -2) { path.push(0); return { path, pos: 0, h: [], out: true }; } if (n >= 0) h.push(n); prev = n; n = q; path.push(n); }
    return { path, pos: n, h, out: false };
  }
  const YUT = { '-1': '빽도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' };
  function toss(r) { const s = [0, 1, 2, 3].map(() => (r() < 0.56 ? 1 : 0)), n = s[0] + s[1] + s[2] + s[3]; return { s, v: n === 0 ? 5 : n === 1 && s[0] ? -1 : n }; }   // 첫 가락에 표시가 있어 그것만 젖혀지면 빽도
  const together = (P, i) => (P[i].out ? [] : P[i].pos < 0 ? [i] : P.map((q, j) => j).filter(j => !P[j].out && P[j].pos === P[i].pos));
  const POS = (() => { const o = []; for (let i = 0; i < 5; i++) { o[i] = [1, 1 - i / 5]; o[5 + i] = [1 - i / 5, 0]; o[10 + i] = [0, i / 5]; o[15 + i] = [i / 5, 1]; } const l = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], C = [0.5, 0.5]; o[20] = l(o[5], C, 0.36); o[21] = l(o[5], C, 0.68); o[22] = C; o[23] = l(C, o[15], 0.32); o[24] = l(C, o[15], 0.64); o[25] = l(o[10], C, 0.36); o[26] = l(o[10], C, 0.68); o[27] = l(C, o[0], 0.32); o[28] = l(C, o[0], 0.64); return o; })();
  const far = p => { if (p.out) return 24; if (p.pos < 0) return 0; let q = { pos: p.pos, h: p.h.slice() }, n = 0, first = true, a = p.pos, prev = q.h[q.h.length - 1]; while (n < 24) { const b = nxt(a, prev, first); first = false; n++; if (b === -2) break; prev = a; a = b; } return 24 - n; };
  function pickMove(me, you, res) {   // 상대의 수: 나기 > 잡기 > 업기 > 앞으로
    let best = null, top = -1e9; res.forEach((v, r) => me.forEach((p, i) => { if (p.out || (i && p.pos === me[0].pos && !me[0].out)) return; const w = walk(p, v); if (!w) return; let s = far({ pos: w.pos, h: w.h, out: w.out }) - far(p) + Math.random() * 4; if (w.out) s += 14 * together(me, i).length; else { s += 16 * you.filter(q => !q.out && q.pos === w.pos).length; if (me.some((q, j) => j !== i && !q.out && q.pos === w.pos && q.pos >= 0)) s += 6; if (w.pos === 5 || w.pos === 10 || w.pos === 22) s += 5; } if (s > top) { top = s; best = [r, i]; } })); return best;
  }

  /* ---------- 소리 (효과음을 끄면 나지 않음) ---------- */
  let ac = null; function beep(f, d, type, v) { try { if (localStorage.getItem('gogogogo.sfxMuted') === '1') return; const AC = window.AudioContext || window.webkitAudioContext; ac = ac || new AC(); if (ac.state === 'suspended') ac.resume().catch(() => {}); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d); } catch (e) { /* noop */ } }
  const drum = () => { beep(150, 0.16, 'sine', 0.3); beep(320, 0.05, 'square', 0.03); }, good = () => { beep(660, 0.12); setTimeout(() => beep(880, 0.16), 70); }, bad = () => beep(170, 0.2, 'sawtooth', 0.05);
  const FONT = (n, w) => `${w || ''} ${n}px "Jua", "Malgun Gothic", sans-serif`;
  const txt = (c, t, x, y, n, col, al) => { c.font = FONT(n); c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.lineWidth = Math.max(3, n / 5); c.lineJoin = 'round'; c.strokeStyle = '#1D2340'; c.strokeText(t, x, y); c.fillStyle = col || '#FFFFFF'; c.fillText(t, x, y); };
  const fig = (c, im, x, y, h, flip, rot) => { if (!im) return; const w = im.width * h / im.height; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(im, -w / 2, -h, w, h); c.restore(); };
  const ground = (c, w, h, y, night) => { const g = c.createLinearGradient(0, 0, 0, y); g.addColorStop(0, night ? '#141C3C' : '#7FA6C4'); g.addColorStop(1, night ? '#3A4468' : '#D9E2DC'); c.fillStyle = g; c.fillRect(0, 0, w, y); c.fillStyle = night ? '#28324C' : '#8FA58C'; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 20) c.lineTo(x, y - 26 - 16 * Math.sin(x * 0.013 + 1) - 9 * Math.sin(x * 0.037)); c.lineTo(w, y); c.fill(); const q = c.createLinearGradient(0, y, 0, h); q.addColorStop(0, night ? '#3E4A3C' : '#8E9A5E'); q.addColorStop(1, night ? '#28332C' : '#6C7A44'); c.fillStyle = q; c.fillRect(0, y, w, h - y); };

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, F, vName, al }
    const { G } = X, S = () => X.S(), { row, F } = U, al = U.al; let g = null, raf = 0, stop = null;
    const nat = V => FO.natOf(V || {}), im = k => X.img(k), prized = k => { const f = now(); return !!(f && f.games.includes(k)); }, pay = V => Math.max(100, Math.round(al.wage(V) * CFG.PAY));
    const big = (t, c, w) => `<b style="flex:none;width:${w || 74}px;text-align:center;font-size:15px;color:${c}">${t}</b>`, hrs = t => { const m = Math.max(1, Math.round((t - Date.now()) / 6e4)); return m < 60 ? `${m}분` : m < 2880 ? `${Math.round(m / 60)}시간` : `${Math.round(m / 1440)}일`; };
    /* ---------- 마을 ---------- */
    function defs(V) {
      const f = now(); if (!f) return []; const n = nat(V), out = [], one = V.small ? 1 : 2, L = V.small ? [f.games[(V.id.length + (V.no || 0)) % f.games.length]] : f.games;
      L.forEach(k => { const q = GAME[k]; out.push({ name: n ? `조선에서 온 ${q.n}꾼`.replace('윷놀이꾼', '윷놀이꾼') : q.who[0], img: q.who[1][n], h: 64, color: f.color, key: 'fest', fest: k, nearSay: q.say }, { name: `${q.n} 터`.replace('그네 터', '그네').replace('강강술래 터', '강강술래 등불'), img: q.img, h: q.h, color: f.color, key: 'fest', fest: k, still: true }); });
      const A = [['npc_vil1', 'tf_kr15'], ['tf_jp23', 'tf_jp15'], ['tf_cn23', 'tf_cn15'], ['npc_ju3', 'npc_ju4']][n]; for (let i = 0; i < one; i++) out.push({ name: `${f.n[n]}을 맞은 이웃`.replace('쇼가쓰을', '쇼가쓰를').replace('셋쿠을', '셋쿠를').replace('맞이을 맞은', '맞이하는').replace('단오을', '단오를'), img: A[i], h: i ? 50 : 64, color: f.color, lines: (n ? [`${f.n[n]} 잘 보내세요!`, `${f.food[n]} 냄새가 참 좋지요?`] : f.say).slice(i).concat(f.say.slice(0, i && !n ? 1 : 0)) }); return out;
    }
    const note = V => { const f = now(); return f ? `지금은 ${f.n[nat(V)]} 명절이에요. 마을에서 ${f.games.map(k => GAME[k].n).join('와 ')} 놀이가 벌어졌어요` : ''; };
    /* ---------- 창 ---------- */
    function calHtml(V) {
      const f = now(), n = nat(V), ate = f && al.done('fe', V.id);
      return `<h4>${f ? `지금은 ${f.n[n]} <small style="color:#9AE6FF">${hrs(untilEnd(f))} 뒤에 끝나요</small>` : '다가오는 명절'}</h4><ul class="rg-list">${f ? row(big('명절 음식', '#FFD23F'), f.food[n], `체력과 마나가 가득 차고 ${V.name} 친분 +${CFG.FR[0]} · 마을마다 하루 한 번`, `<button type="button" class="rg-mini" data-fseat ${ate ? 'disabled' : ''}>${ate ? '먹었어요' : '먹기'}</button>`) : ''}${LIST.filter(x => x !== f).sort((a, b) => inDays(a) - inDays(b)).map(x => row(big(x.n[n], x.color), `${x.m}월 ${x.a}일 ~ ${x.b}일 <small style="color:#9AE6FF;white-space:nowrap">${x.games.map(k => GAME[k].n).join(', ')}</small>`, `실제로 약 ${hrs(FO.T0 + (FO.dayNo(Date.now()) + inDays(x)) * DAY)} 뒤에 열려요`)).join('')}</ul>
        <h4>명절 놀이 <small style="color:#9AE6FF">언제나 연습할 수 있어요</small></h4><ul class="rg-list">${Object.keys(GAME).map(k => { const q = GAME[k], w = wins(S(), k), p = prized(k); return row(big(p ? '상 있음' : '연습', p ? '#FFD23F' : '#9AE6FF'), `${q.n} <small style="color:#7CF0A0;white-space:nowrap">명절에 이긴 날 ${w}</small>`, q.how, `<button type="button" class="rg-mini" data-fsgo="${k}">놀기</button>`); }).join('')}</ul><p class="sub">명절 동안 놀이마다 게임 하루에 한 번 상을 받아요. 사흘(게임 날짜) 이기면 타이틀을 얻어요.</p>`;
    }
    function pane(a) {
      const k = (a && ((a.npc && a.npc.def.fest) || a.g)) || (g && g.k) || 'yut', q = GAME[k], V = G.map.M, p = prized(k), w = al.done('fw', k); setTimeout(() => mount(k), 0);
      return X.head(q.n, `${q.how} · ${p ? (w ? '오늘 상은 이미 받았어요' : `이기면 ${F(pay(V))} G와 마을 친분 +${CFG.FR[1]}`) : '연습이라 상은 없어요'}`) + `<div class="rg-fs"><canvas class="fscv"></canvas><div class="fsbt"></div>${G.touch ? '' : `<p class="sub fsk">키보드: ${q.keys}</p>`}</div>`;
    }
    const CSS = '.rg-fs{text-align:center}.rg-fs canvas{display:block;margin:0 auto;border:3px solid #0A0E24;border-radius:10px;background:#1D2340;touch-action:none;max-width:100%}.rg-fs .fsbt{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:8px 0 4px;min-height:calc(44px*var(--fz,1));touch-action:manipulation}.rg-fs .fsbt button{min-width:calc(92px*var(--fz,1));min-height:calc(44px*var(--fz,1));padding:8px 14px;font:calc(17px*var(--fz,1)) var(--f-display);border-radius:10px;border:3px solid #0A0E24;background:#FFD23F;color:#1D2340;cursor:pointer;user-select:none;-webkit-user-select:none}.rg-fs .fsbt button:disabled{background:#4A5A8A;color:#DDE2F5;cursor:default}.rg-fs .fsbt button.b{background:#8FE3FF}.rg-fs .fsbt button.on{box-shadow:0 0 0 3px #7CF0A0}.rg-fs .fsk{margin:2px 0 0;font-size:calc(13px*var(--fz,1))}';
    function mount(k) {
      const cv = document.querySelector('.rg-fs .fscv'); if (!cv || cv.dataset.on) return; cv.dataset.on = 1; if (stop) stop(); if (!document.getElementById('rgFsCss')) { const s = document.createElement('style'); s.id = 'rgFsCss'; s.textContent = CSS; document.head.appendChild(s); }
      const box = cv.closest('.rg-panel') || cv.parentNode, bt = cv.parentNode.querySelector('.fsbt'), room = () => { const z = parseFloat(getComputedStyle(cv.parentNode).zoom) || 1, up = G.touch && innerHeight > innerWidth; return { up, aw: (box.clientWidth - 34) / z, ah: (up ? innerHeight * 0.74 : box.clientHeight) / z - cv.offsetTop - (up ? 150 : G.touch ? 64 : 92) }; }, r0 = room(), tall = k === 'yut' && r0.aw < 460 && (r0.up || box.clientHeight > 470), W = tall ? 360 : 640, HH = tall ? 440 : 320;
      const live = () => cv.isConnected && cv.getClientRects().length > 0;   // 창을 닫으면 숨기기만 하므로(그림판은 남아 있음) 보이는지까지 봐야 함. 안 그러면 ← ↑ → 스페이스를 계속 가로챔
      let kk = 1, was = ''; const fit = () => {   // 창에 꽉 차게. 큰 화면에서는 아래 단추와 글씨도 함께 커짐(--fz), 창 크기가 바뀌면 다시 맞춤
        const { aw, ah } = room(), now = aw + '|' + ah; if (now === was || !live()) return; was = now; const fz = Math.max(1, Math.min(1.7, aw / W / 1.35, ah / HH / 1.35)), sc = Math.max(0.42, Math.min(aw / W, Math.max(ah - 78 * (fz - 1), 150) / HH)), dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1, 2200 / (W * sc)));
        cv.parentNode.style.setProperty('--fz', fz.toFixed(3)); cv.style.width = Math.floor(W * sc) + 'px'; cv.style.height = Math.floor(HH * sc) + 'px'; cv.width = Math.round(W * sc * dpr); cv.height = Math.round(HH * sc * dpr); kk = cv.width / W;
      }, ro = window.ResizeObserver ? new ResizeObserver(() => requestAnimationFrame(fit)) : null; fit(); if (ro) ro.observe(box);
      const c = cv.getContext('2d'); let last = performance.now(), sig = '';
      g = { k, W, H: HH, tall, t: 0, over: 0, win: false, V: G.map.M }; MK[k](g);
      const btns = () => { const L = g.over ? [['again', '다시 하기', 0], ['quit', '그만두기', 0, 'b']] : g.btn(), s = JSON.stringify(L); if (s === sig) return; sig = s; bt.innerHTML = L.map(([id, n, dis, cls]) => `<button type="button" data-fk="${id}" class="${cls || ''}" ${dis ? 'disabled' : ''}>${n}</button>`).join(''); };
      const press = id => { if (id === 'quit') { X.close(); return; } if (id === 'again') { if (g.over && g.t - g.over > 0.5) { const o = g; g = { k, W, H: HH, tall, t: 0, over: 0, win: false, V: o.V }; MK[k](g); btns(); } return; } if (!g.over) g.press(id); btns(); };
      bt.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; e.preventDefault(); e.stopPropagation(); press(b.dataset.fk); }); bt.addEventListener('click', e => { e.stopPropagation(); if (e.detail === 0) { const b = e.target.closest('button'); if (b && !b.disabled) press(b.dataset.fk); } });
      cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); if (!g.over && g.tap) { g.tap((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * HH); btns(); } });
      const KEY = { Space: 'go', Enter: 'go', ArrowLeft: 'L', ArrowUp: 'U', ArrowRight: 'R', Digit1: 'm0', Digit2: 'm1', Numpad1: 'm0', Numpad2: 'm1' };
      const key = e => { if (!live()) { if (stop) stop(); return; } const id = KEY[e.code]; if (!id) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (g.over) { if (id === 'go') press('again'); } else press(id); }; window.addEventListener('keydown', key, true);
      stop = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key, true); if (ro) ro.disconnect(); stop = null; };
      const loop = t => { if (!live()) { if (stop) stop(); return; } raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; if (document.hidden) return; g.t += dt; if (!g.over) g.step(dt); c.setTransform(kk, 0, 0, kk, 0, 0); g.draw(c); if (g.over) result(c); btns(); }; btns(); raf = requestAnimationFrame(loop);
    }
    function result(c) { const k = Math.min(1, (g.t - g.over) * 3); c.globalAlpha = 0.72 * k; c.fillStyle = '#1D2340'; c.fillRect(0, g.H / 2 - 56, g.W, 112); c.globalAlpha = 1; const m = g.W < 400 ? 0.8 : 1; txt(c, g.win ? '이겼어요!' : '아쉽게 졌어요', g.W / 2, g.H / 2 - 16, 38 * k * m + 1, g.win ? '#FFD23F' : '#8FE3FF'); txt(c, g.msg || '', g.W / 2, g.H / 2 + 28, 17 * m, '#FFFFFF'); }
    function finish(win, msg) {
      if (g.over) return; const k = g.k, V = g.V, q = GAME[k]; g.over = g.t || 0.01; g.win = win; g.msg = msg || ''; (win ? good : bad)(); if (!prized(k) || V.kind !== 'village') return;
      const t = al.tw(); if (win) {
        if (al.done('fw', k)) return; al.mark('fw', k); al.mark('fl', k); if (!t.fs || typeof t.fs !== 'object') t.fs = {}; const n = (t.fs[k] = (t.fs[k] || 0) + 1), p = pay(V); S().gold += p; al.addFond(V.id, CFG.FR[1]); g.msg = `상금 ${F(p)} G · ${V.name} 친분 +${CFG.FR[1]}`; X.float(G.px, G.py - 80, `+${F(p)} G`, '#FFE45C', true);
        if (n === CFG.TITLE) { const T = window.GoRPGData.TITLES.find(x => x.id === q.t); G.title = { t: 0, text: `타이틀 「${T.name}」`, sub: '스탯 창의 타이틀에서 고를 수 있어요' }; g.msg += ` · 타이틀 「${T.name}」`; } else if (n < CFG.TITLE) g.msg += ` · 타이틀까지 ${CFG.TITLE - n}번`;
      } else if (!al.done('fl', k)) { al.mark('fl', k); al.addFond(V.id, CFG.FR[0]); g.msg = `함께 놀아 주어 고마워요 · 친분 +${CFG.FR[0]} · 이기면 상금이 있어요`; }
      X.dirty();
    }

    /* ---------- 놀이 넷: g = { step, draw, press, btn } ---------- */
    const MK = {
      yut(g) {
        const P = [0, 1].map(() => [0, 1].map(() => ({ pos: -1, h: [], out: false }))), sd = g.tall ? 268 : 262, bx = g.tall ? 46 : 34, by = g.tall ? 44 : 29, sx = g.tall ? 180 : 470, sy = g.tall ? 372 : 118; Object.assign(g, { P, turn: 0, rolls: 1, res: [], st: 'roll', sel: 0, wait: 0, stick: [1, 0, 1, 0], note: '먼저 던지세요', mv: null });
        const xy = n => [bx + POS[n][0] * sd, by + POS[n][1] * sd], who = () => (g.turn ? '상대' : '나'), can = () => g.res.some(v => P[g.turn].some(p => !p.out && walk(p, v)));
        const after = () => {   // 다음에 할 일 정하기
          if (P[g.turn].every(p => p.out)) { finish(!g.turn, g.turn ? '상대가 먼저 났어요' : '두 말을 모두 내보냈어요'); return; }
          if (g.rolls > 0) { g.st = 'roll'; g.wait = 0.55; return; } if (g.res.length && can()) { g.st = 'pick'; g.wait = 0.55; if (g.sel >= g.res.length) g.sel = 0; return; } if (g.res.length) { g.note = `${who()}: 움직일 말이 없어 쉬어요`; g.res = []; }
          g.turn = 1 - g.turn; g.rolls = 1; g.res = []; g.sel = 0; g.st = 'roll'; g.wait = 0.8;
        };
        const roll = () => { if (g.st !== 'roll') return; const r = toss(Math.random); g.st = 'air'; g.air = 0.7; g.got = r; g.rolls--; drum(); }, land = () => { const r = g.got; g.stick = r.s; g.res.push(r.v); if (r.v >= 4) g.rolls++; g.note = `${who()}: ${YUT[r.v]}${r.v >= 4 ? '! 한 번 더' : ''}`; g.pop = { t: 0, v: r.v }; r.v >= 4 ? good() : beep(420, 0.1); after(); };
        const move = i => { const v = g.res[g.sel], p = P[g.turn][i]; if (g.st !== 'pick' || p.out || v == null) return; const w = walk(p, v); if (!w) { g.note = '빽도는 판에 나온 말만 뒤로 가요'; return; } g.mv = { L: together(P[g.turn], i), w, i: 0, t: 0, from: p.pos }; g.res.splice(g.sel, 1); g.sel = 0; g.st = 'move'; };
        const arrive = () => { const { L, w } = g.mv, me = P[g.turn], you = P[1 - g.turn]; L.forEach(j => Object.assign(me[j], { pos: w.pos, h: w.h.slice(), out: w.out })); g.mv = null; if (w.out) { g.note = `${who()}: ${L.length > 1 ? '두 말이 한꺼번에' : '말 하나가'} 났어요!`; good(); } else { const hit = you.filter(q => !q.out && q.pos === w.pos); if (hit.length) { hit.forEach(q => { q.pos = -1; q.h = []; }); g.rolls++; g.note = `${who()}: 말을 잡았어요! 한 번 더`; good(); } else beep(300, 0.08); } after(); };
        g.step = dt => {
          if (g.pop && (g.pop.t += dt) > 1.1) g.pop = null; if (g.st === 'air') { if ((g.air -= dt) <= 0) land(); return; } if (g.st === 'move') { if ((g.mv.t += dt) > 0.2) { g.mv.t = 0; beep(520, 0.05); if (++g.mv.i >= g.mv.w.path.length) arrive(); } return; }
          if (g.wait > 0) g.wait -= dt; if (g.turn === 1 && g.wait <= 0) { if (g.st === 'roll') roll(); else if (g.st === 'pick') { const b = pickMove(P[1], P[0], g.res); if (b) { g.sel = b[0]; move(b[1]); } else after(); } }
        };
        g.press = id => { if (g.turn) return; if (id === 'go') { if (g.st === 'roll') roll(); else if (g.st === 'pick') { const L = [0, 1].filter(i => !P[0][i].out && walk(P[0][i], g.res[g.sel])); if (L.length === 1 || (L.length === 2 && P[0][0].pos === P[0][1].pos)) move(L[0]); } } else if (id[0] === 'm') move(+id[1]); else if (id[0] === 'r') g.sel = +id.slice(1); };
        g.tap = (x, y) => { if (g.turn || g.st !== 'pick') return; for (const i of [0, 1]) { const p = P[0][i]; if (p.out || p.pos < 0) continue; const [a, b] = xy(p.pos); if (Math.hypot(a - x, b - y) < 24) { move(i); return; } } };
        g.btn = () => { if (g.turn) return [['go', '상대 차례', 1]]; if (g.st === 'roll') return [['go', '윷 던지기', 0]]; if (g.st !== 'pick') return [['go', '윷 던지기', 1]]; const out = g.res.length > 1 ? g.res.map((v, i) => ['r' + i, YUT[v], 0, 'b' + (i === g.sel ? ' on' : '')]) : [], same = !P[0][0].out && !P[0][1].out && P[0][0].pos === P[0][1].pos; [0, 1].forEach(i => { const p = P[0][i]; if (p.out || (i && same)) return; out.push(['m' + i, p.pos < 0 ? '새 말 놓기' : same ? '업은 말 옮기기' : `${i + 1}번 말 옮기기`, walk(p, g.res[g.sel]) ? 0 : 1]); }); return out; };
        const token = (c, x, y, side, n, big) => { const r = big || 13; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + r * 0.8, r, r * 0.4, 0, 0, 7); c.fill(); const q = c.createRadialGradient(x - r * 0.4, y - r * 0.5, 2, x, y, r * 1.2); q.addColorStop(0, side ? '#F0B0A0' : '#B8DCF4'); q.addColorStop(1, side ? '#8E2F28' : '#23558A'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#1D2340'; c.stroke(); txt(c, n, x, y + 1, r + 1, '#FFFFFF'); };
        g.draw = c => {
          c.fillStyle = '#8C7448'; c.fillRect(0, 0, g.W, g.H); for (let y = 0; y < g.H; y += 8) for (let x = (y / 8 % 2) * 8; x < g.W; x += 16) { c.fillStyle = 'rgba(255,226,160,.10)'; c.fillRect(x, y, 8, 8); }
          c.fillStyle = '#E9DDC0'; c.strokeStyle = '#4A3420'; c.lineWidth = 4; c.beginPath(); c.rect(bx - 25, by - 25, sd + 50, sd + 50); c.fill(); c.stroke(); c.strokeStyle = 'rgba(74,52,32,.55)'; c.lineWidth = 2; c.beginPath(); c.rect(bx, by, sd, sd); c.moveTo(bx, by); c.lineTo(bx + sd, by + sd); c.moveTo(bx + sd, by); c.lineTo(bx, by + sd); c.stroke();
          POS.forEach((p, n) => { const [x, y] = xy(n), b = n % 5 === 0 && n < 20 || n === 22; c.fillStyle = b ? '#5A4028' : '#7A5C3A'; c.beginPath(); c.arc(x, y, b ? 15 : 10, 0, 7); c.fill(); c.fillStyle = '#E9DDC0'; c.beginPath(); c.arc(x, y, b ? 10 : 6, 0, 7); c.fill(); }); { const [x, y] = xy(0); txt(c, '출발', x - 4, y + 1, 12, '#FFE45C'); }
          if (!g.turn && g.st === 'pick') [0, 1].forEach(i => { const p = P[0][i]; if (p.out) return; const w = walk(p, g.res[g.sel]); if (!w) return; const [x, y] = xy(w.pos); c.lineWidth = 4; c.strokeStyle = w.out ? '#7CF0A0' : '#FFD23F'; c.globalAlpha = 0.6 + 0.4 * Math.sin(g.t * 7); c.beginPath(); c.arc(x, y, 19, 0, 7); c.stroke(); c.globalAlpha = 1; });
          [1, 0].forEach(s => { const done = {}; P[s].forEach((p, i) => { if (p.out || p.pos < 0 || (g.mv && g.turn === s && g.mv.L.includes(i))) return; if (done[p.pos]) return; done[p.pos] = 1; const n = together(P[s], i).length, [x, y] = xy(p.pos); token(c, x, y - 3, s, n > 1 ? '2' : i + 1, n > 1 ? 17 : 13); }); });
          if (g.mv) { const m = g.mv, a = m.i ? m.w.path[m.i - 1] : m.from, b = m.w.path[Math.min(m.i, m.w.path.length - 1)], A = a < 0 ? [bx + sd + 22, by + sd] : xy(a), B = xy(b), k = Math.min(1, m.t / 0.2); token(c, A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - 3 - Math.sin(k * Math.PI) * 16, g.turn, m.L.length > 1 ? '업' : m.L[0] + 1, 15); }
          g.stick.forEach((s, i) => { let x = sx - 78 + i * 52, y = sy, a = [-0.12, 0.08, -0.05, 0.14][i], f = s; if (g.st === 'air') { const k = 1 - g.air / 0.7; y -= Math.sin(k * Math.PI) * 74; a += k * (9 + i * 2); f = Math.floor(k * 9 + i) % 2; } c.save(); c.translate(x, y); c.rotate(a); const L = g.tall ? 40 : 50, q = c.createLinearGradient(-13, 0, 13, 0); (f ? ['#B98E58', '#E8C894', '#B08048'] : ['#4E321C', '#8A5E38', '#3E2614']).forEach((z, j) => q.addColorStop(j / 2, z)); c.fillStyle = q; c.strokeStyle = '#2A1A0E'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, -L); c.quadraticCurveTo(-16, 0, -9, L); c.quadraticCurveTo(0, L + 7, 9, L); c.quadraticCurveTo(16, 0, 9, -L); c.quadraticCurveTo(0, -L - 7, -9, -L); c.fill(); c.stroke(); c.fillStyle = f ? '#8A5E38' : '#D8B27C'; if (!f) [-22, 0, 22].forEach(z => { c.fillRect(-5, z - 1.5, 10, 3); }); else if (!i) { c.fillStyle = '#B23A30'; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); } c.restore(); });
          if (g.tall) { txt(c, g.note, 180, 432, 15, g.turn ? '#FFB0A0' : '#BFE6FF'); [0, 1].forEach(s => P[s].forEach((p, i) => { const x = 24 + i * 30 + s * 252, y = 332; if (p.pos < 0 && !p.out) token(c, x, y, s, i + 1, 11); else if (p.out) txt(c, '났음', x, y, 11, '#7CF0A0'); })); }
          else { txt(c, g.note, sx, 218, 19, g.turn ? '#FFB0A0' : '#BFE6FF'); [0, 1].forEach(s => { const y = 256 + s * 36; txt(c, s ? '상대 말' : '내 말', sx - 86, y, 16, s ? '#FFB0A0' : '#BFE6FF'); P[s].forEach((p, i) => { const x = sx - 20 + i * 62; if (p.out) txt(c, '났음', x, y, 15, '#7CF0A0'); else if (p.pos < 0) token(c, x, y, s, i + 1, 13); else txt(c, '판 위', x, y, 14, '#FFE45C'); }); }); }
          if (g.pop) { const k = Math.min(1, g.pop.t * 6); txt(c, YUT[g.pop.v], sx, sy - 6, (g.pop.v >= 4 ? 62 : 48) * k + 1, g.pop.v >= 4 ? '#FFD23F' : '#FFFFFF'); }
        };
      },
      ssi(g) {
        const T = [['L', '←', '안다리 걸기'], ['U', '↑', '들배지기'], ['R', '→', '바깥다리']]; Object.assign(g, { sc: [0, 0], r: 1, bal: 0, cue: null, gap: 1.2, n: 0, fl: null, hold: 0 }); const win = () => 1.15 - Math.min(0.5, g.n * 0.028) - (g.r - 1) * 0.08;
        const hit = (d, t, col) => { g.bal = Math.max(-100, Math.min(100, g.bal + d)); g.fl = { t: 0, s: t, c: col, d }; g.cue = null; g.gap = 0.42 + Math.random() * 0.3; g.n++; d > 0 ? drum() : bad(); if (Math.abs(g.bal) >= 100) { const w = g.bal > 0; g.sc[w ? 0 : 1]++; g.hold = 1.7; g.down = w ? 1 : -1; w ? good() : bad(); } };
        g.step = dt => { if (g.fl && (g.fl.t += dt) > 0.7) g.fl = null; if (g.hold > 0) { if ((g.hold -= dt) <= 0) { if (g.sc[0] > 1 || g.sc[1] > 1) { finish(g.sc[0] > 1, `${g.sc[0]} 대 ${g.sc[1]}`); return; } g.r++; g.bal = 0; g.down = 0; g.n = 0; g.cue = null; g.gap = 1; } return; } g.bal -= dt * 2; if (!g.cue) { if ((g.gap -= dt) <= 0) g.cue = { k: Math.floor(Math.random() * 3), t: 0, w: win() }; } else if ((g.cue.t += dt) > g.cue.w) hit(-20, '늦었어요!', '#FF9A8A'); };
        g.press = id => { if (id === 'go') return; const i = T.findIndex(q => q[0] === id); if (i < 0 || !g.cue || g.hold > 0) return; if (i !== g.cue.k) { hit(-17, '기술이 막혔어요!', '#FF9A8A'); return; } const k = g.cue.t / g.cue.w; hit(k < 0.5 ? 27 : 19, k < 0.5 ? `${T[i][2]}! 멋져요` : `${T[i][2]}!`, k < 0.5 ? '#FFD23F' : '#7CF0A0'); };
        g.btn = () => T.map(q => [q[0], `${q[1]} ${q[2]}`, 0, g.cue && g.t < 6 && q[0] === T[g.cue.k][0] ? 'on' : '']);
        g.draw = c => {
          ground(c, 640, 320, 150); const s = im('fe_sand'); if (s) c.drawImage(s, 60, 150, 520, 160); for (let i = 0; i < 9; i++) fig(c, im(['tf_kr5', 'tf_kr23', 'tf_kr8', 'tf_kr2', 'tf_kr1', 'tf_kr20', 'tf_kr18', 'tf_kr7', 'tf_kr22'][i]), 40 + i * 70, 164 + Math.abs(Math.sin(g.t * 3 + i)) * -3, 62);
          const m = g.bal / 100, sh = g.cue ? Math.sin(g.t * 30) * 1.5 : 0, x = 320 + m * 50 + sh, dn = g.down ? Math.min(1, (1.7 - g.hold) * 3) : 0; c.fillStyle = 'rgba(40,26,10,.35)'; c.beginPath(); c.ellipse(x, 266, 78, 12, 0, 0, 7); c.fill();
          fig(c, im('npc_vil4'), x + 30, 266, 132, true, g.down > 0 ? 1.45 * dn : -0.16 + m * 0.24); fig(c, im('tf_kr26'), x - 30, 266, 132, false, g.down < 0 ? -1.45 * dn : 0.16 + m * 0.2);
          c.fillStyle = '#1D2340'; c.fillRect(118, 14, 404, 22); c.fillStyle = '#C8584A'; c.fillRect(120, 16, 400, 18); c.fillStyle = '#4A90C8'; c.fillRect(120, 16, 200 + g.bal * 2, 18); c.fillStyle = '#FFE45C'; c.fillRect(318 + g.bal * 2, 10, 5, 30); txt(c, `나 ${g.sc[0]}`, 74, 26, 22, '#BFE6FF'); txt(c, `${g.sc[1]} 상대`, 570, 26, 22, '#FFB0A0'); txt(c, `${g.r}째 판`, 320, 52, 16, '#FFF4D0');
          if (g.cue) { const k = 1 - g.cue.t / g.cue.w; c.fillStyle = 'rgba(29,35,64,.9)'; c.beginPath(); c.arc(320, 104, 40, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = k > 0.5 ? '#FFD23F' : '#FF9F45'; c.beginPath(); c.arc(320, 104, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke(); txt(c, T[g.cue.k][1], 320, 106, 50, '#FFFFFF'); } if (g.fl) txt(c, g.fl.s, 320, 104 - g.fl.t * 26, 26, g.fl.c); if (g.hold > 0) txt(c, g.down > 0 ? '넘겼다!' : '넘어졌어요', 320, 196, 40, g.down > 0 ? '#FFD23F' : '#8FE3FF');
        };
      },
      swing(g) {
        Object.assign(g, { a: 0.3, w: 0, left: 40, bell: 0, fl: null, cd: 0, ring: 0 }); const NEED = [0.85, 1.08, 1.28], L = 205, ox = 320, oy = 26, top = () => { const e = g.w * g.w / 2 + 5.2 * (1 - Math.cos(g.a)); return Math.acos(Math.max(-1, 1 - e / 5.2)); };
        g.step = dt => { if ((g.left -= dt) <= 0) { finish(false, `방울을 ${g.bell}번 찼어요`); return; } if (g.cd > 0) g.cd -= dt; if (g.ring > 0) g.ring -= dt; if (g.fl && (g.fl.t += dt) > 0.7) g.fl = null; const n = 4; for (let i = 0; i < n; i++) { g.w += (-5.2 * Math.sin(g.a) - 0.035 * g.w) * dt / n; g.a += g.w * dt / n; } if (Math.abs(g.a) > 1.42) { g.w *= 0.6; g.a = Math.sign(g.a) * 1.42; } if (g.ring <= 0 && g.a >= NEED[g.bell]) { g.bell++; g.ring = 1.2; good(); g.fl = { t: 0, s: `방울 ${g.bell}번!`, c: '#FFD23F' }; if (g.bell >= 3) finish(true, `${Math.ceil(g.left)}초 남기고 방울을 세 번 찼어요`); } };
        g.press = id => { if (id !== 'go' || g.cd > 0) return; g.cd = 0.5; const d = Math.abs(g.a), s = Math.sign(g.w) || 1; if (d < 0.14) { g.w += s * 0.3; g.fl = { t: 0, s: '힘껏 굴렀어요!', c: '#FFD23F' }; drum(); } else if (d < 0.34) { g.w += s * 0.15; g.fl = { t: 0, s: '좋아요', c: '#7CF0A0' }; drum(); } else { g.w *= 0.86; g.fl = { t: 0, s: '때가 안 맞았어요', c: '#FF9A8A' }; bad(); } };
        g.btn = () => [['go', '구르기', 0]];
        g.draw = c => {
          ground(c, 640, 320, 236); c.strokeStyle = '#6A4A2C'; c.lineWidth = 12; c.lineCap = 'round'; [[150, 306, 196, 20], [226, 306, 196, 20], [490, 306, 444, 20], [414, 306, 444, 20], [176, 22, 464, 22]].forEach(q => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke(); }); c.strokeStyle = 'rgba(214,176,120,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(178, 19); c.lineTo(462, 19); c.stroke();
          ['#A8443C', '#4A6E9C', '#C8A04C', '#4E8054', '#DCD4C0'].forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 7; c.beginPath(); for (let y = 0; y < 46; y += 4) c.lineTo(212 + i * 54 + Math.sin(y * 0.14 + g.t * 3 + i) * 5, 26 + y); c.stroke(); });
          const on = Math.abs(g.a) < 0.34; c.lineWidth = 9; c.strokeStyle = on ? '#FFD23F' : 'rgba(255,228,92,.45)'; c.beginPath(); c.arc(ox, oy, L + 26, Math.PI / 2 - 0.14, Math.PI / 2 + 0.14); c.stroke(); c.strokeStyle = 'rgba(124,240,160,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(ox, oy, L + 26, Math.PI / 2 - 0.34, Math.PI / 2 + 0.34); c.stroke();
          const na = NEED[Math.min(2, g.bell)], bxx = ox + Math.sin(na) * (L + 8), byy = oy + Math.cos(na) * (L + 8) - 14; c.strokeStyle = '#6A4A2C'; c.lineWidth = 4; c.beginPath(); c.moveTo(bxx + 16, 306); c.lineTo(bxx + 16, byy - 16); c.lineTo(bxx, byy - 16); c.stroke(); const bs = g.ring > 0 ? Math.sin(g.t * 40) * 4 : 0; [0, 1, 2].forEach(i => { c.fillStyle = '#D8A83A'; c.beginPath(); c.arc(bxx - 7 + i * 7 + bs, byy + (i % 2) * 6, 7, 0, 7); c.fill(); c.strokeStyle = '#5A3E14'; c.lineWidth = 1.5; c.stroke(); });
          c.save(); c.translate(ox, oy); c.rotate(-g.a); c.strokeStyle = '#E6DCC0'; c.lineWidth = 4; [-17, 17].forEach(x => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, L); c.stroke(); }); c.fillStyle = '#8A5E38'; c.fillRect(-26, L, 52, 8); fig(c, im('npc_vil1'), 0, L + 2 + (g.cd > 0.3 ? 5 : 0), 118 - (g.cd > 0.3 ? 6 : 0)); c.restore();
          txt(c, `${Math.ceil(g.left)}초`, 60, 28, 24, g.left < 10 ? '#FFB36B' : '#FFFFFF'); txt(c, `방울 ${g.bell}/3`, 576, 28, 22, '#FFD23F'); const p = Math.min(1, top() / NEED[Math.min(2, g.bell)]); c.fillStyle = '#1D2340'; c.fillRect(26, 60, 22, 164); c.fillStyle = p > 0.97 ? '#7CF0A0' : '#FFD23F'; c.fillRect(29, 221 - 158 * p, 16, 158 * p); txt(c, '높이', 37, 240, 14, '#FFF4D0'); if (g.fl) txt(c, g.fl.s, 320, 130 - g.fl.t * 24, 26, g.fl.c);
        };
      },
      gang(g) {
        const N = 32, SP = [1.5, 1.95, 2.45], Q = [['느리게', '#8FE3FF'], ['조금 빠르게', '#FFE45C'], ['신나게', '#FF9F8A']], LY = ['강강술래', '달 떠 온다 달 떠 온다', '강강술래', '동해 동천 달 떠 온다', '강강술래', '손에 손을 마주 잡고', '강강술래', '둥근 달을 맞이하세'], ph = i => Math.min(2, Math.floor(i / 11)); let a = 1.2; g.L = Array.from({ length: N }, (_, i) => { const b = i > 5 && Math.random() < 0.22; const o = { at: a, b, st: 0 }; a += Math.PI * (Math.random() < 0.3 && i > 8 ? 0.25 : 0.5) / 1; return o; }); for (let i = 1; i < N; i++) if (g.L[i].b && g.L[i - 1].b) g.L[i].b = false; Object.assign(g, { p: 0, i: 0, hit: 0, bad: 0, combo: 0, fl: null }); const WD = 0.3;
        const pass = () => { const o = g.L[g.i]; if (o.b) { o.st = 1; g.hit++; } else { o.st = 2; g.bad++; g.combo = 0; g.fl = { t: 0, s: '놓쳤어요', c: '#FF9A8A' }; } g.i++; };
        g.step = dt => { g.p += SP[ph(g.i)] * dt; if (g.fl && (g.fl.t += dt) > 0.6) g.fl = null; while (g.i < N && g.p > g.L[g.i].at + WD) pass(); if (g.i >= N) finish(g.hit >= N * 0.75, `${N}번 가운데 ${g.hit}번 맞췄어요 (${Math.ceil(N * 0.75)}번이면 이겨요)`); };
        g.press = id => { if (id !== 'go' || g.i >= N) return; const o = g.L[g.i], d = Math.abs(o.at - g.p); if (d > WD + 0.12) return; g.i++; if (o.b) { o.st = 2; g.bad++; g.combo = 0; g.fl = { t: 0, s: '파란 등불은 지나가요', c: '#8FE3FF' }; bad(); return; } o.st = 1; g.hit++; g.combo++; g.fl = { t: 0, s: d < 0.12 ? '얼쑤!' : '좋다!', c: d < 0.12 ? '#FFD23F' : '#7CF0A0' }; drum(); beep(d < 0.12 ? 660 : 520, 0.1); };
        g.btn = () => [['go', '발 구르기', 0]];
        g.draw = c => {
          ground(c, 640, 320, 132, true); c.fillStyle = 'rgba(255,240,190,.18)'; c.beginPath(); c.arc(320, 64, 62, 0, 7); c.fill(); c.fillStyle = '#FFF2C8'; c.beginPath(); c.arc(320, 64, 42, 0, 7); c.fill(); c.fillStyle = 'rgba(200,176,120,.35)'; [[306, 54, 9], [334, 72, 12], [318, 84, 6]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], q[2], 0, 7); c.fill(); });
          const cx = 320, cy = 212, rx = 214, ry = 68, pt = a => [cx + Math.sin(a) * rx, cy + Math.cos(a) * ry], O = []; c.strokeStyle = 'rgba(255,228,160,.25)'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.stroke();
          for (let i = 0; i < 12; i++) { const a = g.p - i * Math.PI / 6, q = pt(a), up = Math.abs(Math.sin(g.p * 4 + i)) * 5; O.push({ y: q[1], f: () => { fig(c, im(['npc_vil1', 'tf_kr23', 'tf_kr0', 'npc_vil1'][i % 4]), q[0], q[1] - up, (i ? 62 : 74) * (0.82 + 0.2 * (q[1] - cy + ry) / (ry * 2)), Math.cos(a) < 0); if (!i) { c.fillStyle = '#FFD23F'; c.beginPath(); c.moveTo(q[0] - 9, q[1] - up - 92); c.lineTo(q[0] + 9, q[1] - up - 92); c.lineTo(q[0], q[1] - up - 78); c.fill(); } } }); }
          for (let j = g.i; j < Math.min(N, g.i + 4); j++) { const o = g.L[j]; if (o.at - g.p > 4.6) break; const q = [cx + Math.sin(o.at) * (rx + 48), cy + Math.cos(o.at) * (ry + 22)], near = Math.abs(o.at - g.p) < WD; O.push({ y: q[1] + 1, f: () => { const k = j === g.i ? 1 : 0.75, r = 15 * k, col = o.b ? '110,190,255' : '255,196,80'; const gl = c.createRadialGradient(q[0], q[1] - 26, 2, q[0], q[1] - 26, r * (near ? 3.4 : 2.4)); gl.addColorStop(0, `rgba(${col},.75)`); gl.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gl; c.beginPath(); c.arc(q[0], q[1] - 26, r * 3.4, 0, 7); c.fill(); c.strokeStyle = '#5A3E22'; c.lineWidth = 4; c.beginPath(); c.moveTo(q[0], q[1] + 8); c.lineTo(q[0], q[1] - 12); c.stroke(); c.fillStyle = o.b ? '#6CB6F0' : '#F2B846'; c.beginPath(); c.ellipse(q[0], q[1] - 26, r, r * 1.2, 0, 0, 7); c.fill(); c.strokeStyle = near ? '#FFFFFF' : '#4A2E14'; c.lineWidth = near ? 4 : 2; c.stroke(); } }); }
          O.sort((a, b) => a.y - b.y).forEach(o => o.f()); const s = Q[ph(Math.min(N - 1, g.i))]; txt(c, s[0], 74, 26, 20, s[1]); txt(c, `${g.hit}/${N}`, 580, 26, 22, '#FFD23F'); txt(c, LY[Math.floor(g.t / 2.2) % 8], 320, 136, 19, '#FFF4D0'); if (g.fl) txt(c, g.fl.s, 320, 196 - g.fl.t * 24, 28, g.fl.c);
        };
      }
    };
    function click(d) {
      const V = G.map && G.map.M; if (d.fsgo) { X.open('fest', { g: d.fsgo }); return true; }
      if ('fseat' in d) { const f = now(); if (!f || V.kind !== 'village' || al.done('fe', V.id)) return true; al.mark('fe', V.id); X.heal(); al.addFond(V.id, CFG.FR[0]); X.say(`${f.food[nat(V)]} 한 그릇에 기운이 났어요 · 마을 친분 +${CFG.FR[0]}`, 3.5); X.redraw(['inn']); return true; }
      return false;
    }
    return { defs, note, calHtml, pane, click, g: () => g };
  }
  window.GoRPGFest = { CFG, LIST, GAME, now, inDays, title, wins, walk, toss, nxt, pickMove, far, together, engine };
})();
