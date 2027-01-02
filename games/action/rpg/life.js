/* =========================================================
 * skillcom RPG — 살아가는 세상 6단계: 날씨와 밤낮, 사람의 일생
 *  선생님 2026-12-27 「시간은 너가 추천한 대로 하고 NPC 일생도 추천한 대로 해줘」 · 12-28 「다 되면 다음 단계로 가줘」 (기획서 15장)
 *  demon.js 다음, guildui.js 앞에서 부를 것
 *
 *  날씨  : 나라를 남북(일본은 동서)으로 나눈 고장마다 실제 2시간씩 바뀜. 시각만 알면 누구나 같은 날씨가 나오므로 서버에 적지 않음
 *  밤낮  : 게임 하루(실제 6시간) 가운데 4시간이 낮, 2시간이 밤. 한국 시각 4~6 · 10~12 · 16~18 · 22~24시가 밤
 *  일생  : 일꾼은 20세에 자리를 맡아 45세에 장인, 60세에 은퇴. 56세부터 견습이 따라다니다 뒤를 이음. 죽는 이야기는 넣지 않음
 *  이장  : 임기는 게임 한 해(실제 90일). 마을이 잘 돌아가면 한 번 더 맡고, 아니면 마을에 모자란 것을 잘 다루는 사람이 새로 뽑힘
 *  ※ CFG 숫자·hash·wx 를 고치면 gogo-work 작업도구/rpg_life_v6_body.sql 도 같이 고칠 것
 * ========================================================= */
