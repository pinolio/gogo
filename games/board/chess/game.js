/*
 * gogo?gogo! — 체스 (백 먼저)
 *  - 캐슬링, 앙파상, 폰 승진(v381: 사람은 퀸·룩·비숍·나이트 중 고름 · 컴퓨터는 퀸), 체크·체크메이트·스테일메이트
 *  - 무승부: 스테일메이트, 기물 부족, 50수 규칙
 *  - 3D 마법사 체스(wiz.js)로 보기가 기본 · [2D로 보기] 를 누르거나 3D 를 못 여는 기기면 예전 나무판 그대로
 */
(function () {
  'use strict';
  const B = window.GoBoard;
  const SRC = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';   // 3D 파일(wiz.js)·생각 일꾼을 부를 때 같은 자리·같은 번호
  const S = 60, BW = S * 8, H = S * 8;
  // v52: 판 양옆에 아바타 자리 (백 왼쪽 아래 · 흑 오른쪽 위). 아바타가 걸어가 말을 집어 옮김
  const SIDE = 100, W = BW + SIDE * 2;                                  // 화면 680 × 480
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const isW = p => p && p === p.toUpperCase();
  const col = p => (p ? (isW(p) ? 'w' : 'b') : null);
  const sq = (x, y) => y * 8 + x, X = i => i & 7, Y = i => i >> 3;

  /* ---------- 규칙 ---------- */
  function initial() {
    const rows = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];
    return { b: rows.join('').split('').map(c => (c === '.' ? null : c)), turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0, moves: 0 };
  }
  function attacked(b, i, by) {
    const x = X(i), y = Y(i);
    // 폰
    const pd = by === 'w' ? 1 : -1, pawn = by === 'w' ? 'P' : 'p';
    for (const dx of [-1, 1]) { const nx = x + dx, ny = y + pd; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[sq(nx, ny)] === pawn) return true; }
    // 나이트
    const kn = by === 'w' ? 'N' : 'n';
    for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[sq(nx, ny)] === kn) return true; }
    // 킹
    const kg = by === 'w' ? 'K' : 'k';
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[sq(nx, ny)] === kg) return true; }
    // 직선·대각
    const lines = [[[1, 0], [-1, 0], [0, 1], [0, -1]], [[1, 1], [1, -1], [-1, 1], [-1, -1]]];
    for (let k = 0; k < 2; k++) for (const [dx, dy] of lines[k]) {
      let nx = x + dx, ny = y + dy;
      while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
        const p = b[sq(nx, ny)];
        if (p) { if (col(p) === by) { const t = p.toLowerCase(); if (t === 'q' || (k === 0 ? t === 'r' : t === 'b')) return true; } break; }
        nx += dx; ny += dy;
      }
    }
    return false;
  }
  const kingSq = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
  const inCheck = (st, c) => attacked(st.b, kingSq(st.b, c), c === 'w' ? 'b' : 'w');
  function pseudo(st) {
    const b = st.b, c = st.turn, out = [], opp = c === 'w' ? 'b' : 'w';
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p || col(p) !== c) continue;
      const x = X(i), y = Y(i), t = p.toLowerCase();
      const push = (to, flag) => { const q = b[to]; if (q && col(q) === c) return false; out.push({ from: i, to, cap: q || (flag === 'ep' ? 'p' : null), flag }); return !q; };
      if (t === 'p') {
        const d = c === 'w' ? -1 : 1, start = c === 'w' ? 6 : 1, ny = y + d;
        if (ny >= 0 && ny < 8 && !b[sq(x, ny)]) {
          out.push({ from: i, to: sq(x, ny), cap: null, promo: ny === 0 || ny === 7 ? 'q' : null });
          if (y === start && !b[sq(x, y + 2 * d)]) out.push({ from: i, to: sq(x, y + 2 * d), cap: null, flag: 'double' });
        }
        for (const dx of [-1, 1]) {
          const nx = x + dx; if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue;
          const to = sq(nx, ny), q = b[to];
          if (q && col(q) === opp) out.push({ from: i, to, cap: q, promo: ny === 0 || ny === 7 ? 'q' : null });
          else if (to === st.ep) out.push({ from: i, to, cap: 'p', flag: 'ep' });
        }
      } else if (t === 'n' || t === 'k') {
        const ds = t === 'n' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dx, dy] of ds) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) push(sq(nx, ny)); }
        if (t === 'k') {
          const r = c === 'w' ? 7 : 0, K = c === 'w' ? 'K' : 'k', Q = c === 'w' ? 'Q' : 'q';
          if (i === sq(4, r) && !attacked(b, i, opp)) {
            if (st.castle[K] && !b[sq(5, r)] && !b[sq(6, r)] && b[sq(7, r)] === (c === 'w' ? 'R' : 'r') && !attacked(b, sq(5, r), opp) && !attacked(b, sq(6, r), opp)) out.push({ from: i, to: sq(6, r), cap: null, flag: 'castle' });
            if (st.castle[Q] && !b[sq(3, r)] && !b[sq(2, r)] && !b[sq(1, r)] && b[sq(0, r)] === (c === 'w' ? 'R' : 'r') && !attacked(b, sq(3, r), opp) && !attacked(b, sq(2, r), opp)) out.push({ from: i, to: sq(2, r), cap: null, flag: 'castle' });
          }
        }
      } else {
        const ds = t === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dx, dy] of ds) { let nx = x + dx, ny = y + dy; while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && push(sq(nx, ny))) { nx += dx; ny += dy; } }
      }
    }
    return out;
  }
  function make(st, m) {
    const b = st.b.slice(), p = b[m.from], c = st.turn, t = p.toLowerCase();
    b[m.to] = m.promo ? (c === 'w' ? m.promo.toUpperCase() : m.promo) : p; b[m.from] = null;
    if (m.flag === 'ep') b[m.to + (c === 'w' ? 8 : -8)] = null;
    if (m.flag === 'castle') { const r = Y(m.to); if (X(m.to) === 6) { b[sq(5, r)] = b[sq(7, r)]; b[sq(7, r)] = null; } else { b[sq(3, r)] = b[sq(0, r)]; b[sq(0, r)] = null; } }
    const castle = Object.assign({}, st.castle);
    if (t === 'k') { if (c === 'w') castle.K = castle.Q = false; else castle.k = castle.q = false; }
    [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(([s, k]) => { if (m.from === s || m.to === s) castle[k] = false; });
    return { b, turn: c === 'w' ? 'b' : 'w', castle, ep: m.flag === 'double' ? (m.from + m.to) / 2 : -1, half: t === 'p' || m.cap ? 0 : st.half + 1, moves: st.moves + 1 };
  }
  function legal(st) { return pseudo(st).filter(m => { const n = make(st, m); return !attacked(n.b, kingSq(n.b, st.turn), n.turn); }); }
  function insufficient(b) {
    const rest = b.filter(p => p && p.toLowerCase() !== 'k');
    return !rest.length || (rest.length === 1 && 'nb'.includes(rest[0].toLowerCase()));
  }
  // 결과: null = 진행 중, { winner: 'w'|'b'|null, why }
  function status(st) {
    const ms = legal(st);
    if (!ms.length) return inCheck(st, st.turn) ? { winner: st.turn === 'w' ? 'b' : 'w', why: '체크메이트' } : { winner: null, why: '스테일메이트' };
    if (insufficient(st.b)) return { winner: null, why: '기물 부족' };
    if (st.half >= 100) return { winner: null, why: '50수 규칙' };
    if (st.moves >= 300) return { winner: null, why: '수 제한' };
    return null;
  }

  /* ---------- 컴퓨터 ---------- */
  const PST_P = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0];
  const CENTER = i => { const x = X(i), y = Y(i); return 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)); };
  function evaluate(st, c) {
    let v = 0;
    for (let i = 0; i < 64; i++) {
      const p = st.b[i]; if (!p) continue;
      const t = p.toLowerCase(), w = isW(p);
      let s = VAL[t];
      if (t === 'p') s += PST_P[w ? i : 63 - i];
      else if (t === 'n' || t === 'b') s += CENTER(i) * 10;
      else if (t === 'q') s += CENTER(i) * 3;
      else if (t === 'k') s += st.moves < 40 ? -CENTER(i) * 8 : CENTER(i) * 6;
      v += (w ? 1 : -1) * s;
    }
    return c === 'w' ? v : -v;
  }
  function order(ms) { return ms.sort((a, b) => (b.cap ? VAL[b.cap.toLowerCase()] * 10 - 1 : 0) + (b.promo ? 800 : 0) - ((a.cap ? VAL[a.cap.toLowerCase()] * 10 - 1 : 0) + (a.promo ? 800 : 0))); }
  function search(st, depth, alpha, beta) {
    const ms = legal(st);
    if (!ms.length) return inCheck(st, st.turn) ? -100000 - depth : 0;
    if (depth === 0) return evaluate(st, st.turn);
    for (const m of order(ms)) {
      const v = -search(make(st, m), depth - 1, -beta, -alpha);
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return alpha;
  }
  /* v61 단계 1~10
   *  1~3단계 = 예전 쉬움·보통·어려움 (depth 수 앞까지, noise = 일부러 흔드는 정도)
   *  4단계부터 = 새 탐색: 한 수씩 깊이 늘리기 + 잡는 수 끝까지 따라가기(조용해질 때까지) + 좋은 수 먼저 보기 + 말 자리 점수
   *  v623 학생 의견 'AI가 너무 잘함' (5단계 전적 1승 26패): 2~5단계는 slip 확률만큼 1단계처럼 한 수 앞만 보고 둠. 6단계부터는 그대로
   *   depth = 최대 깊이 · ms = 생각 시간 한도 · noise = 흔들기(점수, 100 = 폰 1개) · tol = 이만큼 차이 안 나는 수 중 무작위 (외우기 어렵게) */
  const LV = [null,
    { depth: 1, noise: 120 }, { depth: 2, noise: 20, slip: 0.45 }, { depth: 2, noise: 20, slip: 0.22 },
    { depth: 3, noise: 4, slip: 0.18 },
    { depth: 3, ms: 600, noise: 20, tol: 0, slip: 0.22 },
    { depth: 4, ms: 900, noise: 0, tol: 10 },
    { depth: 5, ms: 1200, noise: 0, tol: 8 },
    { depth: 6, ms: 1600, noise: 0, tol: 5 },
    { depth: 7, ms: 2100, noise: 0, tol: 3 },
    { depth: 8, ms: 2600, noise: 0, tol: 2 },
    { depth: 10, ms: 4000, noise: 0, tol: 1 }   // 11 = AI 대전 (10단계를 이기면 열림 · 나중에 학습한 AI 로 바꿀 자리)
  ];
  function aiMoveOld(st, L) {
    let best = null;
    for (const m of order(B.shuffle(legal(st)))) {
      const v = -search(make(st, m), L.depth - 1, -1e9, 1e9) + Math.random() * L.noise;
      if (!best || v > best.v) best = { m, v };
    }
    return best && best.m;
  }
  // 말 자리 점수 (백 기준, 흑은 뒤집어 씀)
  const PST = {
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    ke: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  function evaluate2(st, c) {
    let v = 0, mat = 0; const b = st.b;
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p && p.toLowerCase() !== 'k' && p.toLowerCase() !== 'p') mat += VAL[p.toLowerCase()]; }
    const endg = mat <= 1400;
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue;
      const t = p.toLowerCase(), w = isW(p), j = w ? i : (7 - Y(i)) * 8 + X(i);
      let s = VAL[t] + (t === 'p' ? PST_P[j] : t === 'k' ? (endg ? PST.ke[j] : PST.k[j]) : PST[t][j]);
      v += w ? s : -s;
    }
    return c === 'w' ? v : -v;
  }
  const mvv = m => (m.cap ? VAL[m.cap.toLowerCase()] * 10 + 1000 : 0) + (m.promo ? 900 : 0);
  function engine(st0, L) {
    const stop = B.deadline(L.ms), killers = []; let nodes = 0, aborted = false;
    const legalAfter = (st, m) => { const n = make(st, m); return attacked(n.b, kingSq(n.b, st.turn), n.turn) ? null : n; };
    function qs(st, alpha, beta, qd) {
      const stand = evaluate2(st, st.turn);
      if (stand >= beta) return stand; if (stand > alpha) alpha = stand;
      if (qd > 6) return alpha;
      const caps = pseudo(st).filter(m => m.cap || m.promo).sort((a, b) => mvv(b) - mvv(a) + (VAL[st.b[a.from].toLowerCase()] - VAL[st.b[b.from].toLowerCase()]) / 100);
      for (const m of caps) {
        if (m.cap && m.cap.toLowerCase() === 'k') return 50000;
        const n = legalAfter(st, m); if (!n) continue;
        const v = -qs(n, -beta, -alpha, qd + 1);
        if (v >= beta) return v; if (v > alpha) alpha = v;
      }
      return alpha;
    }
    function ab(st, depth, alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && stop()) aborted = true;
      if (aborted) return 0;
      if (st.half >= 100) return 0;
      const chk = inCheck(st, st.turn);
      if (depth <= 0 && !chk) return qs(st, alpha, beta, 0);
      const k = killers[ply] || [];
      const ms = pseudo(st).sort((a, b) => (mvv(b) + (k.includes(b.from * 64 + b.to) ? 500 : 0)) - (mvv(a) + (k.includes(a.from * 64 + a.to) ? 500 : 0)));
      // 빈 수(차례 넘기기)를 둬도 상대가 못 따라오면 더 볼 필요 없음 (null move) — 깊을 때만
      if (depth >= 3 && !chk && ply > 0 && st.b.some(p => p && col(p) === st.turn && 'nbrq'.includes(p.toLowerCase()))) {
        const nv = -ab({ b: st.b, turn: st.turn === 'w' ? 'b' : 'w', castle: st.castle, ep: -1, half: st.half, moves: st.moves }, depth - 3, -beta, -beta + 1, ply + 1);
        if (aborted) return 0;
        if (nv >= beta) return beta;
      }
      let any = false, best = -1e9, cnt = 0;
      for (const m of ms) {
        const n = legalAfter(st, m); if (!n) continue; any = true; cnt++;
        let v;
        if (cnt > 4 && depth >= 3 && !m.cap && !m.promo && !chk) {   // 뒤쪽 조용한 수는 얕게 먼저 (좋아 보이면 다시 깊게)
          v = -ab(n, depth - 2, -alpha - 1, -alpha, ply + 1);
          if (!aborted && v > alpha) v = -ab(n, depth - 1, -beta, -alpha, ply + 1);
        } else v = -ab(n, depth - 1, -beta, -alpha, ply + 1);
        if (aborted) return 0;
        if (v > best) best = v; if (v > alpha) alpha = v;
        if (alpha >= beta) { if (!m.cap) { killers[ply] = [m.from * 64 + m.to].concat(k).slice(0, 2); } break; }
      }
      if (!any) return chk ? -100000 + ply : 0;
      return best;
    }
    let root = order(B.shuffle(legal(st0))), done = null, d0 = 0;
    if (root.length <= 1) return root[0] || null;
    for (let d = 1; d <= L.depth; d++) {
      const vals = []; let alpha = -1e9;
      for (const m of root) {   // 가장 좋은 수보다 tol 이상 나쁜지만 알면 되므로 창을 좁힘 (빨라짐)
        const raw = -ab(make(st0, m), d - 1, -1e9, -alpha, 1), v = raw + Math.random() * L.noise;
        if (raw - (L.tol || 0) - L.noise - 1 > alpha) alpha = raw - (L.tol || 0) - L.noise - 1;   // 흔들기(noise) 만큼 여유
        if (aborted) break;
        vals.push({ m, v, raw });
      }
      // 시간이 다 돼서 이번 깊이를 다 못 봤어도, 이미 본 수 중 지난 최선보다 좋은 것이 있으면 그 수
      if (aborted) { if (done && vals.length > 1) { const b1 = vals.reduce((a, c) => (c.raw > a.raw ? c : a)); if (b1 !== vals[0] && b1.raw > vals[0].raw) done = [b1]; } break; }
      vals.sort((a, b) => b.v - a.v); done = vals; root = vals.map(x => x.m); d0 = d;
      if (vals[0].v > 90000) break;
    }
    window.__chessDepth = d0;
    if (!done) return root[0];
    const top = done[0].v, near = Math.abs(top) < 90000 && L.tol ? done.filter(x => x.v >= top - L.tol) : [done[0]];
    return near[B.rand(near.length)].m;
  }
  function aiMove(st, level) {
    let L = LV[B.step(level)]; if (L.slip && Math.random() < L.slip) L = LV[1];
    return L.ms ? engine(st, L) : aiMoveOld(st, L);
  }

  /* ---------- 도트 기물 (12 × 12) ---------- */
  const SPR = {
    p: ['............', '.....##.....', '....####....', '....####....', '.....##.....', '....####....', '.....##.....', '.....##.....', '....####....', '...######...', '..########..', '............'],
    r: ['............', '..##.##.##..', '..########..', '...######...', '....####....', '....####....', '....####....', '....####....', '...######...', '..########..', '..########..', '............'],
    n: ['............', '.....#.#....', '....#####...', '...###.###..', '..########..', '..##..####..', '......####..', '.....####...', '....#####...', '...######...', '..########..', '............'],
    b: ['............', '.....##.....', '....####....', '....##.#....', '...###.##...', '...######...', '....####....', '.....##.....', '....####....', '...######...', '..########..', '............'],
    q: ['............', '..#..##..#..', '..##.##.##..', '..########..', '...######...', '....####....', '....####....', '...######...', '....####....', '...######...', '..########..', '............'],
    k: ['.....##.....', '....####....', '.....##.....', '...######...', '..########..', '..########..', '...######...', '....####....', '....####....', '...######...', '..########..', '............']
  };
  // 고급 도트 말: 12칸 그림을 2배로 매끈하게 키운 뒤(EPX) 빛·그림자·외곽선을 입힘
  const PAL = {
    w: { o: '#2A2014', r: ['#8E8270', '#B5AA96', '#D3CAB7', '#E9E2D2', '#F7F3EA', '#FFFFFF'] },
    b: { o: '#04050A', r: ['#0B0D14', '#161A26', '#242a3C', '#343C56', '#4D577A', '#7984AE'] }
  };
  function pieceSprite(p) {
    const B = window.GoBoard;
    return B.sprite('chess:' + p, 30, 30, (put, W, H) => {
      const s = SPR[p.toLowerCase()], pal = isW(p) ? PAL.w : PAL.b, N = 24, O = 3;
      const m0 = (i, j) => i >= 0 && j >= 0 && i < 12 && j < 12 && s[j][i] === '#';
      const m = [];
      for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {           // EPX(Scale2x)
        const P = m0(i, j), A = m0(i, j - 1), Bq = m0(i + 1, j), C = m0(i - 1, j), D = m0(i, j + 1);
        const e = [P, P, P, P];
        if (C === A && C !== D && A !== Bq) e[0] = A;
        if (A === Bq && A !== C && Bq !== D) e[1] = Bq;
        if (D === C && D !== Bq && C !== A) e[2] = C;
        if (Bq === D && Bq !== A && D !== C) e[3] = D;
        m[(j * 2) * N + i * 2] = e[0]; m[(j * 2) * N + i * 2 + 1] = e[1]; m[(j * 2 + 1) * N + i * 2] = e[2]; m[(j * 2 + 1) * N + i * 2 + 1] = e[3];
      }
      const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !!m[y * N + x];
      const bl = (x, y) => { let t = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) t += on(x + a, y + b) ? 1 : 0; return t / 25; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const X = x - O, Y = y - O;
        if (on(X, Y)) {
          const edge = !on(X - 1, Y) || !on(X + 1, Y) || !on(X, Y - 1) || !on(X, Y + 1);
          if (edge) { put(x, y, pal.o); continue; }
          const nx = bl(X - 1, Y) - bl(X + 1, Y), ny = bl(X, Y - 1) - bl(X, Y + 1);
          const v = 0.52 - nx * 1.4 - ny * 1.1 + (1 - Y / N) * 0.18;
          put(x, y, B.ramp(pal.r, v, x, y));
        } else if (on(X - 2, Y - 2) && !on(X, Y)) put(x, y, '#000000', 70);   // 그림자
      }
    });
  }
  function drawPiece(ctx, p, x, y, size) {
    const B = window.GoBoard, GP = window.GoPixel;
    const NM = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
    const im = GP && GP.img ? GP.img((isW(p) ? 'w_' : 'b_') + NM[p.toLowerCase()]) : null;
    if (im && GP.ok(im)) {
      // Meshy로 그린 체스 말 (칸 아래쪽에 세움)
      const k = size / 48, w = im.naturalWidth * k, h = im.naturalHeight * k, cx = x + size / 2, by = y + size + 3 * k;
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = 'rgba(40,20,4,.35)'; ctx.beginPath(); ctx.ellipse(cx + 2 * k, by - 1 * k, 13 * k, 4 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(im, Math.round(cx - w / 2), Math.round(by - h), Math.round(w), Math.round(h));
      ctx.restore(); return;
    }
    if (B && B.sprite) { const k = size / 24; B.drawScaled(ctx, pieceSprite(p), x - 3 * k, y - 3 * k, 30 * k, 30 * k); return; }
    const s = SPR[p.toLowerCase()], u = size / 12, w = isW(p);
    const fill = w ? '#F7F3E8' : '#2A2E3D', edge = '#14161F', hi = w ? '#FFFFFF' : '#4A5070';
    const on = (i, j) => i >= 0 && j >= 0 && i < 12 && j < 12 && s[j][i] === '#';
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
      if (on(i, j)) { ctx.fillStyle = (on(i - 1, j) && on(i, j - 1)) ? fill : hi; ctx.fillRect(x + i * u, y + j * u, u, u); }
      else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) { ctx.fillStyle = edge; ctx.fillRect(x + i * u, y + j * u, u, u); }
    }
  }
  const ANIM_MS = 300;   // v32: 말이 움직이는 시간(밀리초). 0 이면 예전처럼 바로 옮김
  function drawBoard(ctx, st, ui) {
    // v206 그래픽: 반들반들한 크림·호두나무 칸 (나뭇결 위에 색을 입힘) + 금테
    window.GoBoard.wood(ctx, 0, 0, BW, H);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const dk = (x + y) % 2; ctx.fillStyle = dk ? 'rgba(110,56,18,.62)' : 'rgba(255,244,214,.55)'; ctx.fillRect(x * S, y * S, S, S);
      ctx.fillStyle = dk ? 'rgba(255,200,140,.14)' : 'rgba(255,255,255,.35)'; ctx.fillRect(x * S, y * S, S, 3); ctx.fillRect(x * S, y * S, 3, S);
      ctx.fillStyle = 'rgba(60,30,8,.16)'; ctx.fillRect(x * S, y * S + S - 2, S, 2);
    }
    ctx.strokeStyle = '#E2B648'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, BW - 3, H - 3); ctx.strokeStyle = 'rgba(90,50,10,.8)'; ctx.lineWidth = 1; ctx.strokeRect(4.5, 4.5, BW - 9, H - 9);
    if (ui.last) { ctx.fillStyle = 'rgba(255,210,63,.5)'; [ui.last.from, ui.last.to].forEach(i => ctx.fillRect(X(i) * S, Y(i) * S, S, S)); ctx.strokeStyle = '#FF9A1F'; ctx.lineWidth = 4; ctx.strokeRect(X(ui.last.to) * S + 2, Y(ui.last.to) * S + 2, S - 4, S - 4); }   // v32: 방금 움직인 칸은 주황 테두리
    if (ui.check >= 0) { ctx.fillStyle = 'rgba(255,90,95,.6)'; ctx.fillRect(X(ui.check) * S, Y(ui.check) * S, S, S); }
    if (ui.sel >= 0) { ctx.fillStyle = 'rgba(76,125,255,.45)'; ctx.fillRect(X(ui.sel) * S, Y(ui.sel) * S, S, S); }
    // v32 (학생 의견 '말이 순간이동해서 뭘 움직이는지 모르겠어요'): 움직인 말이 0.3초 동안 미끄러져 감
    const an = ui.anim, k = an ? Math.min(1, (performance.now() - an.t0) / ANIM_MS) : 1, moving = an && k < 1;
    for (let i = 0; i < 64; i++) if (st.b[i] && i !== ui.hide && !(moving && an.moves.some(m => m.to === i))) drawPiece(ctx, st.b[i], X(i) * S + 6, Y(i) * S + 6, S - 12);
    if (moving) {
      if (an.cap) { ctx.globalAlpha = 1 - k; drawPiece(ctx, an.cap, X(an.capAt) * S + 6, Y(an.capAt) * S + 6, S - 12); ctx.globalAlpha = 1; }   // 잡힌 말은 흐려지며 사라짐
      const e = 1 - Math.pow(1 - k, 3);
      an.moves.forEach(m => drawPiece(ctx, m.p, (X(m.from) + (X(m.to) - X(m.from)) * e) * S + 6, (Y(m.from) + (Y(m.to) - Y(m.from)) * e) * S + 6 - Math.sin(k * Math.PI) * 6, S - 12));
    }
    (ui.targets || []).forEach(m => {
      const cx = X(m.to) * S + S / 2, cy = Y(m.to) * S + S / 2;
      if (m.cap) { ctx.strokeStyle = 'rgba(255,90,95,.9)'; ctx.lineWidth = 4; ctx.strokeRect(X(m.to) * S + 3, Y(m.to) * S + 3, S - 6, S - 6); }
      else { ctx.fillStyle = 'rgba(30,138,90,.75)'; ctx.fillRect(cx - 7, cy - 7, 14, 14); }
    });
    ctx.font = '700 11px "Press Start 2P", monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    for (let k = 0; k < 8; k++) {
      ctx.fillStyle = k % 2 ? '#F3DDAE' : '#6B3A12'; ctx.fillText(8 - k, 3, k * S + 3);
      ctx.fillStyle = k % 2 ? '#6B3A12' : '#F3DDAE'; ctx.fillText('abcdefgh'[k], k * S + S - 12, H - 13);
    }
  }

  /* ---------- 3D 마법사 체스 부르기 ---------- */
  const PREF = 'gogogogo.chess3d', PNM = { p: '폰', r: '룩', n: '나이트', b: '비숍', q: '퀸', k: '킹' }, SQN = i => 'ABCDEFGH'[X(i)] + (8 - Y(i));
  const pref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(PREF) || '{}'); if (v === undefined) return o[k]; o[k] = v; localStorage.setItem(PREF, JSON.stringify(o)); } catch (e) { /* noop */ } return v; };
  const HOW = { p: '앞으로 한 칸(처음에는 두 칸도) · 잡을 때는 대각선 앞으로', r: '가로와 세로로 몇 칸이든', n: 'ㄴ자로 뛰기(두 칸 + 옆으로 한 칸) · 다른 말을 뛰어넘음', b: '대각선으로 몇 칸이든', q: '가로, 세로, 대각선 어디로든 몇 칸이든', k: '어느 쪽이든 한 칸 · 잡히면 져요' };   // v623 학생 의견: 처음 하는 사람은 말이 헷갈림
  let glOk = null, wizP = null;
  const canGL = () => { if (glOk == null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); glOk = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { glOk = false; } } return glOk; };
  const loadWiz = () => wizP || (wizP = new Promise((res, rej) => {
    if (window.GoWizChess) return res(window.GoWizChess); const sc = document.createElement('script'); sc.src = SRC.replace(/game\.js/, 'wiz.js') || 'games/board/chess/wiz.js';
    sc.onload = () => (window.GoWizChess ? res(window.GoWizChess) : rej(new Error('wiz'))); sc.onerror = () => rej(new Error('wiz')); document.head.appendChild(sc);
  }).then(Z => Z.load().then(T => [Z, T])).catch(e => { wizP = null; throw e; }));
  // 컴퓨터 생각을 뒤에서 (3D 화면이 생각하는 동안 멈추지 않게). 못 만들면 예전처럼 바로 계산
  function brain() {
    let w = null, id = 0, cb = null, args = null;
    const local = () => { const c = cb, a = args; cb = null; if (c) c(aiMove(a[0], a[1])); };
    try {
      const code = 'self.window=self;self.GoGames={};self.GO_AI_TIME=' + (+window.GO_AI_TIME || 1) + ';self.GoBoard={rand:' + B.rand.toString() + ',step:' + B.step.toString().replace(/^step/, 'function') + ',shuffle:' + B.shuffle.toString().replace(/^shuffle/, 'function') + ',deadline:' + B.deadline.toString().replace(/^deadline/, 'function') + '};importScripts(' + JSON.stringify(SRC) + ');onmessage=function(e){postMessage({id:e.data.id,m:GoGames.chess.aiMove(e.data.st,e.data.lv)})};';
      const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); w = new Worker(u); URL.revokeObjectURL(u);
      w.onmessage = e => { if (e.data.id !== id || !cb) return; const c = cb; cb = null; c(e.data.m); };
      w.onerror = () => { try { w.terminate(); } catch (e) { /* noop */ } w = null; if (cb) local(); };
    } catch (e) { w = null; }
    return { ask(st, lv, f) { id++; cb = f; args = [st, lv]; if (w) w.postMessage({ id, st, lv }); else setTimeout(local, 30); }, drop() { id++; cb = null; }, close() { cb = null; if (w) w.terminate(); w = null; } };
  }

  window.GoGames.chess = {
    id: 'chess', size: [W, H], initial, legal, make, status, aiMove, inCheck,
    thumb(ctx, w, h) {
      const s = 30;
      window.GoBoard.wood(ctx, 0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) { ctx.fillStyle = 'rgba(92,46,12,.45)'; ctx.fillRect(x * s, y * s, s, s); }
      [['k', 4, 0], ['q', 2, 1], ['n', 6, 1], ['p', 3, 2], ['P', 4, 3], ['B', 5, 3], ['K', 6, 4], ['R', 1, 4]].forEach(([p, x, y]) => drawPiece(ctx, p, x * s + 3, y * s + 3, s - 6));
    },
    create(canvas, hooks) {
      const ctx = window.GoPixel.setup(canvas, W, H), clock = window.GoPixel.clock();
      let log = [];   // v62 기보
      let st = initial(), ui = { sel: -1, targets: [], last: null, check: -1 }, mode = 'ai', level = 'normal', busy = false, over = false, timer = 0, side = 0;
      const name = c => (c === 'w' ? '백' : '흑');
      const mine = () => (side === 0 ? 'w' : 'b');
      const human = () => mode === 'local' || (mode === 'online' ? st.turn === mine() : st.turn === 'w');
      const send = m => { if (mode === 'online' && hooks.onMove) hooks.onMove(m); };
      const cfg = (window.GoSettings && GoSettings.get('chess')) || {}, MO = cfg.motion || {};
      let names = {};
      const homes = {};
      const mv = B.porter({ redraw: () => draw(), scale: MO.scale || 2.6, speed: MO.speed, backSpeed: MO.backSpeed, pickMs: MO.pickMs, placeMs: MO.placeMs, homes });
      homes.w = [SIDE / 2 - 4, H - 24 - mv.size.h * 0.42]; homes.b = [W - SIDE / 2 + 4, mv.size.h * 0.58 + 34];
      const cellXY = i => [SIDE + X(i) * S + S / 2, Y(i) * S + S / 2];
      /* ----- 3D 마법사 체스 ----- */
      let wiz = null, wizReady = null, gone = false, tk = 0, pend = null, ai = null, say = null, avs = {}, started = false, overT = null;
      const VIEWS = [['far', '멀리'], ['top', '위에서'], ['low', '낮게'], ['side', '비스듬히']]; let names1 = pref('names') !== false, viewI = Math.max(0, VIEWS.findIndex(v => v[0] === pref('view')));
      const buttons = () => { if (gone) return; const nb = { id: 'names', label: '말 이름 ' + (names1 ? '끄기' : '켜기') }; hooks.onButtons(!canGL() ? [nb] : wiz ? [nb, { id: 'v2d', label: '2D로 보기' }, { id: 'view', label: '시점 · ' + VIEWS[viewI][1] }, { id: 'cut', label: '전투 장면 · ' + (wiz.short ? '짧게' : '길게') }, { id: 'sfx', label: '효과음 ' + (wiz.sfx.muted() ? '켜기' : '끄기') }] : [nb, { id: 'v3d', label: wizReady ? '3D 준비 중…' : '3D로 보기', disabled: !!wizReady }]); };
      function open3d() {
        if (wiz || wizReady || !canGL()) return; let live = true; wizReady = { stop() { live = false; } }; buttons();
        loadWiz().then(([Z, THREE]) => { if (!live || gone) return; const mk = () => { if (!live || gone) return; if (busy) { setTimeout(mk, 200); return; }   // 2D 로 옮기는 중이면 끝난 뒤에 바꿈
          let w; try { w = Z.create({ THREE, w: W, h: H, px: canvas.width, onFrame: paint3d, onSlow: () => { close3d(); if (hooks.onToast) hooks.onToast('이 기기에서는 3D가 느려서 2D로 바꿨어요'); }, onLost: () => close3d() }); } catch (e) { glOk = false; wizReady = null; buttons(); draw(); return; }
          mv.clear(); wiz = w; wizReady = null; wiz.short = !!pref('short'); wiz.reset(st.b); wiz.view(VIEWS[viewI][0]); fit3d(); wiz.side(mode === 'online' ? side : 0); wiz.idle(!started); ui.anim = null; ui.hide = -1; canvas.style.imageRendering = 'auto'; buttons(); draw(); }; mk(); })
          .catch(() => { if (!live || gone) return; wizReady = null; buttons(); if (hooks.onToast) hooks.onToast('3D를 불러오지 못해 2D로 보여 드려요'); });
      }
      function close3d() {   // 2D 로 · 움직이던 수가 있으면 그 자리에서 마무리
        if (wizReady) { wizReady.stop(); wizReady = null; } if (!wiz) { buttons(); return; }
        const w = wiz, p = pend; wiz = null; pend = null; tk++; say = null; w.destroy(); canvas.style.imageRendering = ''; buttons();
        if (p) { if (!p.placed) play(p.m, true); ui.anim = null; busy = false; draw(); if (!over) p.done(); } else draw(); if (overT) overT();
      }
      // 말 이름표와, 고른 말이 움직이는 법 한 줄 (처음 하는 사람용 · [말 이름 끄기]로 끔)
      const lim = (v, a, b) => Math.max(a, Math.min(b, v)), cssK = () => lim((canvas.clientWidth ? W / canvas.clientWidth : 1) * 0.8, 1, 1.4), seenW = () => { const a = canvas.parentElement ? canvas.parentElement.clientWidth : 0, c = canvas.clientWidth; return a && c && a < c ? W * a / c : W; };
      function badge(t, c, x, y, big) {
        const z = Math.round((big ? 13 : 11) * cssK()), s = PNM[t]; ctx.font = '800 ' + z + 'px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(s).width + z * 0.7, h = z * 1.4; x = lim(x, w / 2 + 1, W - w / 2 - 1); y = Math.max(h / 2 + 1, y);
        ctx.fillStyle = big ? '#FFD23F' : c === 'w' ? '#FFF6DC' : '#1D2340'; ctx.strokeStyle = big || c === 'w' ? '#1D2340' : '#FFD23F'; ctx.lineWidth = 1.5; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.strokeRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = big || c === 'w' ? '#1D2340' : '#FFD23F'; ctx.fillText(s, x, y + 1);
      }
      function howBar(x0, w0, top) {
        const p = ui.sel >= 0 && st.b[ui.sel]; if (!p) return; const t = p.toLowerCase(), s = PNM[t] + ' : ' + HOW[t]; let z = Math.round(14 * cssK()); const f = () => { ctx.font = '700 ' + z + 'px "Noto Sans KR", sans-serif'; return ctx.measureText(s).width; }; while (z > 11 && f() > w0 - 20) z--; f();
        const h = z * 1.9, y = top ? 0 : H - h; ctx.fillStyle = 'rgba(18,26,74,.9)'; ctx.fillRect(x0, y, w0, h); ctx.fillStyle = '#FFE45C'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x0 + w0 / 2, y + h / 2 + 1);
      }
      const fit3d = () => { const pw = canvas.parentElement ? canvas.parentElement.clientWidth : 0, cw = canvas.clientWidth; wiz.fit(pw && cw && pw < cw * 0.96 ? pw / cw : 1); };
      let fitT = 0;
      function command(m) { const p = st.b[m.from], v = st.b[m.to] || (m.flag === 'ep' ? 'p' : null), n = PNM[p.toLowerCase()]; say = { t0: performance.now(), who: col(p), text: m.flag === 'castle' ? '킹과 룩, 자리를 바꿔라!' : v ? n + '! ' + SQN(m.to) + '의 ' + PNM[v.toLowerCase()] + (/n/i.test(v) ? '를' : '을') + ' 쳐라!' : n + ', ' + SQN(m.to) + '로!' }; }
      const wzH = { w: {}, b: {} };
      function wizard(c, x, y, sc, flip) {   // 말을 부리는 마법사 = 내 아바타 (요술 지팡이를 손에 쥐고 명령)
        const AV = window.GoAvatar, av = avs[c]; if (!AV || !av) return; const w = 18 * sc, h = 29 * sc, T = say && say.who === c ? (performance.now() - say.t0) / 1000 : null, k = T == null ? 0 : Math.max(0, 1 - T / 1.1);
        ctx.save(); if (flip) { ctx.translate(x * 2 + w, 0); ctx.scale(-1, 1); } ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 1, w * 0.42, 4, 0, 0, Math.PI * 2); ctx.fill();
        const tip = AV.wizard ? AV.wizard(ctx, av, x, y, sc, T, wzH[c]) : (AV.draw(ctx, av, x, y, sc, { breathe: true, hold: homes }), null);
        if (tip) {   // 지팡이 끝의 빛 · 명령할 때는 별가루가 뿜어져 나감
          const [tx, ty] = tip, now = performance.now() / 1000, rgb = c === 'w' ? '140,230,255' : '255,140,90', r = 5 + Math.sin(now * 3) * 0.8 + k * 15; ctx.globalCompositeOperation = 'lighter';
          const gl = ctx.createRadialGradient(tx, ty, 0, tx, ty, r); gl.addColorStop(0, '#FFFFFF'); gl.addColorStop(0.3, 'rgba(' + rgb + ',.9)'); gl.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
          if (T > 0.26 && T < 1.1) for (let i = 0; i < 9; i++) { const u = (T - 0.26) / 0.84, a = -0.35 + i * 0.13, d = u * (24 + (i * 37 % 23)), s = (1 - u) * (2.4 - (i % 3) * 0.5); ctx.fillStyle = i % 2 ? 'rgba(' + rgb + ',1)' : '#FFE9A8'; ctx.beginPath(); ctx.arc(tx + Math.cos(a) * d, ty + Math.sin(a) * d + u * u * 8, s, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
      }
      function paint3d() {   // 3D 그림 위에 이름·명령·승진 창
        if (!wiz || gone) return; const now = performance.now(); if (now - fitT > 700) { fitT = now; fit3d(); }
        ctx.imageSmoothingEnabled = true; ctx.drawImage(wiz.canvas, 0, 0, W, H); const ci = wiz.cine(), hit = wiz.hit(); if (!started) return; if (hit > 0.03) { ctx.fillStyle = 'rgba(255,240,205,' + (hit * 0.42).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
        const wide = !(canvas.parentElement && canvas.parentElement.clientWidth < canvas.clientWidth * 0.96), me = mode === 'online' ? mine() : 'w', op = me === 'w' ? 'b' : 'w';
        if (ci < 0.98 && wide) { ctx.save(); ctx.globalAlpha = 1 - ci; const sc = 2.4, h = 29 * sc; [[me, 14, 30, false], [op, W - 14 - 18 * sc, 30, true]].forEach(([c, x, y, f]) => { wizard(c, x, y, sc, f); B.tag(ctx, name(c) + (names[c] ? ' · ' + names[c] : ''), f ? W - 58 : 58, 20, 12, st.turn === c && !over ? '#FFD23F' : '#FFFFFF'); void h; }); ctx.restore(); }
        if (ci > 0.01) { const b = 30 * ci; ctx.fillStyle = '#04050C'; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); }
        if (names1 && !over && ci < 0.02) { ctx.save(); wiz.heads().forEach(m => badge(m.t, m.c, m.x, m.y - 6, m.sq === ui.sel)); const vw = seenW(); howBar((W - vw) / 2, vw, false); ctx.restore(); }
        if (say) { const t = (now - say.t0) / 1000, L = ci > 0.3 ? 3 : 1.7; if (t > L) say = null; else if (t > 0) { const al = Math.min(1, t * 7, (L - t) * 3); ctx.save(); ctx.globalAlpha = al; ctx.font = '700 19px "Jua", "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const y = H - 17, tw = ctx.measureText(say.text).width; if (ci < 0.6) { ctx.fillStyle = 'rgba(10,12,34,.8)'; ctx.fillRect(W / 2 - tw / 2 - 16, y - 15, tw + 32, 29); } ctx.fillStyle = say.who === 'w' ? '#FFE9A8' : '#FFB59E'; ctx.fillText(say.text, W / 2, y + 1); ctx.restore(); } }
        if (ui.promo) promoBox();
      }
      const draw = () => {
        ui.check = inCheck(st, st.turn) ? kingSq(st.b, st.turn) : -1;
        if (wiz) { wiz.marks(ui); return; }   // 3D 는 스스로 계속 그림
        B.table(ctx, W, H, 'chess', SIDE, BW);
        B.tag(ctx, '백', homes.w[0], homes.w[1] - mv.size.h * 0.58 - 22, 14); if (names.w) B.tag(ctx, names.w, homes.w[0], homes.w[1] - mv.size.h * 0.58 - 6, 11);
        B.tag(ctx, '흑', homes.b[0], 22, 14); if (names.b) B.tag(ctx, names.b, homes.b[0], homes.b[1] + mv.size.h * 0.42 + 16, 11);
        ctx.save(); ctx.translate(SIDE, 0); drawBoard(ctx, st, ui); ctx.restore();
        if (names1 && started) { ctx.save(); const an = ui.anim; for (let i = 0; i < 64; i++) if (st.b[i] && i !== ui.hide && !(an && an.moves.some(m => m.to === i))) badge(st.b[i].toLowerCase(), col(st.b[i]), SIDE + X(i) * S + S / 2, Y(i) * S + S - 8, i === ui.sel); /* 안내 줄은 갈 수 있는 칸(특히 잡을 말)을 가리지 않는 쪽에 */ const hit = y => (ui.targets || []).reduce((n, m) => n + (Y(m.to) !== y ? 0 : st.b[m.to] ? 20 : 1), 0), up = ui.sel >= 32, A = hit(0), Z = hit(7); howBar(SIDE, BW, A === Z ? up : A < Z); ctx.restore(); }
        mv.draw(ctx);
        if (ui.promo) promoBox();
      };
      function promoBox() {   // v381 학생 피드백 12/8: 폰 승진 때 퀸·룩·비숍·나이트 고르기 (언더프로모션)
        const c = st.turn, bx = SIDE + BW / 2 - 2 * (S + 12), by = H / 2 - S / 2 - 22;
        ctx.fillStyle = 'rgba(11,14,34,.82)'; ctx.fillRect(SIDE, 0, BW, H);
        ctx.fillStyle = '#1D2340'; ctx.fillRect(bx - 14, by - 34, 4 * (S + 12) + 16, S + 70); ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3; ctx.strokeRect(bx - 14, by - 34, 4 * (S + 12) + 16, S + 70);
        ctx.font = '700 16px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#FFD23F'; ctx.fillText('무엇으로 승진할까요?', SIDE + BW / 2, by - 12);
        PROMO.forEach((t, k) => { const x = bx + k * (S + 12); ctx.fillStyle = '#FFE48A'; ctx.fillRect(x, by, S, S); drawPiece(ctx, c === 'w' ? t.toUpperCase() : t, x + 4, by + 2, S - 8); B.tag(ctx, PROMO_NM[t], x + S / 2, by + S + 14, 12); });
      }
      const PROMO = ['q', 'r', 'b', 'n'], PROMO_NM = { q: '퀸', r: '룩', b: '비숍', n: '나이트' };
      function promoAt(x, y) { const bx = SIDE + BW / 2 - 2 * (S + 12), by = H / 2 - S / 2 - 22; if (y < by || y > by + S) return null; const k = Math.floor((x - bx) / (S + 12)); return k >= 0 && k < 4 && x - bx - k * (S + 12) <= S ? PROMO[k] : null; }
      // 말 하나를 아바타가 옮김: 집는 순간 원래 칸에서 사라지고, 내려놓는 순간 수가 둬짐
      function carry(m, done) {
        busy = true;
        if (wiz) {   // 3D: 석상이 스스로 움직이고 싸움 · 칸에 닿는 순간 수가 둬짐
          const my = ++tk, d = pend = { m, done, placed: false }; command(m); ui.sel = -1; ui.targets = []; draw();
          wiz.move(m, st.b, make(st, m).b, () => { if (my !== tk) return; d.placed = true; play(m, true); draw(); }).then(() => { if (my !== tk) return; pend = null; busy = false; if (!over) done(); });
          return;
        }
        const p = st.b[m.from], who = col(p);
        mv.add({ who, from: cellXY(m.from), to: cellXY(m.to), piece: (cx, x2, y2) => drawPiece(cx, p, x2 - (S - 12) / 2, y2 - (S - 12) / 2 - 6, S - 12),
          onPick: () => { ui.hide = m.from; ui.sel = -1; ui.targets = []; draw(); },
          onPlace: () => { ui.hide = -1; play(m, true); draw(); },
          onDone: () => { busy = mv.busy(); if (!over) done(); } });
      }
      function turnText() {
        if (over) return;
        const chk = ui.check >= 0 ? ' · 체크!' : '';
        const who = mode === 'ai' ? (st.turn === 'w' ? '내 차례 (백)' : '컴퓨터 생각 중… (흑)') : mode === 'online' ? (human() ? '내 차례 (' + name(st.turn) + ')' : '상대 차례… (' + name(st.turn) + ')') : name(st.turn) + ' 차례';
        hooks.onTurn({ text: who + chk + ' · ' + Math.ceil(st.moves / 2 + 0.5) + '번째 수', side: st.turn === 'w' ? 0 : 1 });
      }
      let raf = 0;
      function animate() { cancelAnimationFrame(raf); const tick = () => { draw(); if (ui.anim && performance.now() - ui.anim.t0 < ANIM_MS) raf = requestAnimationFrame(tick); else { ui.anim = null; draw(); } }; raf = requestAnimationFrame(tick); }
      function play(m, carried) {
        const before = st.b.slice(), cap = m.cap; log.push([m.from, m.to, m.promo || 0]); st = make(st, m);   // v62 기보 (칸 번호 0~63)
        ui.last = m; ui.sel = -1; ui.targets = [];
        // 움직임 그리기 준비: 옮긴 말(캐슬링이면 룩도) · 잡힌 말
        const mv = [{ from: m.from, to: m.to, p: st.b[m.to] }];
        before.forEach((p, i) => { if (p && i !== m.from && !st.b[i] && col(p) === col(before[m.from])) { const j = st.b.findIndex((q, k) => q === p && !before[k]); if (j >= 0) mv.push({ from: i, to: j, p }); } });
        const capAt = before[m.to] ? m.to : before.findIndex((p, i) => p && !st.b[i] && i !== m.from && col(p) !== col(before[m.from]));
        const slide = carried ? mv.slice(1) : mv;   // 아바타가 옮긴 말은 미끄러지지 않음 (캐슬링 룩 · 잡힌 말만)
        ui.anim = !wiz && ANIM_MS > 0 && (slide.length || capAt >= 0) ? { t0: performance.now(), moves: slide, cap: capAt >= 0 ? before[capAt] : null, capAt } : null;
        if (ui.anim) animate();
        if (m.promo && hooks.onToast) hooks.onToast('폰이 ' + ({ q: '퀸', r: '룩', b: '비숍', n: '나이트' }[m.promo] || '퀸') + '(으)로 승진했어요!');
        else if (m.flag === 'castle' && hooks.onToast) hooks.onToast('캐슬링!');
        void cap;
      }
      function after() {
        draw();
        const s = status(st);
        if (s) { const w = s.winner === 'w' ? 0 : s.winner === 'b' ? 1 : -1; return end(w, s.winner ? s.why + '! ' + name(s.winner) + ' 승' : s.why + ' — 무승부'); }
        turnText();
        if (mode === 'ai' && st.turn === 'b') {
          busy = true;
          if (wiz) { ai = ai || brain(); const my = tk; ai.ask(st, level, m => { if (gone || over || my !== tk) return; if (!m) { busy = false; return after(); } carry(m, after); }); return; }
          timer = B.think(() => { const m = aiMove(st, level); if (!m) { busy = false; return after(); } carry(m, after); }, 250);
        }
      }
      function end(w, msg) {
        over = true; mv.clear(); busy = false; ui.hide = -1; clock.stop(); draw();
        hooks.onTurn({ text: msg, side: -1 });
        const tell = () => hooks.onOver({ winner: w, message: msg, moves: st.moves, duration_sec: clock.sec(), extra: { moves: st.moves }, record: { side, moves: log.slice() } });
        if (!wiz || w < 0 || !/체크메이트/.test(msg)) return tell();   // 3D 체크메이트: 진 왕이 무너지는 장면을 보여 준 뒤 결과 창 (화면을 나가면 바로 알림)
        overT = () => { const f = overT; overT = null; clearTimeout(timer); if (f) tell(); }; const mine0 = overT; timer = setTimeout(() => { if (overT === mine0) mine0(); }, 7000);
        say = { t0: performance.now() + 500, who: w === 0 ? 'w' : 'b', text: '체크메이트!' };
        wiz.finale(w === 0 ? 'b' : 'w').then(() => { if (overT === mine0) mine0(); });
      }
      let grab = null, dragged = false;
      const off = B.pointer(canvas, W, H, (t, x, y, e) => {
        if (wiz) {   // 끌면 돌려 보기 · 싸움 장면에서 누르면 빨리 넘기기
          if (t === 'down') { grab = [x, y, x, y]; dragged = false; return; }
          if (t === 'move') { if (!grab || !e || !e.buttons) return; if (!dragged && Math.hypot(x - grab[0], y - grab[1]) < 9) return; dragged = true; if (!ui.promo) wiz.orbit(x - grab[2], y - grab[3]); grab[2] = x; grab[3] = y; return; }
          if (t !== 'up') return; const d = dragged; grab = null; dragged = false; if (d) return; if (wiz.busy()) { wiz.skip(); return; }
        }
        if (t !== 'up' || over || busy || !human()) return;
        if (ui.promo) {   // v381 승진 고르기 창: 고르면 그 말로 두고, 바깥을 누르면 취소
          const t = promoAt(x, y), m0 = ui.promo; ui.promo = null;
          if (t) { const m = Object.assign({}, m0, { promo: t }); send({ from: m.from, to: m.to, promo: t }); ui.sel = -1; ui.targets = []; carry(m, after); return turnText(); }
          draw(); return;
        }
        let i = -1;
        if (wiz) {
          const k = wiz.pick(x, y), own = j => j >= 0 && st.b[j] && col(st.b[j]) === st.turn, tg = j => ui.targets.some(mm => mm.to === j);
          i = tg(k.man) ? k.man : own(k.man) && k.man !== ui.sel ? k.man : tg(k.floor) ? k.floor : k.man >= 0 ? k.man : k.floor;
          if (i < 0) { ui.sel = -1; ui.targets = []; draw(); return; } if (own(i) && i !== ui.sel) wiz.sfx.play('select');
        } else if (x < SIDE || x >= SIDE + BW) return;
        else i = sq(Math.min(7, Math.floor((x - SIDE) / S)), Math.min(7, Math.floor(y / S)));
        const m = ui.targets.find(mm => mm.to === i);
        if (m && m.promo) { ui.promo = m; draw(); return; }
        if (m) { send({ from: m.from, to: m.to, promo: m.promo || null }); ui.sel = -1; ui.targets = []; carry(m, after); return turnText(); }
        if (st.b[i] && col(st.b[i]) === st.turn) { ui.sel = i; ui.targets = legal(st).filter(mm => mm.from === i); }
        else { ui.sel = -1; ui.targets = []; }
        draw();
      });
      if (window.__GOGO_QA) window.__GOGO_QA.chess = { st: v => (v ? (st = v) : st), ui: () => ui, draw: () => draw(), log: () => log };   // v381 자동 검사용 (검사 도구가 켰을 때만)
      draw(); buttons(); if (pref('off') !== true) open3d();
      const onImg = () => draw(); window.addEventListener('gogo:img', onImg);
      return {
        get state() { return over ? 'over' : 'playing'; },
        start(o) {
          clearTimeout(timer); overT = null; tk++; pend = null; say = null; started = true; if (ai) ai.drop(); o = o || {}; mode = o.mode || 'ai'; level = o.level || 'normal'; side = o.side || 0;
          mv.clear(); { const pl = B.players(mode, o, side, 'chess', level); avs = { w: pl.av[0], b: pl.av[1] }; mv.setAvatars(avs); names = { w: pl.name[0], b: pl.name[1] }; }
          st = initial(); log = []; ui = { sel: -1, targets: [], last: null, check: -1, hide: -1, promo: null }; over = false; busy = false;
          clock.reset(); clock.start(); if (wiz) { wiz.reset(st.b); wiz.idle(false); wiz.side(mode === 'online' ? side : 0); } hooks.onState('playing'); buttons(); after();
        },
        remote(m) {
          if (over || !m) return;
          if (m.resign) { tk++; pend = null; const loser = mine() === 'w' ? 'b' : 'w'; return end(side, (m.left ? '상대가 나갔어요 · ' : name(loser) + ' 기권 · ') + name(mine()) + ' 승'); }
          let mv = legal(st).find(x => x.from === m.from && x.to === m.to);
          if (mv && mv.promo) mv = Object.assign({}, mv, { promo: 'qrbn'.includes(m.promo) && m.promo ? m.promo : 'q' });   // v381 언더프로모션도 받음
          if (mv) carry(mv, after);
        },
        press(id) {
          if (id === 'names') { names1 = !names1; pref('names', names1); draw(); return buttons(); }
          if (id === 'v2d') { pref('off', true); return close3d(); }
          if (id === 'v3d') { pref('off', false); return open3d(); }
          if (id === 'view' && wiz) { viewI = (viewI + 1) % VIEWS.length; pref('view', VIEWS[viewI][0]); wiz.view(VIEWS[viewI][0]); return buttons(); }
          if (id === 'cut' && wiz) { wiz.short = !wiz.short; pref('short', wiz.short); return buttons(); }
          if (id === 'sfx' && wiz) { wiz.sfx.toggle(); return buttons(); }
          if (id === 'resign' && !over) { clearTimeout(timer); mv.clear(); busy = false; tk++; pend = null; if (ai) ai.drop(); const loser = mode === 'ai' ? 'w' : mode === 'online' ? mine() : st.turn; send({ resign: 1 }); end(loser === 'w' ? 1 : 0, name(loser) + ' 기권 · ' + name(loser === 'w' ? 'b' : 'w') + ' 승'); }
        },
        togglePause() {}, action() {},
        destroy() { if (overT) try { overT(); } catch (e) { /* noop */ } gone = true; tk++; if (wizReady) wizReady.stop(); if (ai) ai.close(); if (wiz) { const w = wiz; wiz = null; w.destroy(); } window.removeEventListener('gogo:img', onImg); clearTimeout(timer); cancelAnimationFrame(raf); mv.clear(); off(); }
      };
    }
  };
})();
