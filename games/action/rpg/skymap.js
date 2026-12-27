/* 세상 지도: 한반도 · 일본 · 중국 · 세 나라 모두 (선생님 12/26). M 키·작은 지도를 누르면 지나온 곳만 구름이 걷혀 보이고, 모두 지나면 그 나라 전체가 나타남
 *  바탕 그림 = img/sky/korea.webp (실제 지형 높이 자료로 만든 우리나라 땅 · 폭 2100) · 마을·스테이지의 자리 = korea.js · asia.js 의 geo [경도, 위도]
 *  샛길은 가 본 뒤에 그 스테이지 옆의 작은 점으로 보임 */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, BY = {}; D.MAPS.forEach(m => { BY[m.id] = m; });
  const F = '"Jua", "Malgun Gothic", sans-serif';
  /* 지도 장: 한반도 · 일본 · 중국 · 세 나라 모두 (바탕 그림마다 크기와 투영 값 · 그림을 다시 만들면 bg.py 가 알려 주는 값으로) */
  const MER = (n, x0, y0, s) => (lo, la) => { const r = la * Math.PI / 180; return [((lo + 180) / 360 * n - x0) * s, ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n - y0) * s]; };
  const SHEET = {
    kr: { name: '한반도', iw: 2100, ih: 3332, q: MER(131072, 110537, 48037, 1.6644736842 * 2100 / 5060), src: 'korea.webp?v=1' },
    jp: { name: '일본', iw: 2100, ih: 2676, q: MER(32768, 27889, 11670, 1.1425462459194777), src: 'japan.webp?v=1' },
    cn: { name: '중국', iw: 2300, ih: 2307, q: MER(32768, 25686, 11565, 0.8312251535959523), src: 'china.webp?v=1' },
    all: { name: '세 나라', iw: 2300, ih: 1580, q: MER(16384, 12843, 5782, 1.1386138613861385), src: 'asia.webp?v=1' }
  };
  const natOf = m => m.nat || 'kr', V = { x: null, y: 0, z: 1, me: '', pick: '', sh: 'kr' };   // 보고 있는 장·가운데 자리·크기 (창이 다시 그려져도 그대로)
  const SD = window.GoRPGSide;
  const stage = m => m.kind === 'field' && !m.sid;
  const IM = {}; let onload = () => {};
  const img = src => { const o = IM[src] || (IM[src] = Object.assign(new Image(), { onload: () => onload(), src: src })); return o.complete && o.naturalWidth ? o : null; };
  /* 장 하나의 자료: 그 나라의 마을·스테이지 자리와 길 · 다른 나라로 나가는 길은 양쪽 장에 모두 보임 */
  const BUILT = {};
  function sheet(sh) {
    if (BUILT[sh]) return BUILT[sh];
    const S = SHEET[sh], Q = S.q, POS = {}, mine = m => sh === 'all' || natOf(m) === sh;
    D.MAPS.forEach(m => { if (m.geo && !m.sid && mine(m)) POS[m.id] = Q(m.geo[0], m.geo[1]); });
    const ALL = Object.keys(POS), VIL = KR.VIL.filter(mine);   // 나라 밖으로 이어진 곳은 세지 않음
    if (sh !== 'all') KR.ROAD.forEach(r => { const L = [r.a, ...r.st, r.b].filter(Boolean); if (!L.some(id => POS[id]) || !r.nat) return; if (natOf(BY[r.a]) === natOf(BY[r.b] || BY[r.a])) return; L.forEach(id => { const m = BY[id], p = Q(m.geo[0], m.geo[1]); if (!POS[id] && p[0] > 12 && p[1] > 12 && p[0] < S.iw - 12 && p[1] < S.ih - 12) POS[id] = p; }); });
    // 샛길: 부모 스테이지 옆에 부채꼴로
    { const cnt = {}; if (sh === 'kr' || sh === 'all') D.MAPS.forEach(m => { if (!m.sid) return; const pid = 'f' + String(m.sid).split('-')[0], p = POS[pid]; if (!p) return; const i = cnt[pid] = (cnt[pid] || 0) + 1, a = -2.2 + i * 0.75; POS[m.id] = [p[0] + Math.cos(a) * 13, p[1] + Math.sin(a) * 13]; }); }
    // 큰길·가지 길: 마을 → 스테이지들 → 마을
    const EDGE = []; KR.ROAD.forEach(r => { const L = [r.a, ...r.st, r.b].filter(id => id && POS[id]); for (let i = 1; i < L.length; i++) EDGE.push([L[i - 1], L[i], r.main]); }); if (POS.f83 && POS.f85) EDGE.push(['f83', 'f85', false]);
    // 샛길 끝의 숨은 마을: 부모 스테이지와 마을 사이에 샛길 칸을 줄지어 놓음 · 샛길을 걸어 본 뒤에만 보임
    KR.VIL.filter(v => v.sideOf && POS[v.id]).forEach(v => { const pid = 'f' + v.sideOf.split('-')[0], L = D.MAPS.filter(m => m.sid && m.sid.startsWith(v.sideOf + '-')), p = POS[pid], q = POS[v.id]; if (!p || !L.length) return; L.forEach((m, i) => { const t = (i + 1) / (L.length + 1); POS[m.id] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }); const C = [pid, ...L.map(m => m.id), v.id]; for (let i = 1; i < C.length; i++) EDGE.push([C[i - 1], C[i], false, true]); });
    const SG = sh === 'all' ? Object.values(KR.SIGHTS).flat().filter(s => s[3]) : KR.SIGHTS[sh], SIGHT = SG.map(s => ({ n: s[0], p: Q(s[1], s[2]), big: s[3] }));
    return (BUILT[sh] = { sh, name: S.name, IW: S.iw, IH: S.ih, BASE: 'games/action/rpg/img/sky/' + S.src, POS, ALL, EDGE, VIL, VN: VIL.length, SN: ALL.length - VIL.length, SIGHT, fogKey: '', fogCv: null });
  }
  // 던전 자리
  const DG = { [KR.GUK]: '광개토대왕 던전', v4: '탄금대 던전', v6: '진주성 던전', v7: '이순신 장군님 던전', v8: '동래성 던전', v9: '부산왜성 던전' };

  /* 구름: 지나온 곳 둘레만 걷힘. 그림의 1/4 크기로 한 번만 만듦 */
  const hs = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function fog(C, vis) {
    const { ALL, EDGE, POS, VIL, VN } = C, FW = Math.round(C.IW / 4), FH = Math.round(C.IH / 4);
    const seen = ALL.filter(id => vis.has(id)), key = seen.length + '|' + seen[seen.length - 1]; if (key === C.fogKey && C.fogCv) return C.fogCv; C.fogKey = key;
    const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; C.fogCv = cv; if (seen.length >= ALL.length) return cv;   // 모두 지나면 구름이 없음
    const c = cv.getContext('2d'); c.fillStyle = 'rgba(196,222,246,.93)'; c.fillRect(0, 0, FW, FH);
    for (let i = 0; i < 330; i++) { const x = hs(i) * FW, y = hs(i + 999) * FH, r = 22 + hs(i + 77) * 46, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { const g = c.createRadialGradient(x, y, r * 0.45, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    seen.forEach(id => { const p = POS[id]; hole(p[0] / 4, p[1] / 4, BY[id].kind === 'village' ? 40 : 27); });
    EDGE.forEach(([a, b]) => { if (!vis.has(a) || !vis.has(b)) return; const p = POS[a], q = POS[b]; for (let t = 0.25; t < 1; t += 0.25) hole((p[0] + (q[0] - p[0]) * t) / 4, (p[1] + (q[1] - p[1]) * t) / 4, 24); });
    // 마을을 모두 지나면 남은 구름도 옅어짐
    const left = 1 - VIL.filter(v => vis.has(v.id)).length / VN; c.globalCompositeOperation = 'destination-in'; c.fillStyle = `rgba(0,0,0,${(0.35 + 0.65 * Math.min(1, left * 2)).toFixed(2)})`; c.fillRect(0, 0, FW, FH);
    return cv;
  }

  const html = () => '<div class="rg-sky"><div class="rg-skybar"><button type="button" class="rg-mini" data-sky="me">내 위치</button><button type="button" class="rg-mini" data-sky="been">지나온 곳</button><button type="button" class="rg-mini" data-sky="all">전체</button><button type="button" class="rg-mini" data-sky="in" aria-label="크게">＋</button><button type="button" class="rg-mini" data-sky="out" aria-label="작게">－</button><div class="rg-skysh"></div><span></span></div><canvas class="rg-skyv" aria-label="세상 지도"></canvas></div>';
  const title = m => (m.kind === 'village' ? m.name : m.sid ? `샛길 ${m.sid} ${m.name}` : m.kor ? m.name : `${m.no}. ${m.name}`);

  /* panel 안에 지도를 붙임. o = { me: 지금 맵 id, visited, height: () => 쓸 수 있는 높이(px) } */
  function mount(panel, o) {
    const R = panel.querySelector('.rg-sky'); if (!R) return; if (!R.clientWidth) { requestAnimationFrame(() => { if (R.isConnected && R.clientWidth) mount(panel, o); }); return; }   // 창이 막 열리는 중이면 다음 화면에
    const cv = R.querySelector('canvas'), note = R.querySelector('span'), btn = {}; R.querySelectorAll('button').forEach(b => { btn[b.dataset.sky] = b; });
    const vis = new Set(o.visited || []), here = BY[o.me] && (BY[o.me].geo || BY[o.me].sid) ? o.me : ''; if (here) vis.add(here);
    // 나라 단추: 가 본 나라가 둘이 되면 보임 · 처음 열면 지금 있는 나라
    const been = ['kr', 'jp', 'cn'].filter(n => n === 'kr' || KR.VIL.concat(D.MAPS.filter(m => m.nat)).some(m => m.nat === n && vis.has(m.id))), TABS = been.length > 1 ? [...been, 'all'] : [];
    if (V.x == null || V.me !== o.me) V.sh = natOf(BY[here || o.home] || {});
    const C = sheet(V.sh), { POS, ALL, EDGE, VN, SN, SIGHT, IW, IH, BASE } = C, nb = R.querySelector('.rg-skysh'); nb.innerHTML = TABS.map(n => `<button type="button" class="rg-mini${n === V.sh ? ' on' : ''}" data-sh="${n}">${SHEET[n].name}</button>`).join('');
    const me = POS[here] ? here : '', dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(200, cv.clientWidth), H = (h => { note.textContent = '한반도 · 마을 00/00 · 스테이지 000/000 · 들어준 부탁 00/00'; cv.style.height = h + 'px'; return Math.max(150, h - Math.max(0, panel.scrollHeight - panel.clientHeight)); })(Math.round(o.height() - 2)), c = cv.getContext('2d');
    cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const Z0 = Math.min(W / IW, H / IH), Z1 = 2.6, clampZ = z => Math.max(Z0, Math.min(Z1, z)), P = id => { const p = POS[id]; return [(p[0] - V.x) * V.z + W / 2, (p[1] - V.y) * V.z + H / 2]; };
    const fix = () => { V.z = clampZ(V.z); const w = W / V.z / 2, h = H / V.z / 2; V.x = w * 2 >= IW ? IW / 2 : Math.max(w, Math.min(IW - w, V.x)); V.y = h * 2 >= IH ? IH / 2 : Math.max(h, Math.min(IH - h, V.y)); };
    const view = k => {
      V.mode = k;
      if (k === 'all') { V.z = Z0; V.x = IW / 2; V.y = IH / 2; }
      else if (k === 'me') { const p = POS[me || o.home] || POS[(C.VIL.find(v => vis.has(v.id)) || C.VIL[0]).id]; V.z = 1.5; V.x = p[0]; V.y = p[1]; }
      else { let L = ALL.filter(id => vis.has(id)).map(id => POS[id]); if (!L.length) L = [POS[C.VIL[0].id]]; const xs = L.map(p => p[0]), ys = L.map(p => p[1]), a = Math.min(...xs) - 110, b = Math.max(...xs) + 110, d = Math.min(...ys) - 90, e = Math.max(...ys) + 90; V.x = (a + b) / 2; V.y = (d + e) / 2; V.z = Math.min(1.7, W / (b - a), H / (e - d)); }
      fix();
    };
    if (V.x == null || V.me !== o.me) { V.me = o.me; V.pick = ''; V.go = 0; view('been'); } else if (V.go) { V.go = 0; view(V.sh === 'all' ? 'all' : 'been'); } else fix();
    // 바로 다음에 갈 수 있는 곳 (아직 안 가 본 이웃)
    const next = new Set(); EDGE.forEach(([a, b, , sub]) => { if (sub && !(vis.has(a) && BY[b].kind === 'village')) return; if (vis.has(a) && !vis.has(b)) next.add(b); if (vis.has(b) && !vis.has(a)) next.add(a); });
    const seenV = C.VIL.filter(v => vis.has(v.id)).length, seenS = ALL.filter(id => stage(BY[id]) && vis.has(id)).length, done = seenV + seenS >= ALL.length;
    const sq = o.sq || {}, ask = m => (vis.has(m.id) ? SD.at(m) : null), askN = SD.ROUTES.filter(R => sq[R.key]).length, askW = V.sh === 'kr' ? ` · 들어준 부탁 ${askN}/${SD.ROUTES.length}` : '';   // 부탁하는 사람이 있는 곳 (가 본 곳만)
    const askTxt = m => { const R = ask(m); return !R ? '' : ` · ${sq[R.key] ? '✔ 들어준 부탁' : '❗ 부탁'}: ${R.name} (${SD.rwTxt(R.rw, D.ELEM)})`; };
    const say = () => {
      const m = BY[V.pick]; if (!m) { note.textContent = done ? `${C.name}${V.sh === 'cn' || V.sh === 'jp' ? '을' : '를'} 모두 돌아보았어요!${askW}` : `${C.name} · 마을 ${seenV}/${VN} · 스테이지 ${seenS}/${SN}${askW}`; return; }
      if (!vis.has(m.id)) { note.textContent = `아직 가 보지 않은 ${m.kind === 'village' ? '마을' : m.boss ? '보스 스테이지' : '스테이지'} · Lv.${m.kind === 'village' ? KR.lv0(m) : m.rec}`; return; }
      note.textContent = title(m) + (m.kind === 'village' ? (m.big ? ' (큰 도시)' : m.job ? ` · ${m.job} 마을` : '') + (DG[m.id] ? ` · ${DG[m.id]}` : '') : ` · 권장 Lv.${m.rec}${m.boss ? ` · 보스 ${m.mon.name}` : ''}`) + askTxt(m) + (m.tale && !m.sid ? ` · ${m.tale}` : '');
    };
    const draw = () => {
      if (!cv.isConnected) return; const z = V.z; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = done ? '#5B9BC4' : '#DCEBF8'; c.fillRect(0, 0, W, H);
      const x0 = (0 - V.x) * z + W / 2, y0 = (0 - V.y) * z + H / 2, b = img(BASE); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; if (b) c.drawImage(b, x0, y0, IW * z, IH * z);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.drawImage(fog(C, vis), x0, y0, IW * z, IH * z);
      // 그림 옆이 비면 가장자리를 부드럽게
      if (x0 > 0) [[x0, 1], [x0 + IW * z, -1]].forEach(([x, k]) => { const g = c.createLinearGradient(x - k, 0, x + k * 46, 0), rgb = done ? '91,155,196' : '220,235,248'; g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(k > 0 ? x - 1 : x - 46, 0, 47, H); });
      // 길: 지난 길은 굵은 선, 다음 길은 점선
      const w = Math.max(1.2, Math.min(6, 4.2 * z)), far = z < 0.34, dot = Math.max(far ? 1.3 : 2.4, Math.min(8, 6.5 * z)), sea = id => BY[id] && BY[id].ship; c.lineCap = 'round';
      EDGE.forEach(([a, b2, main, sub]) => { const A = vis.has(a), B = vis.has(b2); if (!A && !B || sub && !(A && (B || BY[b2].kind === 'village'))) return; const p = P(a), q = P(b2); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); if (A && B) { c.setLineDash([]); c.lineWidth = w + (z < 0.34 ? 1.2 : 2.5); c.strokeStyle = '#1D2340'; c.stroke(); c.lineWidth = w; c.strokeStyle = sea(a) || sea(b2) ? '#8FE3FF' : sub ? '#C78BFF' : main ? '#FFD23F' : '#FF9F45'; c.stroke(); } else { c.setLineDash([w * 1.4, w * 2.2]); c.lineWidth = w; c.strokeStyle = '#2F6BD8'; c.stroke(); } }); c.setLineDash([]);
      const box = [], hit = r => r[0] < 0 || r[1] < 0 || r[2] > W || r[3] > H || box.some(k => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]);
      // 이름표: 겹치면 아래·위·옆 가운데 빈 자리에, 자리가 없으면 안 적음
      const label = (t, p, r, s, bg, col, must) => { c.font = `${s}px ${F}`; const tw = c.measureText(t).width + s * 0.8, th = s * 1.4, L = [[0, r + th / 2 + 1], [0, -r - th / 2 - 1], [r + tw / 2 + 2, 0], [-r - tw / 2 - 2, 0]]; let k = L.find(([dx, dy]) => !hit([p[0] + dx - tw / 2, p[1] + dy - th / 2, p[0] + dx + tw / 2, p[1] + dy + th / 2])); if (!k) { if (!must) return; k = L[0]; } const x = p[0] + k[0], y = p[1] + k[1]; box.push([x - tw / 2, y - th / 2, x + tw / 2, y + th / 2]); c.fillStyle = bg; c.beginPath(); c.roundRect(x - tw / 2, y - th / 2, tw, th, th / 2); c.fill(); c.fillStyle = col; c.fillText(t, x, y + 0.5); };
      const on = p => p[0] > -40 && p[1] > -40 && p[0] < W + 40 && p[1] < H + 40, tags = [];
      ALL.concat(Object.keys(POS).filter(id => BY[id].sid)).forEach(id => {
        const m = BY[id], been = vis.has(id), nx = next.has(id); if (!been && !nx) return; const p = P(id); if (!on(p)) return; const vil = m.kind === 'village';
        if (m.sid) { if (z < 0.8) return; c.beginPath(); c.arc(p[0], p[1], dot * 0.6, 0, 7); c.fillStyle = '#C78BFF'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1D2340'; c.stroke(); return; }
        const r = vil ? (far ? (m.big ? 4.6 : 2.2) : Math.max(5, Math.min(15, 13 * z)) * (m.big ? 1.2 : m.small ? 0.72 : 1)) : dot;   // 한반도 전체를 볼 때는 큰 도시만 또렷하게 if (vil || z > 0.5) box.push([p[0] - r, p[1] - r, p[0] + r, p[1] + r]);
        c.lineWidth = far ? (m.big ? 1.8 : 0.8) : vil ? 2.5 : 2; c.strokeStyle = '#1D2340';
        if (vil && been) { c.fillStyle = DG[id] ? '#FF6B6B' : m.big ? '#FFD23F' : '#FFFFFF'; c.beginPath(); c.moveTo(p[0], p[1] - r); c.lineTo(p[0] + r, p[1] - r * 0.1); c.lineTo(p[0] + r * 0.7, p[1] - r * 0.1); c.lineTo(p[0] + r * 0.7, p[1] + r * 0.8); c.lineTo(p[0] - r * 0.7, p[1] + r * 0.8); c.lineTo(p[0] - r * 0.7, p[1] - r * 0.1); c.lineTo(p[0] - r, p[1] - r * 0.1); c.closePath(); c.fill(); c.stroke(); }
        else { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = m.boss ? '#FF7A59' : !been ? '#CFE4FF' : m.ship ? '#5FD0FF' : '#FFE45C'; c.fill(); c.stroke(); if (!been && r > 4) { c.font = `${Math.round(r * 1.7)}px ${F}`; c.fillStyle = '#1D4FB8'; c.fillText('?', p[0], p[1] + 0.5); } }
        tags.push([id, m, p, r, been, vil]);
      });
      // 부탁 표시: 빨간 느낌표 = 아직 안 들어준 부탁 · 초록 체크 = 들어준 부탁
      Object.keys(POS).forEach(id => { const m = BY[id], R = ask(m); if (!R || (z < (m.sid ? 0.8 : 0.45) && id !== V.pick)) return; const p = P(id); if (!on(p)) return; const dn = !!sq[R.key], x = p[0] + dot * 0.9, y = p[1] - dot * 0.9 - 3, r = m.sid ? 5 : 6.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = dn ? '#2EB872' : '#FF3B4E'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#FFFFFF'; c.stroke(); c.font = `${Math.round(r * 1.7)}px ${F}`; c.fillStyle = '#FFFFFF'; c.fillText(dn ? '✓' : '!', x, y + 0.5); });
      const sc = t => (t[0] === me ? 0 : t[0] === V.pick ? 1 : t[5] && t[4] ? 2 : t[4] ? 3 : 4); tags.sort((a, b2) => sc(a) - sc(b2));
      tags.forEach(([id, m, p, r, been, vil]) => {
        if (id === me) { c.lineWidth = 3.5; c.strokeStyle = '#FF2F45'; c.beginPath(); c.arc(p[0], p[1], r + 5, 0, 7); c.stroke(); label(`나 · ${m.name}`, p, r + 6, 15, '#FF2F45', '#FFFFFF', true); return; }
        if (!been) { if (z >= 0.5) label(`${m.boss ? '보스 ' : ''}Lv.${vil ? KR.lv0(m) : m.rec}`, p, r, 11, m.boss ? '#D63A2A' : '#2F6BD8', '#FFFFFF'); return; }
        if (vil) { if ((m.small && z < 0.55 || far && !m.big) && id !== V.pick) return; label(m.name + (DG[id] && z > 0.75 ? ` · ${DG[id]}` : ''), p, r, (z > 0.6 ? 15 : 12) - (m.small ? 2 : 0), m.small ? '#FFF1B8' : '#FFD23F', '#1D2340'); } else if (z > 0.75 || id === V.pick) label((m.boss ? '보스 · ' : '') + (z > 1.1 || id === V.pick ? `${title(m)} Lv.${m.rec}` : title(m)), p, r, 12, m.boss ? '#D63A2A' : '#1D2340', m.boss ? '#FFFFFF' : '#FFF6C2');
      });
      // 산·섬 이름: 그 근처를 지나야 보임
      const seen = ALL.filter(id => vis.has(id)); SIGHT.forEach(s => {
        if (!s.big && z < 0.4 || !seen.some(id => Math.hypot(POS[id][0] - s.p[0], POS[id][1] - s.p[1]) < 150)) return; const p = [(s.p[0] - V.x) * z + W / 2, (s.p[1] - V.y) * z + H / 2], q = s.big ? 9 : 7; if (!on(p)) return;
        c.beginPath(); c.moveTo(p[0], p[1] - q); c.lineTo(p[0] + q, p[1] + q * 0.7); c.lineTo(p[0] - q, p[1] + q * 0.7); c.closePath(); c.fillStyle = '#2E7D4F'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#FFFFFF'; c.stroke(); label(s.n, p, q, s.big ? 13 : 12, '#1F6B3E', '#F4FFE9');
      });
      ['me', 'been', 'all'].forEach(k => btn[k].classList.toggle('on', V.mode === k)); cv.style.cursor = 'grab'; say();
    };
    onload = draw; draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    // 창 크기가 바뀌면(휴대폰 돌리기 등) 새 크기로 다시 붙임
    const h1 = o.height(), re = () => { if (!R.isConnected) { window.removeEventListener('resize', re); return; } if (!cv.clientWidth || (Math.abs(cv.clientWidth - W) < 2 && Math.abs(o.height() - h1) < 2)) return; window.removeEventListener('resize', re); const n = R.cloneNode(true); R.replaceWith(n); mount(panel, o); }; window.addEventListener('resize', re);
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const zoom = (f, x, y) => { const z = V.z, wx = V.x + (x - W / 2) / z, wy = V.y + (y - H / 2) / z; V.z = clampZ(z * f); V.x = wx - (x - W / 2) / V.z; V.y = wy - (y - H / 2) / V.z; V.mode = ''; fix(); draw(); };
    // 끌기 · 두 손가락 확대 · 누르면 그곳의 이야기
    const pt = new Map(); let mv = 0;
    cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!pt.size) mv = 0; pt.set(e.pointerId, at(e)); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* noop */ } });
    cv.addEventListener('pointermove', e => {
      const a = pt.get(e.pointerId); if (!a) return; const b = at(e), k = [...pt.keys()].find(i => i !== e.pointerId), q = pt.get(k); pt.set(e.pointerId, b); mv += Math.hypot(b[0] - a[0], b[1] - a[1]); if (mv < 6) return;
      if (q) { const d0 = Math.hypot(a[0] - q[0], a[1] - q[1]), d1 = Math.hypot(b[0] - q[0], b[1] - q[1]); if (d0 > 8) zoom(d1 / d0, (b[0] + q[0]) / 2, (b[1] + q[1]) / 2); return; }
      V.x -= (b[0] - a[0]) / V.z; V.y -= (b[1] - a[1]) / V.z; V.mode = ''; fix(); draw();
    });
    const up = e => { const a = pt.get(e.pointerId); pt.delete(e.pointerId); if (!a || pt.size || mv >= 6 || e.type === 'pointercancel') return; let best = '', bd = 26; Object.keys(POS).forEach(id => { if (!vis.has(id) && !next.has(id)) return; const p = P(id), d = Math.hypot(p[0] - a[0], p[1] - a[1]) + (BY[id].sid ? 4 : 0); if (d < bd) { bd = d; best = id; } }); V.pick = best; draw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = at(e); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, p[0], p[1]); }, { passive: false });
    nb.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { window.removeEventListener('resize', re); V.sh = b.dataset.sh; V.pick = ''; V.me = o.me; const n = R.cloneNode(true); R.replaceWith(n); V.go = 1; mount(panel, o); }));
    ['me', 'been', 'all'].forEach(k => btn[k].addEventListener('click', () => { if (k === 'me' && !me && here) { const n = R.cloneNode(true); window.removeEventListener('resize', re); R.replaceWith(n); V.x = null; mount(panel, o); return; } V.pick = ''; view(k); draw(); })); btn.in.addEventListener('click', () => zoom(1.35, W / 2, H / 2)); btn.out.addEventListener('click', () => zoom(1 / 1.35, W / 2, H / 2));
  }
  window.GoRPGSky = { sheet, html, mount, reset: () => { V.x = null; } };
})();