(function () {
  'use strict';
  const VL = window.GoRPGVillage, GU = window.GoRPGGuild, FO = window.GoRPGFolk, D = window.GoRPGData, VS = D.KOREA.VIL, BY = VL.BY, H = 3600e3, YR = 360;
  const CFG = {
    SLOT: 2, WET: [0.346, 0.44, 0.294, 0.346], AVG: [0.25, 0.4, 0.18, 0.25], STORM: 0.45, CLOUD: 0.15, FOG: 0.82,
    FARM: 0.25, FISH: 0.3, HUNT: 0.2, SLOW: { r: 1.15, h: 1.4, s: 1.4 }, NIGHT: 4, NHOT: 1.6, DHOT: 0.7,
    WORK: 40, MASTER: 25, LEARN: 36, ELDER: 10, NEWB: 0.2, SKILL: 0.25, WED: 90, BABY: 60,
    TERM: 360, AGAIN: 1, OKPOP: 0.97, OKFAC: 4, HUNGRY: 15, HOT: 55, POORG: 1500
  };
  /* ---------- 정해진 우연: 같은 수를 넣으면 화면과 서버에서 같은 값(0~1) ---------- */
  const P31 = 2147483647, hash = (a, b) => { let x = (a * 7919 + b * 104729 + 1013) % P31; for (let i = 0; i < 3; i++) x = x * 48271 % P31; return x / P31; };
  /* ---------- 고장 여덟: 조선 북·남, 일본 동·서, 명나라 북·남, 건주여진 북·남 ---------- */
  const zoneAt = (nat, g) => nat * 2 + (nat === 0 ? (g[1] >= 37.2 ? 0 : 1) : nat === 1 ? (g[0] >= 136.5 ? 0 : 1) : nat === 3 ? (g[1] >= 43 ? 0 : 1) : g[1] >= 33 ? 0 : 1), ZN = ['조선 북쪽', '조선 남쪽', '일본 동쪽', '일본 서쪽', '명나라 북쪽', '명나라 남쪽', '건주여진 북쪽', '건주여진 남쪽'];
  const ZONE = {}; VS.forEach(V => { ZONE[V.id] = V.geo ? zoneAt(FO.natOf(V), V.geo) : FO.natOf(V) * 2 + 1; });
  const zoneOf = M => { if (!M) return 1; if (ZONE[M.id] != null) return ZONE[M.id]; const r = GU.ROAD[GU.RS[M.id]]; return r ? ZONE[r.a] : FO.natOf(M) * 2 + 1; };
  /* ---------- 날씨 ---------- */
  const WX = { c: ['맑음', '☀️', '#FFD23F'], o: ['흐림', '☁️', '#C8D8FF'], r: ['비', '🌧️', '#8FE3FF'], h: ['큰비', '⛈️', '#7FB8FF'], s: ['눈', '❄️', '#FFFFFF'], f: ['안개', '🌫️', '#D8F0E8'] };
  const slotNo = t => Math.floor((t - FO.T0) / (CFG.SLOT * H)), season = d => Math.floor((((d % YR) + YR) % YR) / 90);
  function wx(z, n) {   // 고장, 몇째 때(2시간) → 날씨. 하루의 흐름(0.6)과 그때의 변덕(0.4)
    const d = Math.floor(n / 3), s = season(d), v = 0.6 * hash(d, z * 2 + 1) + 0.4 * hash(n, z * 2 + 20), k = CFG.WET[s];
    if (v < k && s !== 3 && window.GoRPGLand.dry(z, d)) return 'c';   // 가뭄 때는 비가 오지 않음 (land.js)
    if (v < k) return s === 3 && (z % 2 === 0 || v < k * 0.6) ? 's' : s !== 3 && v < k * CFG.STORM ? 'h' : 'r'; return v < k + CFG.CLOUD ? 'o' : v > CFG.FOG && s !== 3 ? 'f' : 'c';
  }
  const wxNow = (z, t) => wx(z, slotNo(t == null ? Date.now() : t)), slow = (v, t) => CFG.SLOW[wxNow(ZONE[v] == null ? 1 : ZONE[v], t)] || 1;
  // 그날 날씨가 [농사, 고기잡이, 사냥]에 주는 힘. 한 해를 통틀면 1에 가까움
  function yieldOf(V, d) { const z = ZONE[V.id], s = season(d); let w = 0, st = 0, sn = 0; for (let i = 0; i < 3; i++) { const k = wx(z, d * 3 + i); if (k === 'r' || k === 'h' || k === 's') w++; if (k === 'h' || k === 's') st++; if (k === 's') sn++; } return [1 + CFG.FARM * (w / 3 - CFG.AVG[s]), 1 - CFG.FISH * st / 3, 1 - CFG.HUNT * sn / 3]; }
  /* ---------- 밤낮: 게임 하루 안의 시각 0~6 ---------- */
  const inDay = t => (((t - FO.T0) / H) % 6 + 6) % 6, dark = t => { const p = inDay(t); return p < 0.3 ? 0.5 - p / 0.6 : p < 3.6 ? 0 : p < 4.1 ? (p - 3.6) * 2 : p < 5.7 ? 1 : 1 - (p - 5.7) / 0.6; }, night = t => inDay(t) >= CFG.NIGHT, hotK = t => (night(t) ? CFG.NHOT : CFG.DHOT);
  const phase = t => { const p = inDay(t); return p < 0.6 || p >= 5.7 ? '새벽' : p < 1.6 ? '아침' : p < 2.8 ? '한낮' : p < 3.6 ? '오후' : p < 4.1 ? '해 질 녘' : '밤'; };
  /* ---------- 사람: (마을, 자리, 몇째 사람) → 이름·성격·고향. 성이 없는 옛 이름만 써서 실제 사람과 겹치지 않게 함 ---------- */
  const NM = [[['돌쇠', '덕배', '막동이', '바우', '칠복이', '개똥이', '만득이', '쇠돌이', '점박이', '큰놈이', '억쇠', '먹쇠', '삼돌이', '복돌이', '차돌이', '갑돌이', '떡쇠', '봉달이', '마당쇠', '두꺼비'], ['삼월이', '언년이', '분이', '간난이', '곱단이', '끝순이', '꽃님이', '버들이', '점순이', '달래', '이쁜이', '섣달이', '오월이', '순덕이', '갑순이', '복실이']],
    [['다로', '지로', '사부로', '고로', '로쿠스케', '시치베에', '하치로', '규스케', '곤베에', '모헤이', '사스케', '간타', '도라마쓰', '이와키치', '우메키치', '요헤이'], ['오하나', '오유키', '오하루', '오타케', '오쓰루', '오마쓰', '오키쿠', '오우메', '오린', '오나쓰']],
    [['아복', '아귀', '대우', '소호', '철단', '석두', '아보', '이구', '삼보', '흑우', '아수', '노육', '소칠', '아창', '금보', '토생'], ['소홍', '아란', '취아', '소련', '아매', '행아', '소옥', '계화', '춘매', '아리']],
    [['사하리', '보코', '무커', '투와', '알린', '타스하', '인다훈', '노로', '야르하', '부커', '니마하', '가하', '모린', '쿠부', '하단', '울란'], ['일하', '비야', '어르더', '시라', '후아샨', '주쿠', '샤냔', '니오왕', '푸르기', '도로']]];   // 만주어로 물·불·산·꽃·달 같은 말에서 지은 이름
  const TR = ['부지런한', '말수가 적은', '잘 웃는', '꼼꼼한', '호탕한', '겁이 많은', '노래를 좋아하는', '잠이 많은', '마음씨 좋은', '호기심 많은'], WOMEN = ['연못지기', '잠녀', '베짜는이'];
  // 자리 번호 (villageui.js JOB 의 차례와 같음 · 뒤에만 더할 것). 90 = 이장
  const JOBS = ['약초꾼', '심마니', '농부', '연못지기', '나무꾼', '어부', '잠녀', '염한', '광부', '사냥꾼', '응사', '땅꾼', '도공', '베짜는이', '장꾼'], MAYOR = 90;
  function person(vn, j, g) { const V = VS[vn], q = vn * 131 + j, h = k => hash(q + (g + 2) * 50021, 300 + k), n = FO.natOf(V), w = WOMEN.includes(JOBS[j]) || (j === MAYOR && h(5) < 0.3) ? 1 : 0, L = NM[n][w], home = VL.near(V.id); return { name: L[Math.floor(h(1) * L.length)], trait: TR[Math.floor(h(2) * TR.length)], home: h(3) < 0.7 || !home.length ? V.id : home[Math.floor(h(4) * home.length)][0] }; }
  const LEN = CFG.WORK * YR, off = (vn, j) => Math.floor(hash(vn * 131 + j, 77) * LEN);
  // 지금 그 자리의 사람들: 일하는 사람, 견습(4년), 은퇴한 어른(10년)
  function seat(vn, j, d) {
    const a = d + off(vn, j), g = Math.floor(a / LEN), c = a % LEN, y = Math.floor(c / YR), o = Object.assign(person(vn, j, g), { age: 20 + y, j }); o.step = y >= CFG.MASTER ? '장인' : y < 5 ? '새 일꾼' : '일꾼'; o.left = CFG.WORK - y;
    return { now: o, kid: y >= CFG.LEARN ? Object.assign(person(vn, j, g + 1), { age: 16 + y - CFG.LEARN, j, step: '견습' }) : null, old: y < CFG.ELDER ? Object.assign(person(vn, j, g - 1), { age: 60 + y, j, step: '마을 어른' }) : null };
  }
  const jobOf = () => (window.GoRPGVillageUI || {}).JOBOF || {}, SEAT = {};
  function seats(V) { if (SEAT[V.id]) return SEAT[V.id]; const J = jobOf(), o = []; if (!J.wood) return o; window.GoRPGMarket.reps(V).forEach(k => { const j = JOBS.indexOf(J[k]); if (j >= 0 && !o.some(x => x[0] === j) && o.length < 3) o.push([j, k]); }); return (SEAT[V.id] = o); }   // 마을을 대표하는 자리(많아야 셋) [자리, 대는 물건]
  const jobName = (V, j) => { const J = ((window.GoRPGVillageUI || {}).JOB || {})[JOBS[j]]; return J ? J.name[FO.natOf(V)] || J.name[0] : '일꾼'; };
  /* ---------- 이장 ---------- */
  function mayor(V, s, d) { const vn = VL.VN[V.id], p = person(vn, MAYOR, s.mp || 0), ms = s.ms == null ? d - Math.floor(hash(vn, 900) * CFG.TERM) : s.ms; return Object.assign(p, { age: 42 + Math.floor(hash(vn * 7 + (s.mp || 0), 901) * 16) + Math.floor(Math.max(0, d - ms) / YR), left: Math.max(0, Math.min(CFG.TERM, ms + CFG.TERM - d)), again: s.mr || 0, mind: VL.mind(V, s)[1] }); }
  /* ---------- 하루가 바뀔 때 (folk.js 에서 부름) ---------- */
  function day(E, W, t, d) {
    VS.forEach((V, vn) => {
      const s = W.vil(V.id), nw = a => { s.news.unshift([t, 'p', ...a]); if (s.news.length > 12) s.news.length = 12; }, st = k => { if (E.stat) E.stat[k] = (E.stat[k] || 0) + 1; };
      seats(V).forEach(([j, k]) => {   // 일꾼의 일생: 은퇴하면 서툰 새 일꾼이라 물건이 잠깐 줄고, 장인이 되면 늘어남
        const c = (d + off(vn, j)) % LEN, g = Math.floor((d + off(vn, j)) / LEN), nd = window.GoRPGMarket.need(V, k); if (c === 0) { W.oAdd(V.id, k, -Math.round(nd * CFG.NEWB), t); nw(['e', j, g]); st('은퇴'); } else if (c === CFG.MASTER * YR) { W.oAdd(V.id, k, Math.round(nd * CFG.SKILL), t); nw(['m', j, g]); st('장인'); } else if (c === CFG.LEARN * YR) { nw(['l', j, g]); st('견습'); }
      });
      if (s.hun < 1) { if (hash(d, vn * 3 + 500) < 1 / CFG.WED) { nw(['w']); st('혼인'); } if (hash(d, vn * 3 + 501) < 1 / CFG.BABY) { s.pop++; nw(['b']); st('아기'); } }
      const m = VL.mind(V, s)[0]; if (s.ms == null) { s.mp = 0; s.mr = 0; s.ms = d - Math.floor(hash(vn, 900) * CFG.TERM); s.m0 = m; }
      if (s.m0 !== m) { s.mp++; s.mr = 0; s.ms = d; s.m0 = m; nw(['k', s.mp]); return; }   // 왕이 새 이장을 보냄 (king.js 의 C)
      if (d < s.ms + CFG.TERM) return; s.ms = d;
      if (s.mr < CFG.AGAIN && s.hun < 1 && s.pop >= FO.BASE[V.id] * CFG.OKPOP && s.w + s.m + s.g + s.f >= CFG.OKFAC) { s.mr++; nw(['a', s.mp]); st('연임'); return; }
      const h = E.hot ? GU.around(E.hot, V.id) : 0, F = VL.facs(V).map(x => x[0]).sort((a, b) => s[a] - s[b]); s.mi = s.hun >= 1 || FO.days(s) < CFG.HUNGRY ? 'w' : s.hurt >= 2 || h >= CFG.HOT ? 'g' : s.gold < CFG.POORG ? 'm' : F[0]; s.m0 = s.mi; s.mp++; s.mr = 0; nw(['v', s.mp, s.mi]); st('새 이장');
    });
  }
  /* ---------- 화면. U = guildui.js 가 넘겨주는 것 { row, vName, jo, F } ---------- */
  const SPR = {};
  function spot() { if (SPR.g) return SPR.g; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (SPR.g = c); }
  function engine(X, U) {
    const { G } = X, { row, vName, jo } = U; let memo = { n: -1 };
    const dayN = () => FO.dayNo(Date.now()), wxAt = M => { const n = slotNo(Date.now()), z = zoneOf(M); if (memo.n !== n || memo.z !== z) memo = { n, z, k: wx(z, n) }; return M && M.region === 5 && !M.nat && 'rh'.includes(memo.k) ? 's' : memo.k; };
    const sky = M => !!M && !G.room && M.region !== 6 && M.region !== 7 && !!X.moodOf(M), on = () => X.set().wx !== false;
    /* ---- 하늘: 비·눈·안개·구름 → 노을 → 밤(나와 등불 둘레는 밝게) ---- */
    let DC = null;
    function draw(c, W, Hh, cx, cy, now, lights) {
      const M = G.map && G.map.M; if (!on() || !sky(M)) return; const k = wxAt(M), t = Date.now(), dk = dark(t), fx = Math.max(0.35, X.fxK()), p = inDay(t); c.save();
      if (k !== 'c') { c.globalAlpha = 1 - dk * 0.45; c.fillStyle = { o: 'rgba(60,80,130,.08)', r: 'rgba(40,64,120,.15)', h: 'rgba(24,40,96,.24)', s: 'rgba(190,215,255,.08)', f: 'rgba(220,235,235,.16)' }[k]; c.fillRect(0, 0, W, Hh); c.globalAlpha = 1; }
      if (k === 'r' || k === 'h') {
        const n = Math.round((k === 'h' ? 120 : 64) * fx), v = k === 'h' ? 1.15 : 0.85, dx = k === 'h' ? -7 : -3; c.strokeStyle = 'rgba(205,230,255,.5)'; c.lineWidth = k === 'h' ? 1.6 : 1.2; c.beginPath();
        for (let i = 0; i < n; i++) { const s = 0.8 + (i % 5) * 0.12, y = (hash(i, 7) * 4000 + now * v * s) % (Hh + 40) - 20, x = (((hash(i, 8) * 4000 + (y * dx) / 18 - cx * 0.7) % (W + 40)) + W + 40) % (W + 40) - 20; c.moveTo(x, y); c.lineTo(x + dx, y + 16 * s); } c.stroke();
        c.strokeStyle = 'rgba(225,240,255,.42)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < n / 5; i++) { const q = (now / 420 + i * 0.37) % 1, z = Math.floor(now / 420 + i * 0.37), x = (((hash(i, z % 997) * W * 1.7 - cx) % W) + W) % W, y = (((hash(i + 50, z % 997) * Hh * 1.7 - cy) % Hh) + Hh) % Hh, r = 2 + q * 6; c.moveTo(x + r, y); c.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2); } c.stroke();
        if (k === 'h' && fx > 0.5) { const q = now % 11000; if (q < 420) { c.fillStyle = `rgba(235,242,255,${(0.16 * (1 - q / 420)).toFixed(3)})`; c.fillRect(0, 0, W, Hh); } }   // 번개는 한 번만 은은하게 (깜빡이지 않음)
      } else if (k === 's' && M.region !== 5) {
        c.fillStyle = 'rgba(255,255,255,.88)'; const n = Math.round(110 * fx); for (let i = 0; i < n; i++) { const s = 0.5 + (i % 6) * 0.12, y = (hash(i, 7) * 4000 + now * 0.05 * s) % (Hh + 20) - 10, x = (((hash(i, 8) * 4000 + Math.sin(now / 1100 + i) * 16 - cx * 0.6) % (W + 20)) + W + 20) % (W + 20) - 10, r = 1.6 + (i % 3); c.fillRect(x, y, r, r); }
      } else if (k === 'f') { const g = spot(); c.globalAlpha = 0.2; for (let i = 0; i < 6; i++) { const x = (((i * 260 - cx * 0.5 + now / 45) % (W + 500)) + W + 500) % (W + 500) - 400, y = (((i * 131 - cy * 0.5) % (Hh + 160)) + Hh + 160) % (Hh + 160) - 130; c.drawImage(g, x, y, 420, 210); } c.globalAlpha = 1; }
      const glow = p >= 3.3 && p < 4.3 ? 1 - Math.abs(p - 3.8) * 2 : p >= 5.6 ? (p - 5.6) * 1.6 : p < 0.5 ? 0.64 - p * 1.28 : 0; if (glow > 0) { c.fillStyle = `rgba(255,132,64,${(0.17 * glow).toFixed(3)})`; c.fillRect(0, 0, W, Hh); }
      if (dk > 0.02) {
        const w = Math.ceil(W / 3), h = Math.ceil(Hh / 3); if (!DC || DC.width !== w || DC.height !== h) { DC = document.createElement('canvas'); DC.width = w; DC.height = h; } const x = DC.getContext('2d'), g = spot(); x.globalCompositeOperation = 'copy'; x.globalAlpha = 1; x.fillStyle = `rgba(12,18,62,${(dk * (X.moodOf(M) === 'night' ? 0.3 : 0.42)).toFixed(3)})`; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out';
        lights.slice(0, 24).forEach(l => {   // 첫째는 내가 든 등불
          const r = l.r * 1.25 / 3; x.globalAlpha = 0.85 * (l.a == null ? 1 : l.a); x.drawImage(g, l.x / 3 - r, l.y / 3 - r, r * 2, r * 2); }); x.globalAlpha = 1; const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.drawImage(DC, 0, 0, W, Hh); c.imageSmoothingEnabled = sm;
      }
      c.restore();
    }
    // 작은 지도 아래 한 줄: 날씨와 때
    function chip(c, x, y) { const M = G.map && G.map.M; if (!sky(M)) return; const w = WX[wxAt(M)], s = `${w[1]} ${w[0]} · ${phase(Date.now())}`; c.font = '11px "Jua", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(s, x, y); c.fillStyle = '#FFFFFF'; c.fillText(s, x, y); }
    /* ---- 창: 세상 소식의 「날씨」 ---- */
    const EF = { c: '일하기 좋은 날이에요', o: '비가 오려나 봐요', r: '농사가 잘되고 마차가 조금 느려져요', h: '고깃배가 쉬고 마차가 많이 느려져요', s: '사냥이 어렵고 마차가 많이 느려져요', f: '길이 흐릿하게 보여요' };
    function html() {
      const n = slotNo(Date.now()), t0 = FO.T0 + n * CFG.SLOT * H, my = zoneOf(G.map && G.map.M), hm = t => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', hour12: false, timeZone: 'Asia/Seoul' }), p = inDay(Date.now()), nx = p < CFG.NIGHT ? [CFG.NIGHT - p, '밤이 돼요'] : [6 - p, '날이 밝아요'], mn = Math.max(1, Math.round(nx[0] * 60));
      const cell = (z, i) => { const w = WX[wx(z, n + i)]; return `<span style="flex:1 1 0;min-width:52px;text-align:center;color:${w[2]}"><b style="display:block;font-size:20px;line-height:1.3">${w[1]}</b>${w[0]}<small style="display:block;color:#9AE6FF">${i ? hm(t0 + i * CFG.SLOT * H) : '지금'}</small></span>`; };
      const Z = [my].concat([0, 1, 2, 3, 4, 5].filter(z => z !== my));
      return `<h4>지금은 ${phase(Date.now())} <small style="color:#9AE6FF">${mn >= 60 ? `${Math.floor(mn / 60)}시간 ` : ''}${mn % 60 ? `${mn % 60}분 ` : ''}뒤에 ${nx[1]}</small></h4><p class="sub">밤에는 요괴 기세가 더 빨리 오르고, 일꾼들은 집으로 돌아가요.</p><h4>관상감의 날씨 예보</h4><ul class="rg-list">${Z.map(z => `<li class="rg-row" style="flex-wrap:wrap"><span class="grow" style="flex:1 1 150px"><span class="nm">${ZN[z]}${z === my ? ' <small style="color:#7CF0A0">여기</small>' : ''}</span><span class="ds">${EF[wx(z, n)]}</span></span><span style="display:flex;flex:1 1 230px;font-size:12px">${[0, 1, 2, 3].map(i => cell(z, i)).join('')}</span></li>`).join('')}</ul>`;
    }
    /* ---- 창: 이장 댁의 「마을 사람들」 ---- */
    const who = o => `${o.trait} ${o.name}`, from = (V, o) => (o.home === V.id ? '이 마을에서 나고 자람' : `${vName(o.home)}에서 옴`);
    function folkHtml(V, s) {
      const d = dayN(), vn = VL.VN[V.id], m = mayor(V, s, d), L = seats(V).map(([j]) => { const q = seat(vn, j, d), a = q.now, ex = [q.kid ? `견습 ${q.kid.name}(${q.kid.age}세)` : '', q.old ? `은퇴한 마을 어른 ${q.old.name}(${q.old.age}세)` : ''].filter(Boolean).join(' · '); return row(`<b style="flex:none;width:52px;text-align:center;font-size:17px;color:#FFD23F">${a.age}세</b>`, `${jobName(V, j)} ${who(a)} <small style="color:${a.step === '장인' ? '#FFD23F' : '#7CF0A0'};white-space:nowrap">${a.step}</small>`, from(V, a) + (ex ? ` · ${ex}` : '')); });
      return `<h4>마을 사람들</h4><ul class="rg-list">${row(`<b style="flex:none;width:52px;text-align:center;font-size:17px;color:#FFD23F">${m.age}세</b>`, `이장 ${who(m)} <small style="color:#9AE6FF;white-space:nowrap">${m.mind}</small>`, `${from(V, m)} · 임기 ${m.left}일 남음${m.again ? ' · 두 번째 임기' : ''}`)}${L.join('')}</ul><p class="sub">일꾼은 45세에 장인이 되고 60세에 은퇴해요. 게임 한 해는 실제 90일이에요.</p>`;
    }
    const FN = q => { const V = VL.BY[q.v] || (G.map && G.map.M.kind === 'village' ? G.map.M : VS[0]), vn = VL.VN[V.id] || 0, a = q[2], P = (j, g) => person(vn, j, g).name; return a === 'e' ? [`${jobName(V, q[3])} ${jo(P(q[3], q[4] - 1), '이', '가')} 은퇴하고 ${jo(P(q[3], q[4]), '이', '가')} 뒤를 이었어요`, '새 일꾼이 서툴러 물건이 잠깐 줄어요'] : a === 'm' ? [`${jobName(V, q[3])} ${jo(P(q[3], q[4]), '이', '가')} 장인이 되었어요`, '좋은 물건을 많이 가져왔어요'] : a === 'l' ? [`${jo(P(q[3], q[4] + 1), '이', '가')} ${jobName(V, q[3])}의 견습이 되었어요`, '열여섯 살이에요'] : a === 'w' ? ['마을에 혼인 잔치가 열렸어요', ''] : a === 'b' ? ['아기가 태어났어요', '온 마을이 기뻐해요'] : a === 'k' ? [`왕이 새 이장 ${jo(P(MAYOR, q[3]), '을', '를')} 보냈어요`, ''] : a === 'a' ? [`이장 ${jo(P(MAYOR, q[3]), '이', '가')} 한 번 더 맡았어요`, '마을을 잘 돌본 덕분이에요'] : [`새 이장으로 ${jo(P(MAYOR, q[3]), '이', '가')} 뽑혔어요`, (VLM[q[4]] || '')]; }, VLM = { w: '굶거나 모자란 것이 없게 일터를 돌보겠대요', m: '장사가 잘되는 마을을 만들겠대요', g: '요괴와 도적을 막겠대요', f: '대장간을 키우겠대요' };
    /* ---- 마을에 선 사람: 이름과 나이, 날씨 인사. 밤에는 순라군이 돌고 일꾼은 한 명만 ---- */
    const SAY = { c: ['볕이 좋구려. 일하기 딱 좋은 날이오.'], o: ['구름이 낮게 깔린 걸 보니 비가 오려나.'], r: ['단비가 오시는구먼. 논이 좋아하겠소.'], h: ['비가 이리 퍼부으니 길이 진창이오. 조심하시오.'], s: ['눈길이 미끄러우니 천천히 다니시오.'], f: ['안개가 짙어 앞산이 안 보이는구려.'] };
    const NW = { name: ['순라군', '밤 순찰 도는 도신', '야경꾼'], lines: ['딱, 딱! 불조심하시오.', '밤길에는 요괴가 사나워지니 멀리 가지 마시오.'] };
    function dress(def, V, j) {   // 자리의 사람으로 꾸밈
      const i = JOBS.indexOf(j); if (i < 0) return def; const q = seat(VL.VN[V.id], i, dayN()), a = q.now, L = def.lines.concat(SAY[wxAt(V)]); L.push(a.step === '장인' ? `이 일을 한 지 ${a.age - 20}년째라네. 이제 눈 감고도 하지.` : a.step === '새 일꾼' ? '스승님께 자리를 물려받은 지 얼마 안 되어 아직 서툴다오.' : `올해 ${a.age}이 되었소. ${a.home === V.id ? '이 마을에서 나고 자랐지' : `${vName(a.home)}에서 왔지`}.`); if (q.kid) L.push(`요즘 ${q.kid.name}에게 일을 가르치고 있다네.`);
      return Object.assign(def, { name: `${def.name} ${a.name}`, lines: L });
    }
    function elder(V) { const d = dayN(), vn = VL.VN[V.id], n = FO.natOf(V); for (const [j] of seats(V)) { const o = seat(vn, j, d).old; if (o) { const w = WOMEN.includes(JOBS[j]); return { name: `마을 어른 ${o.name}`, img: w ? ['npc_vil1', 'npc_jp3', 'npc_cn3', 'npc_ju3'][n] : ['npc_vil3', 'npc_jp2', 'npc_cn4', 'npc_ju4'][n], h: 64, color: '#FFE0A0', lines: [`나는 ${jobName(V, j)} 일을 마흔 해나 했다네. 이제는 ${seat(vn, j, d).now.name}에게 맡겼지.`, '젊을 때는 하루에 고개를 셋이나 넘었어.', '나라들이 손을 잡으면 요괴왕도 함부로 못 온다네.'] }; } } return null; }
    return { draw, chip, html, folkHtml, FN, dress, elder, watch: NW, isNight: () => dark(Date.now()) > 0.5, wxAt, skyOn: M => on() && sky(M) };
  }
  window.GoRPGLife = { NM, TR, jobName, CFG, hash, ZONE, ZN, zoneOf, WX, wx, wxNow, slotNo, season, slow, yieldOf, inDay, dark, night, hotK, phase, JOBS, MAYOR, person, seat, seats, off, LEN, mayor, day, engine };
})();
