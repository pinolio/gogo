/* 세상 지도: 한반도·일본·중국이 한 장 (12/28 선생님: 나라 탭 없앰 · 처음에는 전체, ＋/－·확대로 내 위치를 찾음). M 키·작은 지도를 누르면 열림
 *  좌표 = 세 나라 장(asia.webp) 픽셀 · 확대하면 나라마다 또렷한 그림(*_in.webp, 가장자리가 투명)을 그 위에 겹침
 *  보이는 것 = 내가 지나간 스테이지와 마을 · 거기에 이어진 길 · 큰 도시(안 가 본 곳도). 구름은 없음 (선생님 12/27 13:03)
 *  산·강·바다·섬 이름 = mapname.js (선생님 12/27 13:13) · 독도는 늘 보임
 *  바탕 그림 = img/sky/korea.webp (실제 지형 높이 자료로 만든 우리나라 땅 · 폭 2100) · 마을·스테이지의 자리 = korea.js · asia.js 의 geo [경도, 위도]
 *  샛길은 가 본 뒤에 그 스테이지 옆의 작은 점으로 보임 */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, BY = {}; D.MAPS.forEach(m => { BY[m.id] = m; }); D.heal(BY);
  const F = '"Jua", "Malgun Gothic", sans-serif';
  /* 지도 장: 한반도 · 일본 · 중국 · 세 나라 모두 (바탕 그림마다 크기와 투영 값 · 그림을 다시 만들면 bg.py 가 알려 주는 값으로) */
  const MER = (n, x0, y0, s) => (lo, la) => { const r = la * Math.PI / 180; return [((lo + 180) / 360 * n - x0) * s, ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n - y0) * s]; };
  const SHEET = {
    kr: { name: '한반도', iw: 2100, ih: 3332, q: MER(131072, 110537, 48037, 1.6644736842 * 2100 / 5060), src: 'korea_in.webp?v=1' },
    jp: { name: '일본', iw: 2100, ih: 2676, q: MER(32768, 27889, 11670, 1.1425462459194777), src: 'japan_in.webp?v=1' },
    cn: { name: '명나라와 건주여진', iw: 2700, ih: 2366, q: MER(32768, 24812, 11565, 0.7415545179895633), src: 'china_in.webp?v=2' },
    all: { name: '네 나라', iw: 2700, ih: 1754, q: MER(16384, 12406, 5782, 1.098901098901099), src: 'asia.webp?v=2' }
  };
  const natOf = m => m.nat || 'kr', V = { x: null, y: 0, z: 1, me: '', pick: '' }, U = 3.2;   // 보고 있는 장·가운데 자리·크기 (창이 다시 그려져도 그대로)
  const SD = window.GoRPGSide;
  const stage = m => m.kind === 'field' && !m.sid;
  const IM = {}; let onload = () => {};
  const img = src => { const o = IM[src] || (IM[src] = Object.assign(new Image(), { onload: () => onload(), src: src })); return o.complete && o.naturalWidth ? o : null; };
  /* 장 하나의 자료: 그 나라의 마을·스테이지 자리와 길 · 다른 나라로 나가는 길은 양쪽 장에 모두 보임 */
  const BUILT = {}, NMS = window.GoRPGNames;
  // 이 장에 적을 이름 (세 나라 장 = 큰 이름만, 같은 이름은 한 번)
  function names(sh, S) {
    const out = [], seen = new Set(); (sh === 'all' ? ['kr', 'jp', 'cn'] : [sh]).forEach(k => Object.entries(NMS.NAMES[k]).forEach(([kind, L]) => L.forEach(([n, lo, la, big]) => {
      if (seen.has(kind + n)) return; const p = S.q(lo, la); if (p[0] < 8 || p[1] < 8 || p[0] > S.iw - 8 || p[1] > S.ih - 8) return; seen.add(kind + n); out.push({ n, kind, p, big: !!big, dok: n === '독도' });
    })));
    const o = { isle: 1, sea: 2, land: 3, mount: 4, river: 5, lake: 6 }; return out.sort((a, b) => b.dok - a.dok || b.big - a.big || o[a.kind] - o[b.kind]);
  }
  function sheet(sh) {
    if (BUILT[sh]) return BUILT[sh];
    const S = SHEET[sh], Q = S.q, POS = {}, mine = m => sh === 'all' || natOf(m) === sh;
    D.MAPS.forEach(m => { if (m.geo && !m.sid && mine(m)) POS[m.id] = Q(m.geo[0], m.geo[1]); });
    const ALL = Object.keys(POS), VIL = KR.VIL.filter(mine);   // 나라 밖으로 이어진 곳은 세지 않음
    // 샛길: 부모 스테이지 옆에 부채꼴로
    { const cnt = {}; if (sh === 'kr' || sh === 'all') D.MAPS.forEach(m => { if (!m.sid) return; const pid = D.sid('f' + String(m.sid).split('-')[0]), p = POS[pid]; if (!p) return; const i = cnt[pid] = (cnt[pid] || 0) + 1, a = -2.2 + i * 0.75; POS[m.id] = [p[0] + Math.cos(a) * 3.4, p[1] + Math.sin(a) * 3.4]; }); }
    // 큰길·가지 길: 마을 → 스테이지들 → 마을
    const EDGE = []; KR.ROAD.forEach(r => { const L = [r.a, ...r.st, r.b].filter(id => id && POS[id]); for (let i = 1; i < L.length; i++) EDGE.push([L[i - 1], L[i], r.main]); }); { const a = D.sid('f83'), b = D.sid('f85'); if (POS[a] && POS[b] && a !== b) EDGE.push([a, b, false]); }
    // 샛길 끝의 숨은 마을: 부모 스테이지와 마을 사이에 샛길 칸을 줄지어 놓음 · 샛길을 걸어 본 뒤에만 보임
    KR.VIL.filter(v => v.sideOf && POS[v.id]).forEach(v => { const pid = D.sid('f' + v.sideOf.split('-')[0]), L = D.MAPS.filter(m => m.sid && m.sid.startsWith(v.sideOf + '-')), p = POS[pid], q = POS[v.id]; if (!p || !L.length) return; L.forEach((m, i) => { const t = (i + 1) / (L.length + 1); POS[m.id] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }); const C = [pid, ...L.map(m => m.id), v.id]; for (let i = 1; i < C.length; i++) EDGE.push([C[i - 1], C[i], false, true]); });
    return (BUILT[sh] = { sh, name: S.name, IW: S.iw, IH: S.ih, BASE: 'games/action/rpg/img/sky/' + S.src, POS, ALL, EDGE, VIL, VN: VIL.length, SN: ALL.length - VIL.length, NM: names(sh, S), RV: Object.values(NMS.RIVER).flat().map(L => { const o = []; for (let i = 0; i < L.length; i += 2) o.push(Q(L[i], L[i + 1])); return o; }) });
  }
  // 나라마다 또렷한 그림을 세 나라 장의 어디에 놓을지 (모두 같은 투영이라 두 끝점만 맞추면 됨)
  const INS = ['cn', 'jp', 'kr'].map(k => { const S = SHEET[k], A = SHEET.all, [ax, ay] = S.q(120, 40), [bx, by] = S.q(130, 30), p = A.q(120, 40), q = A.q(130, 30), f = (q[0] - p[0]) / (bx - ax), g = (q[1] - p[1]) / (by - ay); return { src: 'games/action/rpg/img/sky/' + S.src, x: p[0] - ax * f, y: p[1] - ay * g, w: S.iw * f, h: S.ih * g }; });
  // 던전 자리
  const DG = { [KR.GUK]: '광개토대왕 던전', v4: '탄금대 던전', v6: '진주성 던전', v7: '이순신 장군님 던전', v8: '동래성 던전', [KR.KYO]: '교토 던전' }; D.ND_KEYS.forEach(k => { DG[D.ND[k].home] = D.ND[k].name; });

  const html = () => '<div class="rg-sky"><div class="rg-skybar"><button type="button" class="rg-mini" data-sky="me">내 위치</button><button type="button" class="rg-mini" data-sky="been">지나온 곳</button><button type="button" class="rg-mini" data-sky="all">전체</button><button type="button" class="rg-mini" data-sky="in" aria-label="크게">＋</button><button type="button" class="rg-mini" data-sky="out" aria-label="작게">－</button><button type="button" class="rg-mini" data-sky="safe">길 안전</button><span></span></div><canvas class="rg-skyv" aria-label="세상 지도"></canvas></div>';
  const title = m => (m.kind === 'village' ? m.name : m.sid ? `샛길 ${m.sid} ${m.name}` : m.kor ? m.name : `${D.noTxt(m)}. ${m.name}`);

  /* panel 안에 지도를 붙임. o = { me: 지금 맵 id, visited, height: () => 쓸 수 있는 높이(px) } */
  function mount(panel, o) {
    const R = panel.querySelector('.rg-sky'); if (!R) return; if (!R.clientWidth) { requestAnimationFrame(() => { if (R.isConnected && R.clientWidth) mount(panel, o); }); return; }   // 창이 막 열리는 중이면 다음 화면에
    const cv = R.querySelector('canvas'), note = R.querySelector('span'), btn = {}; R.querySelectorAll('button').forEach(b => { btn[b.dataset.sky] = b; });
    const vis = new Set((o.visited || []).map(D.sid)), here = BY[o.me] && (BY[o.me].geo || BY[o.me].sid) ? o.me : ''; if (here) vis.add(here);
    const C = sheet('all'), { POS, ALL, EDGE, VN, SN, NM, RV, IW, IH, BASE } = C;
    const me = POS[here] ? here : '', dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(200, cv.clientWidth), H = (h => { note.textContent = '네 나라 · 마을 000/000 · 스테이지 000/000 · 들어준 부탁 00/00'; cv.style.height = h + 'px'; return Math.max(150, h - Math.max(0, panel.scrollHeight - panel.clientHeight)); })(Math.round(o.height() - 2)), c = cv.getContext('2d');
    cv.style.height = H + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const Z0 = Math.min(W / IW, H / IH), Z1 = 11, clampZ = z => Math.max(Z0, Math.min(Z1, z)), P = id => { const p = POS[id]; return [(p[0] - V.x) * V.z + W / 2, (p[1] - V.y) * V.z + H / 2]; };
    const fix = () => { V.z = clampZ(V.z); const w = W / V.z / 2, h = H / V.z / 2; V.x = w * 2 >= IW ? IW / 2 : Math.max(w, Math.min(IW - w, V.x)); V.y = h * 2 >= IH ? IH / 2 : Math.max(h, Math.min(IH - h, V.y)); };
    const view = k => {
      V.mode = k;
      if (k === 'all') { V.z = Z0; V.x = IW / 2; V.y = IH / 2; }
      else if (k === 'me') { const p = POS[me || o.home] || POS[(C.VIL.find(v => vis.has(v.id)) || C.VIL[0]).id]; V.z = 5.2; V.x = p[0]; V.y = p[1]; }
      else { let L = ALL.filter(id => vis.has(id)).map(id => POS[id]); if (!L.length) L = [POS[C.VIL[0].id]]; const xs = L.map(p => p[0]), ys = L.map(p => p[1]), a = Math.min(...xs) - 34, b = Math.max(...xs) + 34, d = Math.min(...ys) - 28, e = Math.max(...ys) + 28; V.x = (a + b) / 2; V.y = (d + e) / 2; V.z = Math.min(5.5, W / (b - a), H / (e - d)); }
      fix();
    };
    if (V.x == null || V.me !== o.me) { V.me = o.me; V.pick = ''; view('all'); } else fix();
    // 바로 다음에 갈 수 있는 곳 (아직 안 가 본 이웃)
    const next = new Set(); EDGE.forEach(([a, b, , sub]) => { if (sub && !(vis.has(a) && BY[b].kind === 'village')) return; if (vis.has(a) && !vis.has(b)) next.add(b); if (vis.has(b) && !vis.has(a)) next.add(a); });
    const seenV = C.VIL.filter(v => vis.has(v.id)).length, seenS = ALL.filter(id => stage(BY[id]) && vis.has(id)).length, done = seenV + seenS >= ALL.length;
    const sq = o.sq || {}, ask = m => (vis.has(m.id) ? SD.at(m) : null), askN = SD.ROUTES.filter(R => sq[R.key]).length, askW = ` · 들어준 부탁 ${askN}/${SD.ROUTES.length}`;   // 부탁하는 사람이 있는 곳 (가 본 곳만)
    const askTxt = m => { const R = ask(m); return !R ? '' : ` · ${sq[R.key] ? '✔ 들어준 부탁' : '❗ 부탁'}: ${R.name} (${SD.rwTxt(R.rw, D.ELEM)})`; };
    // 마을 = 특별한 채집물, 스테이지 = 지역 특산 (region.js)
    const ecoTxt = m => { const G = window.GoRPGRegion; if (m.kind === 'village') return ` · 특별한 채집물 ${window.GoRPGMarket.reps(m).map(q => D.ITEMS['m_' + q].name).join(', ')}`; const L = G.matsOf(m); return L.length ? ` · ${G.TR[G.traitOf(m)].name} · 특산 ${L.map(k => D.ITEMS['m_' + k].name).join(', ')}${window.GoRPGGather.placeTxt(m)}` : ''; };
    const say = () => {
      const m = BY[V.pick]; if (V.safe && WD) { const h = m ? WD.hotAt(m.id) : null; if (h != null) { note.textContent = `${title(m)} · 이 길의 요괴 기세 ${h} (${WD.hotOf(h)[1]})${WD.onRoad(WD.W().o, window.GoRPGGuild.RS[m.id]) ? ' · 토벌령이 내린 길' : ''}`; return; } if (!m) { note.textContent = WD.W().hot ? '초록 평온 · 노랑 술렁임 · 주황 위험 · 빨강 습격 · 깃발 토=토벌령, 공=공사, 잔=잔치, 침=요괴왕의 침공, 전=나라 전쟁, 보라색 균열 발생=차원의 균열이 열린 곳' : '길 소식을 받고 있어요…'; return; } }
      if (!m) { note.textContent = done ? `${C.name}를 모두 돌아보았어요!${askW}` : `${C.name} · 마을 ${seenV}/${VN} · 스테이지 ${seenS}/${SN}${askW}`; return; }
      if (!vis.has(m.id) && m.big) { note.textContent = `${m.name} (큰 도시) · 아직 가 보지 않았어요 · Lv.${KR.lv0(m)}`; return; }
      if (!vis.has(m.id)) { note.textContent = `아직 가 보지 않은 ${m.kind === 'village' ? '마을' : m.boss || m.lair ? '보스 스테이지' : '스테이지'} · Lv.${m.kind === 'village' ? KR.lv0(m) : m.rec}`; return; }
      note.textContent = title(m) + (m.kind === 'village' ? (m.big ? ' (큰 도시)' : m.job ? ` · ${m.job} 마을` : '') + (m.noForge ? ' · 대장간 없음' : ' · 대장간 있음') + (DG[m.id] ? ` · ${DG[m.id]}` : '') : ` · 권장 Lv.${D.lvTxt(m)}${D.bossOf(m).length ? ` · 보스 ${D.bossOf(m).join(', ')}` : ''}`) + ecoTxt(m) + askTxt(m) + (m.tale && !m.sid ? ` · ${m.tale}` : '');
    };
    // 길 안전: 요괴 기세에 따라 길 색을 바꾸고 달리는 상단 마차를 보여 줌 (guildui.js)
    const WD = o.world, hotCol = (a, b) => { const h = WD.hotAt(a) != null ? WD.hotAt(a) : WD.hotAt(b); return h == null ? '#8FE3FF' : WD.hotOf(h)[2]; };
    // 왕의 명령: 토벌령이 내린 길은 붉은 깃발, 공사하는 마을은 초록 깃발, 잔치는 노란 깃발
    const flag = (x, y, col, t) => { const r = V.z / U < 0.34 ? 0.7 : 1; c.font = `${Math.round(11 * r)}px ${F}`; const fw = t.length > 1 ? c.measureText(t).width + 9 * r : 20 * r; c.lineWidth = 2; c.strokeStyle = '#1D2340'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 24 * r); c.stroke(); c.fillStyle = col; c.beginPath(); c.roundRect(x, y - 26 * r, fw, 15 * r, 3); c.fill(); c.stroke(); c.font = `${Math.round(11 * r)}px ${F}`; c.fillStyle = '#1D2340'; c.fillText(t, x + fw / 2, y - 18 * r); };
    const marks = () => { const now = Date.now(), VL = window.GoRPGVillage, KG = window.GoRPGKing; { const I = window.GoRPGDemon.now(WD.W().dm); if (I && POS[I.v]) { const p = P(I.v); flag(p[0] - 12, p[1] - 12, '#FF6B6B', '침'); } } ((WD.W().rf || {}).raid || []).forEach(I => { if (I.ok != null || I.till <= now) return; const at = POS[I.st] && vis.has(I.st) ? I.st : I.v; if (!POS[at]) return; const p = P(at); flag(p[0] - 6, p[1] - 8, I.k === 'r' ? '#D9A8FF' : '#FF9A5A', I.k === 'r' ? window.GoRPGRift.big(I) ? '큰 균열 발생' : '균열 발생' : '전'); }); (WD.W().o || []).forEach(o => { if (o.till <= now) return; if (o.k === 'H') { const S = VL.stages(o.a, o.b).filter(id => POS[id] && vis.has(id)); if (S.length) { const p = P(S[S.length >> 1]); flag(p[0], p[1] - 4, '#FF8A7A', '토'); } } else if ((KG.WORKS[o.k] || o.k === 'F' || o.k === 'f') && POS[o.a] && vis.has(o.a)) { const p = P(o.a); const j = o.k === 'F' || o.k === 'f'; flag(p[0] + (j ? -30 : 9), p[1] - 9, j ? '#FFD23F' : '#7CF0A0', j ? '잔' : '공'); } }); };
    const carts = () => { const VL = window.GoRPGVillage, GL = window.GoRPGGuild.LIST, now = Date.now(); (WD.W().car || []).forEach(([, g, src, to, , , dep, arr]) => { if (arr <= now) return; const S = [src, ...VL.stages(src, to), to].filter(id => POS[id]); if (S.length < 2) return; const x = Math.min(0.999, Math.max(0, (now - dep) / (arr - dep))) * (S.length - 1), i = Math.floor(x); if (!vis.has(S[i]) && !vis.has(S[i + 1])) return; const p = P(S[i]), q = P(S[i + 1]), f = x - i, X = p[0] + (q[0] - p[0]) * f, Y = p[1] + (q[1] - p[1]) * f, r = V.z / U < 0.34 ? 4 : 7; c.beginPath(); c.roundRect(X - r * 1.3, Y - r, r * 2.6, r * 1.5, 2); c.fillStyle = GL[g].color; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1D2340'; c.stroke(); [-0.7, 0.7].forEach(k => { c.beginPath(); c.arc(X + k * r, Y + r * 0.7, r * 0.42, 0, 7); c.fillStyle = '#FFFFFF'; c.fill(); c.stroke(); }); }); };
    const draw = () => {
      if (!cv.isConnected) return; const z = V.z, u = z / U; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#5B9BC4'; c.fillRect(0, 0, W, H);
      const x0 = (0 - V.x) * z + W / 2, y0 = (0 - V.y) * z + H / 2, b = img(BASE); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; if (b) c.drawImage(b, x0, y0, IW * z, IH * z);
      if (u > 0.3) INS.forEach(q => { const X = x0 + q.x * z, Y = y0 + q.y * z, w1 = q.w * z, h1 = q.h * z; if (X > W || Y > H || X + w1 < 0 || Y + h1 < 0) return; const g = img(q.src); if (!g) return; c.globalAlpha = Math.min(1, (u - 0.3) * 5); c.drawImage(g, X, Y, w1, h1); c.globalAlpha = 1; });
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      // 그림 옆이 비면 가장자리를 부드럽게
      if (x0 > 0) [[x0, 1], [x0 + IW * z, -1]].forEach(([x, k]) => { const g = c.createLinearGradient(x - k, 0, x + k * 46, 0), rgb = '91,155,196'; g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(k > 0 ? x - 1 : x - 46, 0, 47, H); });
      // 강 줄기 (한반도·일본)
      if (RV.length && u > 0.2) { c.lineCap = 'round'; const T = p => [(p[0] - V.x) * z + W / 2, (p[1] - V.y) * z + H / 2]; [[Math.max(1.8, 5 * u), 'rgba(29,80,140,.55)'], [Math.max(1.1, 3.4 * u), '#63C3F2']].forEach(([lw, col]) => { c.lineWidth = lw; c.strokeStyle = col; RV.forEach(L => { c.beginPath(); L.forEach((p, i) => { const q = T(p); if (!i) c.moveTo(q[0], q[1]); else if (i === L.length - 1) c.lineTo(q[0], q[1]); else { const n = T(L[i + 1]); c.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); } }); c.stroke(); }); }); }
      // 길: 지난 길은 굵은 선, 다음 길은 점선
      const w = Math.max(2.2, Math.min(6, 4.2 * u)), far = u < 0.34, dot = Math.max(far ? 1.7 : 2.6, Math.min(8, 6.5 * u)), sea = id => BY[id] && BY[id].ship; c.lineCap = 'round';
      EDGE.forEach(([a, b2, main, sub]) => { const A = vis.has(a), B = vis.has(b2); if (!A && !B || sub && !(A && (B || BY[b2].kind === 'village'))) return; const p = P(a), q = P(b2); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); if (A && B) { c.setLineDash([]); c.lineWidth = w + (far ? 1.6 : 2.5); c.strokeStyle = '#1D2340'; c.stroke(); c.lineWidth = w; c.strokeStyle = V.safe && WD && WD.W().hot ? hotCol(a, b2) : sea(a) || sea(b2) ? '#8FE3FF' : sub ? '#C78BFF' : main ? '#FFD23F' : '#FF9F45'; c.stroke(); } else { c.setLineDash([w * 1.4, w * 2.2]); c.lineWidth = w; c.strokeStyle = '#2F6BD8'; c.stroke(); } }); c.setLineDash([]);
      if (V.safe && WD) carts();
      const box = [], hit = r => r[0] < 0 || r[1] < 0 || r[2] > W || r[3] > H || box.some(k => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]);
      // 이름표: 겹치면 아래·위·옆 가운데 빈 자리에, 자리가 없으면 안 적음
      const label = (t, p, r, s, bg, col, must) => { c.font = `${s}px ${F}`; const tw = c.measureText(t).width + s * 0.8, th = s * 1.4, L = [[0, r + th / 2 + 1], [0, -r - th / 2 - 1], [r + tw / 2 + 2, 0], [-r - tw / 2 - 2, 0]]; let k = L.find(([dx, dy]) => !hit([p[0] + dx - tw / 2, p[1] + dy - th / 2, p[0] + dx + tw / 2, p[1] + dy + th / 2])); if (!k) { if (!must) return; k = L[0]; } const x = p[0] + k[0], y = p[1] + k[1]; box.push([x - tw / 2, y - th / 2, x + tw / 2, y + th / 2]); c.fillStyle = bg; c.beginPath(); c.roundRect(x - tw / 2, y - th / 2, tw, th, th / 2); c.fill(); c.fillStyle = col; c.fillText(t, x, y + 0.5); };
      const on = p => p[0] > -40 && p[1] > -40 && p[0] < W + 40 && p[1] < H + 40, tags = [];
      ALL.concat(Object.keys(POS).filter(id => BY[id].sid)).forEach(id => {
        const m = BY[id], been = vis.has(id); if (!been && !m.big && id !== V.pick) return; const p = P(id); if (!on(p)) return; const vil = m.kind === 'village';
        if (m.sid) { if (u < 0.8) return; c.beginPath(); c.arc(p[0], p[1], dot * 0.6, 0, 7); c.fillStyle = '#C78BFF'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1D2340'; c.stroke(); return; }
        const r = vil ? (far ? (m.big ? 4.6 : 2.2) : Math.max(5, Math.min(15, 13 * u)) * (m.big ? 1.2 : m.small ? 0.72 : 1)) : dot;   // 한반도 전체를 볼 때는 큰 도시만 또렷하게
        if (vil && m.big) box.push([p[0] - r, p[1] - r, p[0] + r, p[1] + r]);
        c.lineWidth = far ? (m.big ? 1.8 : 0.8) : vil ? 2.5 : 2; c.strokeStyle = '#1D2340';
        if (vil && (been || m.big)) { c.fillStyle = !been ? '#BFE0FF' : DG[id] ? '#FF6B6B' : m.big ? '#FFD23F' : '#FFFFFF'; c.beginPath(); c.moveTo(p[0], p[1] - r); c.lineTo(p[0] + r, p[1] - r * 0.1); c.lineTo(p[0] + r * 0.7, p[1] - r * 0.1); c.lineTo(p[0] + r * 0.7, p[1] + r * 0.8); c.lineTo(p[0] - r * 0.7, p[1] + r * 0.8); c.lineTo(p[0] - r * 0.7, p[1] - r * 0.1); c.lineTo(p[0] - r, p[1] - r * 0.1); c.closePath(); c.fill(); c.stroke(); }
        else { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = m.boss || m.lair ? '#FF7A59' : !been ? '#CFE4FF' : m.ship ? '#5FD0FF' : '#FFE45C'; c.fill(); c.stroke(); if (!been && r > 4) { c.font = `${Math.round(r * 1.7)}px ${F}`; c.fillStyle = '#1D4FB8'; c.fillText('?', p[0], p[1] + 0.5); } }
        tags.push([id, m, p, r, been, vil]);
      });
      // 부탁 표시: 빨간 느낌표 = 아직 안 들어준 부탁 · 초록 체크 = 들어준 부탁
      Object.keys(POS).forEach(id => { const m = BY[id], R = ask(m); if (!R || (u < (m.sid ? 0.8 : 0.45) && id !== V.pick)) return; const p = P(id); if (!on(p)) return; const dn = !!sq[R.key], x = p[0] + dot * 0.9, y = p[1] - dot * 0.9 - 3, r = m.sid ? 5 : 6.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = dn ? '#2EB872' : '#FF3B4E'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#FFFFFF'; c.stroke(); c.font = `${Math.round(r * 1.7)}px ${F}`; c.fillStyle = '#FFFFFF'; c.fillText(dn ? '✓' : '!', x, y + 0.5); });
      const sc = t => (t[0] === me ? 0 : t[0] === V.pick ? 1 : t[1].big ? (t[4] ? 2 : 3) : t[5] ? 4 : 5); tags.sort((a, b2) => sc(a) - sc(b2));
      const tagOf = ([id, m, p, r, been, vil]) => {
        if (id === me) { c.lineWidth = 3.5; c.strokeStyle = '#FF2F45'; c.beginPath(); c.arc(p[0], p[1], r + 5, 0, 7); c.stroke(); label(`나 · ${m.name}`, p, r + 6, 15, '#FF2F45', '#FFFFFF', true); return; }
        if (!been && m.big) { label(m.name, p, r, u > 0.6 ? 14 : 12, '#E3F1FF', '#1D4FB8'); return; }
        if (!been) { label(`${m.boss || m.lair ? '보스 ' : ''}Lv.${vil ? KR.lv0(m) : m.rec}`, p, r, 11, m.boss || m.lair ? '#D63A2A' : '#2F6BD8', '#FFFFFF'); return; }
        if (vil) { if ((m.small && u < 0.55 || far && !m.big) && id !== V.pick) return; label(m.name + (DG[id] && u > 0.75 ? ` · ${DG[id]}` : ''), p, r, (u > 0.6 ? 15 : 12) - (m.small ? 2 : 0), m.small ? '#FFF1B8' : '#FFD23F', '#1D2340'); } else if (u > 0.75 || id === V.pick) label((m.boss || m.lair || m.lairs ? '보스 · ' : '') + (u > 1.1 || id === V.pick ? `${title(m)} Lv.${D.lvTxt(m)}` : title(m)), p, r, 12, m.boss || m.lair || m.lairs ? '#D63A2A' : '#1D2340', m.boss || m.lair || m.lairs ? '#FFFFFF' : '#FFF6C2');
      };
      /* 산·강·바다·섬 이름: 큰 도시 다음에 자리를 잡고, 겹치면 적지 않음 (독도만은 꼭) · 산 = 초록 세모, 섬 = 점, 강·바다 = 테두리 글씨 */
      const TXT = { sea: ['#E6F7FF', '#1B5E96', 15], isle: ['#FFFFFF', '#1D2340', 12], land: ['#FFF6C2', '#4A3A12', 14], river: ['#D9F3FF', '#175C9A', 12], lake: ['#D9F3FF', '#175C9A', 11] };
      const word = (t, p, dy, kind, k) => { const [col, line, s0] = TXT[kind], fs = s0 + k; c.font = `${fs}px ${F}`; const gap = kind === 'sea' ? fs * 0.5 : 0, tw = c.measureText(t).width + gap * (t.length - 1), L = dy ? [[0, dy + fs / 2], [0, -dy - fs / 2], [dy + tw / 2 + 2, 0], [-dy - tw / 2 - 2, 0]] : [[0, 0], [0, fs * 1.3], [0, -fs * 1.3], ...(kind === 'sea' ? [[-tw * 0.7, 0], [tw * 0.7, 0], [0, fs * 2.8], [0, -fs * 2.8], [-tw * 0.7, fs * 2.8], [tw * 0.7, -fs * 2.8]] : [[tw * 0.8, 0], [-tw * 0.8, 0], [tw * 0.7, fs * 1.4], [-tw * 0.7, fs * 1.4], [tw * 0.7, -fs * 1.4], [-tw * 0.7, -fs * 1.4]])]; const q = L.find(([a, b2]) => !hit([p[0] + a - tw / 2 - 2, p[1] + b2 - fs / 2, p[0] + a + tw / 2 + 2, p[1] + b2 + fs / 2])); if (!q) return false; const x = p[0] + q[0], y = p[1] + q[1]; box.push([x - tw / 2 - 2, y - fs / 2, x + tw / 2 + 2, y + fs / 2]); c.lineWidth = 3.5; c.strokeStyle = line; c.fillStyle = col; let cx = x - tw / 2; (gap ? [...t] : [t]).forEach(ch => { const w1 = c.measureText(ch).width; c.strokeText(ch, cx + w1 / 2, y); c.fillText(ch, cx + w1 / 2, y); cx += w1 + gap; }); return true; };
      const drawNames = () => NM.forEach(N => {
        if (!N.big && u < 0.3) return; const p = [(N.p[0] - V.x) * z + W / 2, (N.p[1] - V.y) * z + H / 2]; if (!on(p)) return; const k = u > 0.6 ? 2 : 0;
        if (N.dok) { c.beginPath(); c.arc(p[0], p[1], 4.5, 0, 7); c.fillStyle = '#4FBF5A'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1D2340'; c.stroke(); label(N.n, p, 6, 13 + k, '#FFFFFF', '#C8102E', true); return; }
        if (N.kind === 'mount') { const q = N.big ? 7 : 6; if (hit([p[0] - q, p[1] - q, p[0] + q, p[1] + q])) return; c.beginPath(); c.moveTo(p[0], p[1] - q); c.lineTo(p[0] + q, p[1] + q * 0.7); c.lineTo(p[0] - q, p[1] + q * 0.7); c.closePath(); c.fillStyle = '#2E7D4F'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#FFFFFF'; c.stroke(); box.push([p[0] - q, p[1] - q, p[0] + q, p[1] + q]); label(N.n, p, q, 11 + k, '#1F6B3E', '#F4FFE9'); return; }
        if (N.kind === 'isle') { if (!word(N.n, p, 5, 'isle', k)) return; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fillStyle = '#4FBF5A'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1D2340'; c.stroke(); return; }
        word(N.n, p, 0, N.kind, k);
      });
      const cut = tags.findIndex(t => sc(t) > 3), k0 = cut < 0 ? tags.length : cut; tags.slice(0, k0).forEach(tagOf); drawNames(); tags.slice(k0).forEach(tagOf); if (V.safe && WD && u >= 0.34) marks();
      ['me', 'been', 'all'].forEach(k => btn[k].classList.toggle('on', V.mode === k)); btn.safe.classList.toggle('on', !!V.safe); cv.style.cursor = 'grab'; say();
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
    const up = e => { const a = pt.get(e.pointerId); pt.delete(e.pointerId); if (!a || pt.size || mv >= 6 || e.type === 'pointercancel') return; let best = '', bd = 26; Object.keys(POS).forEach(id => { if (!vis.has(id) && !next.has(id) && !BY[id].big) return; const p = P(id), d = Math.hypot(p[0] - a[0], p[1] - a[1]) + (BY[id].sid ? 4 : 0); if (d < bd) { bd = d; best = id; } }); V.pick = best; draw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = at(e); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, p[0], p[1]); }, { passive: false });
    ['me', 'been', 'all'].forEach(k => btn[k].addEventListener('click', () => { V.pick = ''; view(k); draw(); })); btn.safe.hidden = !WD; btn.safe.addEventListener('click', () => { V.safe = !V.safe; draw(); if (V.safe) WD.load().then(() => draw()); }); if (V.safe && WD) WD.load().then(() => draw()); btn.in.addEventListener('click', () => zoom(1.35, W / 2, H / 2)); btn.out.addEventListener('click', () => zoom(1 / 1.35, W / 2, H / 2));
  }
  window.GoRPGSky = { sheet, html, mount, reset: () => { V.x = null; } };
})();
