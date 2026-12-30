/*
 * gogo?gogo! — '공부?' 게임 공통 도구 (GoStudy)
 *  - 한글: 글자 나누기, 두음법칙(끝말잇기에서 '력'→'역' 처럼 이어 쓰기)
 *  - 사전: games/study/wordchain/words.txt (전체 낱말) · common.txt (자주 쓰는 낱말) — 처음 필요할 때 한 번만 불러옴
 *  - 혼자 도전 화면: 왼쪽 게임판, 바로 오른쪽 랭킹 (타자연습·사자성어). Ultimate mode 와 같은 모양
 *  - 글씨: 한글이 잘 보이는 Galmuri11 / Pretendard
 */
(function () {
  'use strict';
  const Hub = window.GameHub, AV = window.GoAvatar;
  const $ = (s, r) => (r || document).querySelector(s);

  /* ---------- 한글 ---------- */
  const BASE = 0xAC00;
  const isSyl = ch => { const c = ch.charCodeAt(0); return c >= BASE && c <= 0xD7A3; };
  const split = ch => { const c = ch.charCodeAt(0) - BASE; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; };
  const join = (cho, jung, jong) => String.fromCharCode(BASE + cho * 588 + jung * 28 + jong);
  // 두음법칙: 첫소리 ㄹ → ㄴ(ㅏㅐㅗㅚㅜㅡ 앞) 또는 ㅇ(ㅑㅕㅖㅛㅠㅣ 앞), ㄴ → ㅇ(ㅕㅖㅛㅠㅣ 앞)
  function dueum(ch) {
    if (!ch || !isSyl(ch)) return null;
    const [cho, jung, jong] = split(ch);
    if (cho === 5) {
      if ([2, 6, 7, 12, 17, 20].includes(jung)) return join(11, jung, jong);
      if ([0, 1, 8, 11, 13, 18].includes(jung)) return join(2, jung, jong);
    }
    if (cho === 2 && [6, 7, 12, 17, 20].includes(jung)) return join(11, jung, jong);
    return null;
  }
  // 이 글자로 끝난 낱말 다음에 올 수 있는 첫 글자들
  const starts = last => { const d = dueum(last); return d ? [last, d] : [last]; };

  /* ---------- 사전 ---------- */
  let dictP = null;
  function dict() {
    if (dictP) return dictP;
    const get = f => fetch('games/study/wordchain/' + f + '?v=20261230')   /* 사전을 바꾸면 이 숫자도 올림 */.then(r => { if (!r.ok) throw new Error('사전 파일을 불러오지 못했어요'); return r.text(); });
    dictP = Promise.all([get('words.txt'), get('common.txt')]).then(([a, c]) => {
      const all = new Set(a.split('\n').map(s => s.trim()).filter(Boolean));
      const common = c.split('\n').map(s => s.trim()).filter(Boolean);
      const byFirst = {};   // 첫 글자 → 자주 쓰는 낱말 목록 (컴퓨터가 고를 때)
      common.forEach(w => { (byFirst[w[0]] || (byFirst[w[0]] = [])).push(w); });
      const firstAll = {};  // 첫 글자 → 전체 낱말 수 (막다른 글자 판단)
      all.forEach(w => { firstAll[w[0]] = (firstAll[w[0]] || 0) + 1; });
      return { all, common, byFirst, firstAll, size: all.size };
    }).catch(e => { dictP = null; throw e; });
    return dictP;
  }

  /* ---------- 캔버스 글씨 (한글) ---------- */
  function text(ctx, str, x, y, size, color, align, weight, base) {
    ctx.font = `${weight || 700} ${size}px Galmuri11, Pretendard, "Malgun Gothic", sans-serif`;
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle';
    ctx.fillText(String(str), x, y);
  }
  function round(ctx, x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }

  /* ---------- 혼자 도전 화면 (게임판 + 바로 옆 랭킹) ----------
   * opt: { id, title, tag, sub, w, h, rules: [문장…], cab: 'cab-blue' 등, rankLabel: '최고 기록' 등, fmt: 점수→글자(지뢰찾기 시간) }
   * 돌려줌: { canvas, ov(안내 칸), stage, loadRank(), save(rec) } */
  function soloPage(el, A, opt) {
    el.innerHTML = `
      <div class="ult study-page">
        <div class="play-head"><a class="back" href="#home">← 게임 목록</a><span class="cat ult-tag study-tag">${opt.tag || '공부?'}</span><h1>${opt.title}</h1><span class="small" style="margin:0">${opt.sub || ''}</span></div>
        <div class="ult-grid">
          <div class="ult-stage">
            <div class="cabinet ${opt.cab || 'cab-study'}" style="--cw:${opt.w}px;--ar:${opt.w / opt.h}"><div class="screen"><canvas id="stCanvas" aria-label="${opt.title} 게임 화면"></canvas><div class="overlay" id="stOv"></div></div></div>
            <div class="study-under" id="stUnder"></div>
          </div>
          <aside class="ult-side">
            <div class="panel ult-rank-panel">
              <h3>${opt.title} 랭킹 <small>${opt.rankLabel || '최고 점수'}</small></h3>
              <ol class="rank" id="stRank"><li class="empty">불러오는 중…</li></ol>
              <p class="small ult-mine" id="stMine"></p>
            </div>
            <div class="panel"><h3>규칙</h3><ul class="ult-rules">${opt.rules.map(r => `<li>${r}</li>`).join('')}</ul></div>
          </aside>
        </div>
      </div>`;
    const page = {
      canvas: $('#stCanvas', el), ov: $('#stOv', el), under: $('#stUnder', el),
      async loadRank() {
        const rk = $('#stRank', el), mine = $('#stMine', el); if (!rk) return;
        try {
          const rows = await Hub.leaderboard(opt.id, 10);
          if (!rk.isConnected) return;
          rk.innerHTML = A.rankItems(rows, 'best_score', opt.id); AV.paintAll(rk);
          if (Hub.user) {
            const best = await Hub.myBest(opt.id), all = await Hub.leaderboard(opt.id, 500), pos = all.findIndex(r => r.user_id === Hub.user.id);
            if (mine.isConnected) mine.innerHTML = best ? `내 최고 <b class="num">${opt.fmt ? opt.fmt(best) : A.fmt(best)}</b>${pos >= 0 ? ` · ${pos + 1}위` : ''}` : '아직 내 기록이 없어요. 도전해 보세요!';
          } else if (mine.isConnected) mine.textContent = '로그인하면 내 기록이 랭킹에 올라가요.';
        } catch (e) { rk.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.</li>'; }
      },
      // 기록 저장 → { status, best, newBest, msg }
      async save(rec) {
        if (!Hub.user) return { status: 'guest' };
        try {
          const r = await Hub.submitScore(Object.assign({ game_id: opt.id, result: null, points_delta: 0 }, rec));
          page.loadRank();
          return { status: r.queued ? 'queued' : 'saved', best: r.best, newBest: r.newBest };
        } catch (e) { return { status: 'error', msg: e.message }; }
      },
      // 결과 아래 문구 + (손님) 로그인 버튼
      noteHTML(s) {
        if (!s) return '';
        if (s.status === 'saving') return '<p class="ov-note">기록 저장 중…</p>';
        if (s.status === 'saved') return '<p class="ov-note ok">랭킹에 저장했어요</p>';
        if (s.status === 'queued') return '<p class="ov-note">지금은 오프라인이에요. 연결되면 자동으로 저장돼요.</p>';
        if (s.status === 'error') return `<p class="ov-note bad">${A.esc(s.msg)}</p>`;
        if (s.status === 'guest') return '<p class="ov-note">로그인하면 이 기록이 랭킹에 올라가요.</p><button class="btn btn-primary" type="button" data-st-save>로그인하고 기록 저장</button>';
        return '';
      }
    };
    return page;
  }
  // 내 최고 점수 (로그인: 서버, 손님: 이 기기) — 다시 도전해도 유지
  function bestKeeper(id) {
    const key = 'gogogogo.' + id + '.best';
    const local = () => { try { return +localStorage.getItem(key) || 0; } catch (e) { return 0; } };
    const k = { best: Hub.user ? 0 : local() };
    if (Hub.user) Hub.myBest(id).then(v => { k.best = Math.max(k.best, v || 0); }).catch(() => {});
    k.add = v => { const nb = v > k.best; k.best = Math.max(k.best, v); if (!Hub.user) { try { if (v > local()) localStorage.setItem(key, String(v)); } catch (e) { /* noop */ } } return nb; };
    return k;
  }
  // v34 (플레이어 입장 점검): 낮은 화면(학교 PC 1366×768 등)에서 게임판과 그 아래 버튼·입력칸이 한 화면에 보이게
  //   아래 요소(bottomEl)가 화면 밖이거나 게임판 위가 맨 위 고정 메뉴에 가려지면, 게임판 위쪽을 메뉴 바로 아래로 맞춰 스크롤
  function fitView(stageEl, bottomEl) {
    requestAnimationFrame(() => {
      if (!stageEl || !stageEl.isConnected) return;
      const top = document.querySelector('.top'), th = top ? top.getBoundingClientRect().bottom : 0;
      const sr = stageEl.getBoundingClientRect(), br = (bottomEl || stageEl).getBoundingClientRect();
      if (br.bottom <= innerHeight - 4 && sr.top >= th) return;
      window.scrollTo({ top: Math.max(0, sr.top + scrollY - th - 8), behavior: 'smooth' });
    });
  }
  const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rnd || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // v39: Meshy 배경 그림 (게임 폴더 img/bg.jpg). 그림이 아직 안 왔으면 false → 원래 색으로 그림
  const IMGS = {};
  function pic(src) { if (!IMGS[src]) { const im = new Image(); im.decoding = 'async'; im.src = src; IMGS[src] = im; } return IMGS[src]; }
  function scene(ctx, src, W, H, dim) {
    const im = pic(src); if (!(im.complete && im.naturalWidth)) return false;
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    if (dim) { ctx.fillStyle = 'rgba(10,14,36,' + dim + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore(); return true;
  }
  // 글씨가 잘 보이게 반투명 유리판
  function glass(ctx, x, y, w, h, a) { round(ctx, x, y, w, h, 18, 'rgba(12,16,40,' + (a == null ? 0.7 : a) + ')', 'rgba(255,255,255,.22)', 2); }
  /* v70 최근에 나온 문제 기억 (이 기기, 판이 바뀌어도): 같은 문제가 자꾸 나오지 않게
   *  recent(이름, 최대 개수) → { has(id), add(id) } · 고를 때 recentPick(목록, id 함수, 기억) 으로 안 나온 것부터 */
  function recent(key, cap) {
    const K = 'gogo_seen_' + key; let a = [];
    try { a = JSON.parse(localStorage.getItem(K) || '[]') || []; } catch (e) { a = []; }
    let set = new Set(a);
    return { has: id => set.has(id), add(id) { a = a.filter(x => x !== id); a.push(id); while (a.length > cap) a.shift(); set = new Set(a); try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* noop */ } } };
  }
  function recentPick(list, idOf, R, minFresh) { const fresh = list.filter(x => !R.has(idOf(x))); const from = fresh.length >= (minFresh || 8) ? fresh : list; return from[Math.floor(Math.random() * from.length)]; }

  // v206 그래픽: 문제판 (chalk 칠판 · scroll 두루마리 · hanji 한지 · board 나무판) — 글자 색을 돌려줌
  const PANEL = {
    chalk: { ink: '#FFFFFF', sub: '#D8F5DD', accent: '#FFE066' },
    scroll: { ink: '#3A2410', sub: '#6A4A26', accent: '#B5361F' },
    hanji: { ink: '#1E1A16', sub: '#5A4E40', accent: '#B5361F' },
    board: { ink: '#3A2410', sub: '#6A4A26', accent: '#1E6FD9' },
    snow: { ink: '#FFFFFF', sub: '#DDEBFF', accent: '#FFD23F' }
  };
  function panel(ctx, kind, x, y, w, h, shake) {
    const P = PANEL[kind] || PANEL.chalk; if (shake) x += shake;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + 6, y + 8, w, h);   // 그림자
    if (kind === 'chalk') {
      ctx.fillStyle = '#8A5A2A'; ctx.fillRect(x - 10, y - 10, w + 20, h + 20); ctx.fillStyle = '#B37A3C'; ctx.fillRect(x - 10, y - 10, w + 20, 4); ctx.fillRect(x - 10, y - 10, 4, h + 20);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2F6B43'); g.addColorStop(1, '#245636'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) ctx.fillRect(x + 20 + i * w / 9, y + 12 + (i % 3) * 30, 60, 3);   // 지운 자국
      ctx.fillStyle = '#F4F1E6'; ctx.fillRect(x + w - 70, y + h - 8, 26, 6); ctx.fillStyle = '#FFB3C7'; ctx.fillRect(x + w - 40, y + h - 8, 18, 6);   // 분필
    } else if (kind === 'scroll' || kind === 'hanji') {
      const paper = kind === 'scroll' ? ['#F6E7C1', '#EBD39E'] : ['#FFFDF6', '#F1EADB'];
      const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, paper[1]); g.addColorStop(0.08, paper[0]); g.addColorStop(0.92, paper[0]); g.addColorStop(1, paper[1]);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(120,80,30,.08)'; for (let i = 0; i < 40; i++) ctx.fillRect(x + ((i * 97) % w), y + ((i * 53) % h), 3, 3);
      ctx.fillStyle = '#6B3E1A'; ctx.fillRect(x - 14, y - 12, w + 28, 12); ctx.fillRect(x - 14, y + h, w + 28, 12);   // 위아래 나무 축
      ctx.fillStyle = '#9A6332'; ctx.fillRect(x - 14, y - 12, w + 28, 3); ctx.fillRect(x - 14, y + h, w + 28, 3);
      ctx.fillStyle = '#C9A24A'; [x - 20, x + w + 8].forEach(cx => { ctx.fillRect(cx, y - 14, 12, 16); ctx.fillRect(cx, y + h - 2, 12, 16); });
      if (kind === 'hanji') { ctx.strokeStyle = 'rgba(181,54,31,.55)'; ctx.lineWidth = 2; ctx.strokeRect(x + 12, y + 10, w - 24, h - 20); }
    } else if (kind === 'snow') {
      ctx.fillStyle = 'rgba(16,24,70,.72)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    } else {
      ctx.fillStyle = '#7A4A22'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16); ctx.fillStyle = '#FFF8E6'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore(); return P;
  }
  // v206 반짝 효과 (맞히면 별·꽃가루)
  function burst(list, x, y, n, cols) {
    for (let i = 0; i < (n || 26); i++) { const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260; list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0, life: 0.7 + Math.random() * 0.6, c: (cols || ['#FFD23F', '#FF6B8B', '#7DFFC4', '#8FD3FF', '#FFFFFF'])[i % 5], s: 3 + (i % 3) * 2, star: i % 4 === 0 }); }
  }
  function fxDraw(ctx, list, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]; p.t += dt; if (p.t >= p.life) { list.splice(i, 1); continue; }
      p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); ctx.fillStyle = p.c;
      if (p.star) { const s = p.s + 2; ctx.fillRect(p.x - s, p.y - 1, s * 2, 3); ctx.fillRect(p.x - 1, p.y - s, 3, s * 2); } else ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }
  window.GoStudy = { panel, burst, fxDraw, isSyl, split, join, dueum, starts, dict, text, round, soloPage, bestKeeper, shuffle, fitView, pic, scene, glass, recent, recentPick };
})();
