/* gogo?gogo! — 포털 화면 (홈 · 게임 · 대전 · 상점 · 랭킹 · 내 전적) */
(function () {
  'use strict';
  const Hub = window.GameHub, P = window.GoPixel, AV = window.GoAvatar, BGM = window.GoBGM, SET = window.GoSettings;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  // 게임 썸네일 그리기 (그림을 늦게 불러와도 다시 그림)
  const drawThumbs = root => $$('canvas[data-thumb]', root).forEach(c => { try { const ctx = window.GoPixel.setup(c, 240, 150); window.GoGames[c.dataset.thumb].thumb(ctx, 240, 150); } catch (e) { /* noop */ } });
  let thumbT = 0;
  window.addEventListener('gogo:img', () => { clearTimeout(thumbT); thumbT = setTimeout(() => drawThumbs(document), 120); });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  // 게임별 점수 표시: settings.js 에 scoreText(점수) 가 있으면 그 글자로 (예: 지뢰찾기 = 걸린 시간)
  const sfmt = (gid, v) => { const s = gid && SET.get(gid); return s && s.scoreText ? s.scoreText(v) : fmt(v); };
  const dur = s => s < 60 ? s + '초' : s < 3600 ? Math.floor(s / 60) + '분 ' + (s % 60) + '초' : Math.floor(s / 3600) + '시간 ' + Math.floor(s % 3600 / 60) + '분';
  function ago(iso) {
    if (!iso) return '-';
    const d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 60) return '방금';
    if (d < 3600) return Math.floor(d / 60) + '분 전';
    if (d < 86400) return Math.floor(d / 3600) + '시간 전';
    if (d < 86400 * 7) return Math.floor(d / 86400) + '일 전';
    const t = new Date(iso); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일';
  }

  /* ---------- 게임 목록 (각 게임 폴더의 settings.js 에서 자동으로 모음) ---------- */
  const CATNAME = SET.CATEGORIES;
  const GAMES = SET.list().map(g => Object.assign(Object.create(g), { cat: CATNAME[g.category] || g.category }));
  const SOON = [['벽돌깨기', '액션'], ['플래피 점프', '아케이드']];
  const CATS = ['전체'].concat(Object.values(CATNAME));
  // v125 정비 중 게임(settings.js maint: true)은 목록에 없지만 관리자는 테스트 게임 메뉴에서 들어가 해 볼 수 있음
  const MAINT = SET.listAll().filter(g => g.maint).map(g => Object.assign(Object.create(g), { cat: CATNAME[g.category] || g.category }));
  const gameById = id => GAMES.find(g => g.id === id && !g.battle) || (Hub.isAdmin() ? MAINT.find(g => g.id === id) : undefined);
  const nameOf = id => (SET.get(id) || {}).name || (id === 'rpg_s1' ? 'skillcom RPG 시즌 1' : id);

  /* ---------- 공통 조각 ---------- */
  // 아바타 캔버스 (그린 뒤 AV.paintAll 로 채움)
  // scene = true 이면 배경(옷장에서 고른 배경)까지 그림 — 내 아바타 크게 보이는 곳에만 사용
  const avCanvas = (av, scale, crop, cls, scene) => `<canvas class="av ${cls || ''}" data-avatar="${AV.attr(av)}" data-scale="${scale}" data-crop="${crop || 'full'}" ${scene ? 'data-scene' : ''} aria-hidden="true"></canvas>`;
  // 포인트 변화 문구: gained = 실제 변화, delta = 규칙상 변화
  function pointText(gained, delta) {
    if (gained > 0) return '+' + gained + 'P';
    if (gained < 0) return gained + 'P';
    if (delta < 0) return delta + 'P (보유 0P라 그대로)';
    return '±0P';
  }

  function toast(msg) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 2800);
  }

  function rankItems(rows, valueKey, gid) {
    if (!rows.length) return '<li class="empty">아직 기록이 없어요. 첫 1위가 되어 보세요!</li>';
    const me = Hub.user && Hub.user.id;
    return rows.map((r, i) => `<li class="${r.user_id === me ? 'mine' : ''}"><span class="rk">${i + 1}</span><span class="nm">${avCanvas(r.user_id === me ? Hub.user.avatar : r.avatar, 1.5, 'bust', 'rk-av')}${!r.user_id ? `<span class="nm-t">${esc(r.nickname)}</span>` : `<a class="nm-t" href="#room/${esc(r.user_id)}" title="${esc(r.nickname)}님의 방 구경">${esc(r.nickname)}</a>`}${r.sample ? '<span class="ex">예시</span>' : ''}</span><span class="sc">${valueKey === 'best_score' ? sfmt(gid, r[valueKey]) : fmt(r[valueKey])}${valueKey === 'earned' ? 'P' : ''}</span></li>`).join('');
  }
  function fillRank(el, rows, key, gid) { if (!el || !el.isConnected) return; el.innerHTML = rankItems(rows, key, gid); AV.paintAll(el); }

  function levelBlock(u) {
    const L = Hub.levelInfo(u.earned);
    return `<div class="xp"><div class="wallet"><span>보유 포인트</span><b class="num">${fmt(u.points)}P</b></div><div class="xp-bar" role="progressbar" aria-label="다음 레벨까지" aria-valuenow="${Math.round(L.progress * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(L.progress * 100)}%"></i></div><span>누적 ${fmt(u.earned)}P · Lv.${L.level + 1}까지 ${fmt(L.toNext)}P</span></div>`;
  }

  /* v113 상점 잠시 쉬기 (선생님 11/10): true 면 메뉴 '상점' 앞에 자물쇠 · 누를 수 없음 · 주소로 들어와도 안내만 (관리자는 들어갈 수 있음)
   *  다시 열려면 false 로 바꾸고 버전 올리기 */
  const SHOP_CLOSED = false;   // v392 선생님 12/21 '상점도 다시 열자' (레고식 새 아바타) · 옛 메모:   // v277 선생님 12/4: 새 아바타(레고식) 만드는 동안 상점 '업데이트 중' (v123 11/12 에 다시 열었던 것을 다시 잠금)
  const shopLocked = () => SHOP_CLOSED && !Hub.isAdmin();
  function lockShopNav() {
    const a = document.querySelector('.nav a[data-nav="shop"]'); if (!a) return;
    a.classList.toggle('nav-locked', SHOP_CLOSED);
    if (SHOP_CLOSED) { a.innerHTML = '<span class="nav-lock" aria-hidden="true">🔒</span>상점<span class="nav-upd">업데이트중</span>'; a.setAttribute('aria-disabled', String(shopLocked())); a.title = shopLocked() ? '상점은 업데이트 중이에요' : '상점 업데이트 중 (관리자만 들어갈 수 있어요)'; }
  }
  document.addEventListener('click', e => {   // 잠긴 상점 메뉴·링크 누르면 안내만
    const a = e.target.closest('a[href^="#shop"]'); if (!a || !shopLocked()) return;
    e.preventDefault(); toast('🔒 상점은 업데이트 중이에요. 새 아바타와 함께 다시 열게요!');
  }, true);

  /* ---------- 헤더 ---------- */
  function renderUserChip() {
    const u = Hub.user, el = $('#userChip');
    const na = $('#navAdmin'); if (na) na.hidden = !Hub.isAdmin();
    const nt = $('#navTest'); if (nt) nt.hidden = !Hub.isAdmin();   // v70 테스트 게임 (관리자만)
    lockShopNav();
    if (u) {
      el.innerHTML = `<a class="who" href="#my">${avCanvas(u.avatar, 2.5, 'bust', 'chip-av')}<span class="who-n">${esc(u.nickname)}</span><span class="lv">Lv.${Hub.levelInfo(u.earned).level}</span><span class="pt num">${fmt(u.points)}P</span></a><button class="btn btn-sm chip-out" type="button" data-logout>로그아웃</button>`;
      AV.paintAll(el);
    } else {
      el.innerHTML = '<button class="btn btn-sm" type="button" data-auth="login">로그인</button><button class="btn btn-sm btn-primary" type="button" data-auth="signup">회원가입</button>';
    }
  }
  function setNav(name) {
    $$('.nav a').forEach(a => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  /* ---------- 인증 모달 ---------- */
  let afterAuth = null;
  function openAuth(tab, cb) {
    afterAuth = cb || null;
    $('#authModal').hidden = false;
    setTab(tab || 'login');
    $('#loginErr').hidden = true; $('#signupErr').hidden = true;
    setTimeout(() => (tab === 'signup' ? $('#su-id') : $('#li-id')).focus(), 30);
  }
  window.GoOpenAuth = (tab, cb) => openAuth(tab, cb);   // v203 RPG 손님 경고에서 로그인 창 열기
  // 창을 닫으면 입력한 아이디·비밀번호를 지움 (학교 공용 PC 대비)
  function closeAuth() { $('#authModal').hidden = true; afterAuth = null; $('#loginForm').reset(); $('#signupForm').reset(); $('#loginErr').hidden = true; $('#signupErr').hidden = true; const nm = $('#suNickMsg'); if (nm) nm.hidden = true; }
  function setTab(t) {
    $('#tabLogin').setAttribute('aria-selected', String(t === 'login'));
    $('#tabSignup').setAttribute('aria-selected', String(t === 'signup'));
    $('#loginForm').hidden = t !== 'login'; $('#signupForm').hidden = t !== 'signup';
  }
  function showErr(el, msg) { el.textContent = msg; el.hidden = false; }
  async function doLogin(username, password, errEl, btn) {
    btn.disabled = true;
    try {
      await Hub.signIn({ username, password });
      toast(Hub.user.nickname + '님, 어서 와요!');
      return true;
    } catch (e) { showErr(errEl, e.message); return false; }
    finally { btn.disabled = false; }
  }
  /* v112 기본 아바타(남/여)를 아직 안 고른 회원: 한 번 무료로 고르는 창 (이 창을 닫으면 이 탭에서는 다시 안 띄움) */
  let gAsked = false;
  function askGender(u) {
    if (!u || (u.avatar && u.avatar.g) || gAsked || document.getElementById('genderModal')) return;
    gAsked = true;
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'genderModal';
    m.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="gTitle">
      <button class="modal-x" type="button" data-gclose aria-label="닫기">×</button>
      <h2 id="gTitle" class="modal-title">기본 아바타 고르기</h2>
      <p class="small" style="margin:6px 0 12px"><b>처음 한 번은 무료</b>로 골라요. 그 뒤에 바꾸려면 상점의 <b>성별 변환권(${Hub.GENDER_PRICE || 100}P)</b>이 필요해요.</p>
      <div class="gpick" role="radiogroup" aria-label="기본 아바타">
        <button type="button" role="radio" aria-checked="false" data-g="m"><img src="avatar/pup/pre_m.png?v=407" alt="" width="54" height="117"><b>남자</b></button>
        <button type="button" role="radio" aria-checked="false" data-g="f"><img src="avatar/pup/pre_f.png?v=407" alt="" width="53" height="115"><b>여자</b></button>
      </div>
      <p class="err" id="gErr" hidden></p>
      <button class="btn btn-primary btn-block" type="button" data-gok style="margin-top:12px">이걸로 할게요</button>
      <p class="small" style="margin:8px 0 0">고른 모습은 상점·내 방·모든 게임에 똑같이 나와요. 머리와 옷은 상점에서 바꿀 수 있어요.</p>
    </div>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    m.querySelector('[data-gclose]').addEventListener('click', close);
    m.querySelector('[data-gok]').addEventListener('click', async ev => {
      const sel = m.querySelector('[data-g][aria-checked="true"]'), er = m.querySelector('#gErr');
      if (!sel) { er.hidden = false; er.textContent = '남자 또는 여자를 골라 주세요.'; return; }
      ev.target.disabled = true;
      try { await Hub.chooseGender(sel.dataset.g); close(); toast(sel.dataset.g === 'm' ? '남자 기본 아바타로 정했어요!' : '여자 기본 아바타로 정했어요!'); }
      catch (e2) { er.hidden = false; er.textContent = e2.message; ev.target.disabled = false; }
    });
  }
  function bindAuth() {
    $('#authModal').addEventListener('click', e => { if (e.target.id === 'authModal' || e.target.closest('[data-close]')) closeAuth(); });
    $$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
    $('#loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const ok = await doLogin($('#li-id').value, $('#li-pw').value, $('#loginErr'), e.submitter || $('#loginForm button'));
      if (ok) { const cb = afterAuth; closeAuth(); $('#li-pw').value = ''; cb && cb(); }
    });
    // v285 닉네임 중복 확인 버튼: 확인한 닉네임(nickOk)과 지금 칸이 같아야 가입됨
    let nickOk = null;
    const nickMsg = (t, cls) => { const m = $('#suNickMsg'); m.textContent = t; m.className = 'nick-msg' + (cls ? ' ' + cls : ''); m.hidden = !t; };
    $('#su-nick').addEventListener('input', () => { if (nickOk !== null) { nickOk = null; nickMsg('닉네임이 바뀌었어요. [중복 확인]을 다시 눌러 주세요.', 'warn'); } });
    $('#suNickChk').addEventListener('click', async () => {
      const b = $('#suNickChk'); if (b.disabled) return;
      b.disabled = true; nickMsg('확인하는 중…', 'wait'); nickOk = null;
      try { const r = await Hub.checkNick($('#su-nick').value); if (r.ok) { nickOk = r.nickname.toLowerCase(); $('#signupErr').hidden = true; } nickMsg((r.ok ? '✔ ' : '✖ ') + (r.nickname && r.ok ? '‘' + r.nickname + '’ ' : '') + r.msg, r.ok ? 'ok' : 'bad'); }
      finally { b.disabled = false; }
    });
    $('#su-nick').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#suNickChk').click(); } });
    $('#signupForm').addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('#signupErr'), btn = e.submitter || $('#signupForm button');
      if ($('#su-pw').value !== $('#su-pw2').value) return showErr(err, '비밀번호 확인이 일치하지 않아요.');
      const sg = $('#suGender [aria-checked="true"]'); if (!sg) return showErr(err, '기본 아바타(남자·여자)를 골라 주세요.');   // v112
      if (nickOk !== Hub.cleanNick($('#su-nick').value).toLowerCase()) { nickMsg('', ''); return showErr(err, '닉네임 옆 [중복 확인] 버튼을 눌러 주세요.'); }   // v285
      gAsked = true;   // 가입 중에는 '처음 고르기' 창을 띄우지 않음
      btn.disabled = true;
      try {
        await Hub.signUp({ username: $('#su-id').value, nickname: $('#su-nick').value, password: $('#su-pw').value });
        try { await Hub.chooseGender(sg.dataset.g); } catch (ge) { console.warn(ge); }   // v112 (서버 SQL 전이면 다음 접속 때 다시 물어봄)
        toast('가입 완료! 기본 아바타가 만들어졌어요. 상점에서 꾸며 보세요.');
        const cb = afterAuth; closeAuth(); $('#signupForm').reset(); cb && cb();
      } catch (ex) { showErr(err, ex.message); }
      finally { btn.disabled = false; }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#authModal').hidden) closeAuth(); });
    // v112 남/여 고르기 버튼 (가입 폼 · 처음 고르기 창 공통)
    document.addEventListener('click', e => {
      const b = e.target.closest('.gpick [data-g]'); if (!b) return;
      b.parentNode.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    });
    Hub.onChange(u => { if (u && u.avatar && u.avatar.g) { const gm = document.getElementById('genderModal'); if (gm) gm.remove(); } askGender(u); });
    askGender(Hub.user);
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-auth]'); if (a) { e.preventDefault(); openAuth(a.dataset.auth); }
      const lo = e.target.closest('[data-logout]'); if (lo) { e.preventDefault(); Hub.signOut().then(() => toast('로그아웃했어요.')); }
    });
  }

  /* ---------- 화면 공통 ---------- */
  const view = () => $('#view');
  let cleanups = [];
  /* v174 같은 아이디로 같은 게임을 두 곳에서 하지 못하게 (선생님 11/22) — 다른 게임·다른 화면은 괜찮음
   *  게임 화면에 들어가면 실시간 채널 'lock-게임id' 에 {uid, cid(이 탭), at(들어온 때)} 를 알림.
   *  같은 uid 가 먼저(at 이 더 이른) 들어와 있으면 → 나중에 들어온 쪽이 경고창 + 게임 목록으로 */
  function playLock(gid) {
    if (!Hub.user || !Hub.channel) return () => {};
    const me = { uid: Hub.user.id, cid: Hub.clientId, at: Date.now(), g: gid };
    let done = false, ch = null;
    const check = list => {
      if (done) return;
      const older = (list || []).find(p => p && p.uid === me.uid && p.cid && p.cid !== me.cid && (+p.at < me.at || (+p.at === me.at && p.cid < me.cid)));
      if (!older) return;
      done = true; try { ch.leave(); } catch (e) { /* noop */ }
      if ((location.hash || '').replace(/^#/, '') === gid) { leaveOk = true; location.hash = '#home'; }
      setTimeout(() => lockAlert(Hub.user ? Hub.user.nickname : '', nameOf(gid)), 50);
    };
    try { ch = Hub.channel('lock-' + gid, { onPeers: check }); ch.track(me); } catch (e) { return () => {}; }
    return () => { done = true; try { ch.leave(); } catch (e) { /* noop */ } };
  }
  function lockAlert(nick, gname) {
    const old = document.getElementById('lockModal'); if (old) old.remove();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'lockModal';
    m.innerHTML = `<div class="modal-card lock-card" role="alertdialog" aria-modal="true" aria-labelledby="lkTitle">
      <h2 id="lkTitle" class="modal-title">⚠️ 게임 접속 불가</h2>
      <p class="lock-msg"><b>${esc(nick)}</b>님은 이미 <b>${esc(gname)}</b> 게임을 하고 있습니다. 그래서 게임 접속이 안됩니다.</p>
      <p class="small" style="margin:6px 0 4px">같은 아이디로는 한 게임을 한 곳에서만 할 수 있어요. 다른 곳의 게임을 끄고 다시 들어와 주세요.</p>
      <p class="lock-wait">⏱ 인터넷이 끊기거나 창이 갑자기 꺼진 경우에는 <b>30초 뒤에 다시 접속해 주세요.</b></p>
      <button class="btn btn-primary btn-block" type="button" data-lkok>확인</button>
    </div>`;
    document.body.appendChild(m);
    m.querySelector('[data-lkok]').addEventListener('click', () => m.remove());
    m.querySelector('[data-lkok]').focus();
  }
  function cleanup() { cleanups.forEach(f => { try { f(); } catch (e) { /* noop */ } }); cleanups = []; }
  let current = 'home';

  /* ---------- 홈 ---------- */
  const TD = window.GoToday || { on: null, route() {} };   // v429 js/today.js — v438 선생님 12/25 "오늘 할일 그냥 없애줘": 첫 화면 칸을 빼고 파일도 불러오지 않음
  let homeCat = '전체', homeRankGame = 'battle';
  async function renderHome() {
    current = 'home'; setNav('home');
    view().innerHTML = `
      <div class="home">${XMAS ? '<div class="xsnow" aria-hidden="true"><i></i><i></i><b class="x-sleigh"></b></div><i class="x-garland" aria-hidden="true"></i>' : ''}
        <div class="home-main">${XMAS ? '<div class="xdeco" aria-hidden="true"><i class="x-cap"></i><i class="x-wreath"></i><i class="x-holly"></i></div>' : ''}
          <section class="hero hero-img" id="heroBox" aria-roledescription="carousel" aria-label="이벤트 · 업데이트 소개">
            <div class="hero-slides" id="heroSlides" aria-live="polite"></div>
            <div class="hero-timer" aria-hidden="true"><i id="heroBar"></i></div>
          </section>
          ${eventHTML()}
          <section aria-labelledby="gamesTitle">
            <div class="sec-head">
              <h2 id="gamesTitle">게임 목록</h2>
              <div class="cats" id="cats">${CATS.map(c => `<button type="button" aria-pressed="${c === homeCat}" data-cat="${c}">${c}</button>`).join('')}</div>
            </div>
            <div class="grid" id="gameGrid"></div>
          </section>
        </div>
        <aside class="side">
          <div class="panel" id="accountBox"></div>
          <div class="panel side-rank">
            <h3>게임별 랭킹 <small>최고 점수</small></h3>
            <div class="mini-tabs" id="rankTabs">${GAMES.filter(g => !g.testOnly).map(g => `<button type="button" data-g="${g.id}" aria-pressed="${g.id === homeRankGame}">${g.name}</button>`).join('')}</div>
            <ol class="rank" id="rankList"><li class="empty">불러오는 중…</li></ol>
          </div>
          ${XMAS ? '<div class="xtree-box" aria-hidden="true"><span class="xt-sign">Merry Christmas!</span><i class="xt-glow"></i><i class="xt-glow g2"></i></div>' : ''}
        </aside>
      </div>`;
    renderGrid();
    renderAccountBox();
    startHeroRain();
    $('#cats').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      homeCat = b.dataset.cat; $$('#cats button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderGrid();
    });
    $('#rankTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      homeRankGame = b.dataset.g; $$('#rankTabs button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); loadHomeRank();
    });
    loadHomeRank();
    loadEventRank();
  }

  /* ---------- 홈 이벤트 칸 (맨 위 소개와 게임 목록 사이) ----------
   * settings.js 에 event: true 인 게임 (지금은 Ultimate mode). 왼쪽 소개·도전 버튼, 오른쪽 바로 랭킹 TOP 5 */
  // v211: eventFrom ~ eventUntil (한국 시간 그날 0시 기준) 안에서만 보임 → 12월 1일 0시에 저절로 바뀜. eventOrder 순서(왼쪽부터)
  const kstDay = d => Date.parse(d + 'T00:00:00+09:00');
  const evOn = s => s.event && !s.hidden && (!s.eventFrom || Date.now() >= kstDay(s.eventFrom)) && (!s.eventUntil || Date.now() < kstDay(s.eventUntil));
  // v438 eventEnd = 이벤트 마지막 날. 순위는 그날 밤 12시까지 낸 기록만 셈 (칸을 내리는 것은 선생님이 말씀하실 때 event: false)
  const evEndMs = s => s.eventEnd ? kstDay(s.eventEnd) + 864e5 : 0;
  const dayText = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
  function eventBigHTML(s) {   // v438 그림이 크게 나오는 이벤트 칸 (settings.js 의 eventBig)
    const over = evEndMs(s) && Date.now() >= evEndMs(s);
    return `
      <section class="event-box event-big" style="--ev-art:url('${new URL(s.eventBig + '?v=438', location.href).href}')" aria-label="이벤트 ${esc(s.name)}">
        <a class="evb-art" href="#${s.id}" tabindex="-1" aria-hidden="true"></a>
        <div class="event-copy">
          <span class="event-tag">EVENT</span>
          <h2>${esc(s.eventTitle || s.name)}</h2>
          <p>${s.eventDesc || esc(s.blurb)}</p>
          <dl class="evb-info"><div><dt>기간</dt><dd>${over ? '이벤트가 끝났어요' : dayText(s.eventEnd) + '까지'}</dd></div>${s.eventPrize ? `<div><dt>상품</dt><dd>${esc(s.eventPrize)}</dd></div>` : ''}</dl>
          <div class="event-btns"><a class="btn btn-sun" href="#${s.id}">${over ? '게임하기' : '도전하기'} ▶</a><span class="event-mine" data-event-mine="${s.id}"></span></div>
        </div>
        <div class="event-rank">
          <h3>이벤트 랭킹 TOP 5</h3>
          <ol class="rank" data-event-rank="${s.id}"><li class="empty">불러오는 중…</li></ol>
        </div>
      </section>`;
  }
  const eventGames = () => SET.listAll().filter(evOn).sort((a, b) => (a.eventOrder || 9) - (b.eventOrder || 9));
  function eventHTML() {
    const evs = eventGames(), duo = evs.length > 1;
    const html = evs.map(s => s.eventBig && !duo ? eventBigHTML(s) : `
      <section class="event-box${duo ? ' event-half' : ''}${s.eventArt ? ' has-art' : ''}"${s.eventArt ? ` style="--ev-art:url('${new URL(s.eventArt + '?v=211', location.href).href}')"` : ''} aria-label="이벤트 ${esc(s.name)}">
        <div class="event-copy">
          <span class="event-tag">EVENT</span>
          <h2>${esc(s.eventTitle || s.name)}</h2>
          <p>${s.eventDesc || esc(s.blurb)}</p>
          <div class="event-btns"><a class="btn btn-sun" href="#${s.id}">도전하기 ▶</a><span class="event-mine" data-event-mine="${s.id}"></span></div>
        </div>
        <div class="event-rank">
          <h3>${s.eventRankFrom && s.eventFrom ? (+s.eventFrom.slice(5, 7)) + '월 ' : ''}랭킹 TOP 5</h3>
          <ol class="rank" data-event-rank="${s.id}"><li class="empty">불러오는 중…</li></ol>
        </div>
      </section>`).join('');
    return duo ? `<div class="event-duo">${html}</div>` : html;
  }
  async function loadEventRank() {
    for (const s of eventGames()) {
      const el = $(`[data-event-rank="${s.id}"]`), mine = $(`[data-event-mine="${s.id}"]`);
      try {
        // v211: eventRankFrom 이면 이벤트 시작(eventFrom 0시) 뒤 기록으로만 순위 · 내 최고도 그 기간
        const since = s.eventRankFrom && s.eventFrom ? new Date(kstDay(s.eventFrom)).toISOString() : null;
        const until = evEndMs(s) ? new Date(evEndMs(s)).toISOString() : null, mon = s.eventBig ? '' : `${since ? (+s.eventFrom.slice(5, 7)) + '월 ' : ''}`;
        const top = since ? await Hub.topSince(s.id, since, 5, until) : null;
        if (since && !top.length && el && el.isConnected) el.innerHTML = '<li class="empty">아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!</li>';
        else fillRank(el, since ? top : await Hub.leaderboard(s.id, 5), 'best_score', s.id);
        const best = Hub.user ? (since ? await Hub.myBestSince(s.id, since, until) : await Hub.myBest(s.id)) : null;
        if (mine && mine.isConnected) mine.innerHTML = Hub.user ? (best ? `${mon}내 최고 <b class="num">${sfmt(s.id, best)}</b>` : (since ? '이번 이벤트 기록이 아직 없어요' : '아직 도전 기록이 없어요')) : '로그인하면 랭킹에 올라가요';
      } catch (e) { if (el && el.isConnected) el.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.</li>'; }
    }
  }

  // v157 카드 그림 = 실제 게임 화면 (img/thumbs/게임id.jpg · 640×400). 없으면 예전처럼 코드로 그린 그림
  const THUMB_IMG = {};
  ['rpg', 'scfight', 'battle', 'p512', 'mines', 'snake', 'dodge', 'omok', 'janggi', 'chess', 'alkkagi', 'volley', 'tennis', 'soccer', 'fight', 'mecha', 'sky', 'wordchain', 'typing', 'idiom', 'english', 'history', 'gugu'].forEach(id => { THUMB_IMG[id] = 'img/thumbs/' + id + '.jpg'; });
  const THUMB_V = { rpg: 256, battle: 205, p512: 205, mines: 205, snake: 445, dodge: 206, omok: 206, janggi: 453, chess: 442, alkkagi: 450, english: 206, history: 206, idiom: 206, wordchain: 206, typing: 206, volley: 446, tennis: 446, soccer: 512, fight: 208, mecha: 441 };   // v205 그래픽 업그레이드한 게임은 새 카드 사진
  // v330 선생님 12/14: 대표 카드 RPG = 실제 게임 영상(염라대왕 · 와키자카 · 히데요시 · 요괴왕 14초, 소리 없음) + 'BETA TEST 시즌1' 표시
  const HERO_VID = { rpg: 'img/thumbs/rpg_play' };   // .webm(크롬·엣지) · .mp4(아이폰)
  const HERO_BETA = { rpg: 'BETA TEST 시즌2' };
  /* v422 선생님 12/24 16:41: 방학이라 긴급 점검으로 시즌 2 를 일찍 연 까닭 안내 (로그인하면 이 기기에서 한 번 저절로 · 내릴 때는 이 함수와 아래 부르는 한 줄을 뺌) */
  function season2Note() {
    if (document.getElementById('s2Modal')) return;
    try { localStorage.setItem('gogo.note.s2open', '1'); } catch (e) { /* noop */ }
    const back = document.activeElement, m = document.createElement('div'); m.className = 'modal'; m.id = 's2Modal';
    m.innerHTML = `<div class="modal-card s2n" role="dialog" aria-modal="true" aria-labelledby="s2Title" tabindex="-1">
      <button class="modal-x" type="button" data-s2x aria-label="닫기">×</button>
      <h2 id="s2Title" class="modal-title">skillcom RPG<br>시즌 2를 일찍 열었어요</h2>
      <p>방학이라 <b>긴급 점검</b>을 하면서 12월 24일에 시즌 2를 바로 열었어요. 시즌 1을 12월 31일까지 한다고 했는데 미리 알려 주지 못해 미안해요. <b>다음에는 꼭 미리 알려 줄게요.</b></p>
      <h3>처음으로 돌아갔어요</h3>
      <p>환생, 스탯, 스킬, 던전 기록, 타이틀, 랭킹, 입은 장비, 가방, 창고예요. 고장이 아니라 시즌 2가 시작된 거예요.</p>
      <h3>그대로 있어요</h3>
      <p>시즌 1 레벨을 이어서 해요. 시즌 1에서 한 번이라도 환생했으면 Lv.100으로 시작해요. 골드, 펫, 늘린 가방 칸 수도 그대로예요.</p>
      <h3>시즌 1 보상</h3>
      <p>시즌 1에서 깬 던전의 전설 펫 가운데 한 마리를 골라 받아요. 고를 전설 펫이 없으면 희귀 펫 선택 상자를 받아요.</p>
      <div class="s2n-btn"><a class="btn btn-primary" href="#rpg" data-s2x>시즌 2 모험하기</a><button class="btn btn-sun" type="button" data-s2x>확인했어요</button></div>
    </div>`;
    document.body.appendChild(m);
    const key = e => { if (e.key === 'Escape') close(); };
    const close = () => { m.remove(); document.removeEventListener('keydown', key); window.removeEventListener('hashchange', close); if (back && back.isConnected) back.focus(); };
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-s2x]')) close(); });
    document.addEventListener('keydown', key); window.addEventListener('hashchange', close);
    m.querySelector('.modal-card').focus({ preventScroll: true });
  }
  const BEST_GAMES = ['rpg', 'battle'];   // v206 선생님 11/24: 메인 카드에 작게 '대표 게임'
  async function renderGrid() {
    const grid = $('#gameGrid'); if (!grid) return;
    const show = g => homeCat === '전체' || g.cat === homeCat;
    const live = GAMES.filter(show), soon = [];   // v152 'COMING SOON' 빈 카드는 메인에서 뺌
    const HERO = 'rpg';   // v256 선생님 12/1: 대표 게임 skillcom RPG 는 한 줄 전체 · 왼쪽 = 게임 화면·설명 · 오른쪽 = 랭킹
    const realmsHTML = g => { const r = (SET.listAll().find(s => s.id === g.id) || {}).realms; return r ? `<div class="hero-realms"><b class="hr-ask">${esc(r.ask)}</b><ul>${r.list.map(([n, k, d, c]) => `<li style="--rc:${c}"><b>${esc(n)}</b><em>${esc(k)}</em><small>${esc(d)}</small></li>`).join('')}</ul></div>` : ''; };   // 다섯 진영 띠 (settings.js realms)
    const heroCard = g => `
      <a class="card card-hero" data-cat="${g.cat}" href="#${g.id}">
        <div class="hero-l"><div class="thumb-wrap">${HERO_VID[g.id] ? `<video class="thumb hero-vid" poster="${THUMB_IMG[g.id]}?v=${THUMB_V[g.id] || 157}" autoplay muted loop playsinline preload="metadata" aria-label="${g.name} 실제 게임 영상" draggable="false"><source src="${HERO_VID[g.id]}.webm?v=330" type="video/webm"><source src="${HERO_VID[g.id]}.mp4?v=330" type="video/mp4"></video>` : THUMB_IMG[g.id] ? `<img class="thumb" src="${THUMB_IMG[g.id]}?v=${THUMB_V[g.id] || 157}" alt="" loading="lazy" draggable="false">` : `<canvas class="thumb" data-thumb="${g.id}" aria-hidden="true"></canvas>`}
          <span class="cat">${g.cat}</span><span class="best">★ 대표 게임</span>${HERO_BETA[g.id] ? `<span class="tag beta-s1">${HERO_BETA[g.id]}</span>` : g.tag ? `<span class="tag ${g.tag === 'NEW' ? 'new' : ''}">${g.tag}</span>` : ''}${HERO_VID[g.id] ? '<span class="vid-live">▶ 실제 게임 화면</span>' : ''}</div>
          <div class="card-body"><h3>${g.name}</h3><p>${g.blurb}</p></div></div>
        <div class="hero-r"><div class="hero-rt">🏆 ${g.name} 명예의 전당 <small>대전 계급 · 10초 딜 1~5위</small><span class="hero-go">바로 시작 ▶</span></div><div class="card-foot" data-foot="${g.id}"><span>기록 불러오는 중…</span></div></div>${realmsHTML(g)}
      </a>`;
    grid.innerHTML = live.map(g => g.id === HERO ? heroCard(g) : `
      <a class="card" data-cat="${g.cat}" href="#${g.id}">
        <div class="thumb-wrap">${THUMB_IMG[g.id] ? `<img class="thumb" src="${THUMB_IMG[g.id]}?v=${THUMB_V[g.id] || 157}" alt="" loading="lazy" draggable="false">` : `<canvas class="thumb" data-thumb="${g.id}" aria-hidden="true"></canvas>`}
          <span class="cat">${g.cat}</span>${BEST_GAMES.includes(g.id) ? '<span class="best">★ 대표 게임</span>' : ''}${g.tag ? `<span class="tag ${g.tag === 'NEW' ? 'new' : g.tag === 'VS' ? 'vs' : g.tag === '베타테스트' ? 'beta' : ''}">${g.tag}</span>` : ''}</div>
        <div class="card-body">
          <h3>${g.name}</h3>
          <p>${g.blurb}</p>
          <div class="card-foot" data-foot="${g.id}"><span>기록 불러오는 중…</span></div>
        </div>
      </a>`).join('') + soon.map(([n, c]) => `
      <div class="card soon" aria-label="${n} 준비 중">
        <div class="soon-thumb">COMING SOON</div>
        <div class="card-body"><span class="cat">${c}</span><h3>${n}</h3><p>2단계에서 추가될 예정이에요.</p></div>
      </div>`).join('');
    if (!live.length && !soon.length) grid.innerHTML = '<p class="empty">이 분류의 게임은 곧 추가돼요.</p>';
    drawThumbs(grid);
    // v75: 카드 아래 기록 3줄 (게임 신기록 · 이번 시즌 신기록 · 내 기록). v84 RPG 는 1·2·3위
    const season = Hub.season();
    // v246 RPG 카드 가로 2칸 (대전 계급 1~3등 · 10초 딜 1~3위) · 계급 그림 = games/action/rpg/img/v79/rank0~8.png (data.js RANK 와 같은 기준)
    const rkTier = (pts, pos) => { const T = [0, 100, 250, 450, 700, 1000, 1400]; let t = 0; T.forEach((m, i) => { if (pts >= m) t = i; }); return t === 6 && pos === 1 ? 8 : t === 6 && pos <= 3 ? 7 : t; };
    const RK_NM = ['해골', '동별', '은별', '금별', '동메달', '은메달', '금메달', '은왕관', '금왕관'];
    const RANK_GAMES = ['omok', 'janggi', 'chess', 'alkkagi', 'volley', 'tennis', 'fight', 'mecha'];   // v296 계급 시스템 게임 8종 (supabase game_rank)
    const col2 = (title, cls, rows) => `<div class="rc rc-${cls}"><span class="rc-t">${title}</span>${rows.map((r, i) => `<div class="rc-row"><span class="rc-n">${['🥇', '🥈', '🥉', '4', '5'][i]}</span>${r ? `<span class="rc-nm">${r.ic != null ? `<img class="rc-ic" src="games/action/rpg/img/v79/rank${r.ic}.png?v=245" alt="${RK_NM[r.ic]}" title="${RK_NM[r.ic]}">` : ''}<span class="rc-who">${esc(r.who || '?')}</span></span><b class="rc-v">${r.val}</b>` : '<span class="rc-who rc-none">아직 없음</span>'}</div>`).join('')}</div>`;
    const recLine = (cls, label, who, val) => `<div class="rec ${cls}"><span class="rec-l">${label}</span><span class="rec-v">${who ? `<span class="rec-who">${esc(who)}</span>` : ''}<b class="num">${val}</b></span></div>`;
    await Promise.all(live.map(async g => {
      const foot = $(`[data-foot="${g.id}"]`, grid);
      try {
        if (SET.get(g.id) && SET.get(g.id).rebRank) {   // v144 RPG 카드 3줄: 스테이지 1위(가장 멀리 · 같으면 먼저 깬 사람) · 환생 1위 · 10초 딜 1위
          const xt = k => (Hub.extraTop ? Hub.extraTop(g.id, k).catch(() => null) : Promise.resolve(null));
          if (g.id === HERO) {   // v393 선생님 12/21: 대표 카드 신기록 = 대전 계급 1~5등 · 10초 딜 1~5위 두 칸만 (와키자카·진주성 최단 뺌)   // v256 선생님 12/1: 대표 카드 오른쪽 랭킹 = ① 대전 계급 ② 10초 딜 ③ 던전 보스 빨리 잡기 (와키자카 · 진주성 — v279 광개토대왕 뺌) · 각 1~3위
            const lim = pr => Promise.race([pr, new Promise(r => setTimeout(() => r([]), 15000))]);   // v257 한 칸이 늦어도 15초 뒤엔 나머지를 보여 줌 (v259 9→15초)
            const tn = k => lim(Hub.extraTopN ? Hub.extraTopN(g.id, k, 5).catch(() => []) : Promise.resolve([]));
            const [rk, dp] = await Promise.all([lim(Hub.rankTop ? Hub.rankTop(5).catch(() => []) : Promise.resolve([])), tn('dps')]);   // v279 선생님 12/4: 광개토대왕 최단 → 진주성 최단(jjT)
            if (!foot.isConnected) return;
            const kf = v => { v = Math.round(v || 0); return v >= 1e12 ? Math.floor(v / 1e11) / 10 + '조' : v >= 1e8 ? Math.floor(v / 1e7) / 10 + '억' : v >= 1e4 ? Math.floor(v / 1e3) / 10 + '만' : fmt(v); };
            const rows = (arr, f) => [0, 1, 2, 3, 4].map(i => { const r = (arr || [])[i]; return r ? f(r, i) : null; });
            foot.classList.add('rec3', 'hero-rk');
            foot.innerHTML = `<div class="rec4col">${col2('⚔ 대전 계급', 'rk', rows(rk, (r, i) => ({ who: r.nick, ic: rkTier(+r.pts || 0, i + 1), val: fmt(+r.pts || 0) + '점' })))}${col2('🎯 10초 딜', 'dp', rows(dp, r => ({ who: r.nickname, val: kf(r.value) + '/초' })))}</div>`;
            return;
          }
          const NR = g.id === HERO ? 5 : 3;   // v256 대표 카드는 1~5위
          const [kg, rb, dps3, rk3] = await Promise.all([xt('ys'), xt('reb'), Hub.extraTopN ? Hub.extraTopN(g.id, 'dps', NR).catch(() => []) : [], Hub.rankTop ? Hub.rankTop(NR).catch(() => []) : []]);   // v246 선생님 11/30: 대전 계급 1~3등 · 10초 딜 1~3위 (가로 2칸)   // v182 선생님 11/23: 광개토대왕 최초 토벌자 → 이순신 던전 첫 공략자   // v158 선생님 11/17: 스테이지 1위 → 광개토대왕 최초 토벌자
          if (!foot.isConnected) return;
          const kf = v => { v = Math.round(v || 0); return v >= 1e12 ? Math.floor(v / 1e11) / 10 + '조' : v >= 1e8 ? Math.floor(v / 1e7) / 10 + '억' : v >= 1e4 ? Math.floor(v / 1e3) / 10 + '만' : fmt(v); };
          foot.classList.add('rec3');
          foot.innerHTML = `<div class="rec r-rank r-king"><span class="rec-l"><i>⚓ </i>이순신 던전 첫 공략자</span></div><div class="rec r-king2"><span class="rec-v">${kg ? `<span class="rec-who">${esc(kg.nickname)}</span>` : '<b class="num">아직 없음</b>'}</span></div>`
            + recLine('r-rank r-reb', '<i>♻ </i>환생 1위', rb && rb.nickname, rb ? rb.value + '회' : '-')
            + `<div class="rec2col">${col2('⚔ 대전 계급', 'rk', [...Array(NR).keys()].map(i => { const r = (rk3 || [])[i]; return r ? { who: r.nick, ic: rkTier(+r.pts || 0, i + 1), val: fmt(+r.pts || 0) + '점' } : null; }))}${col2('🎯 10초 딜', 'dp', [...Array(NR).keys()].map(i => { const r = (dps3 || [])[i]; return r ? { who: r.nickname, val: kf(r.value) + '/초' } : null; }))}</div>`;
          return;
        }
        if (SET.get(g.id) && SET.get(g.id).cardOld) {
          const tops = (await Hub.leaderboard(g.id, 3) || []).filter(t => t && t.best_score > 0);   // v84 RPG 카드: 1~3위
          if (!foot.isConnected) return;
          foot.classList.add('rec3');
          foot.innerHTML = ['🥇', '🥈', '🥉'].map((m, i) => recLine('r-rank', `<i>${m} </i>${i + 1}위`, tops[i] && tops[i].nickname, tops[i] ? sfmt(g.id, tops[i].best_score) : '-')).join('');
          return;
        }
        if (RANK_GAMES.includes(g.id) && Hub.gameRankCard) {   // v296 선생님 12/7: 계급 게임 8종 카드 = 1등 · 2등 · 내 계급(그림)과 등수 (신기록·시즌·내 기록 대신)
          const rc = await Hub.gameRankCard(g.id);
          if (!foot.isConnected) return;
          const ic = (pts, pos) => { const t = rkTier(pts, pos); return `<img class="rc-ic" src="games/action/rpg/img/v79/rank${t}.png?v=245" alt="${RK_NM[t]}" title="${RK_NM[t]}">`; };
          const who = (r, pos) => r ? `<span class="rec-v">${ic(+r.pts || 0, pos)}<span class="rec-who">${esc(r.nick || '?')}</span><b class="num">${fmt(+r.pts || 0)}점</b></span>` : '<span class="rec-v"><b class="num">아직 없음</b></span>';
          const me = !Hub.user ? '<span class="rec-v"><b class="num">로그인 필요</b></span>'
            : rc.me ? `<span class="rec-v">${ic(+rc.me.pts || 0, rc.mePos)}<span class="rec-who">${RK_NM[rkTier(+rc.me.pts || 0, rc.mePos)]}</span><b class="num">${rc.mePos}등 · ${fmt(+rc.me.pts || 0)}점</b></span>`
            : '<span class="rec-v"><b class="num">아직 계급전 기록 없음</b></span>';
          foot.classList.add('rec3', 'rk-card');
          foot.innerHTML = `<div class="rec r-rank"><span class="rec-l"><i>🥇 </i>1등</span>${who(rc.top[0], 1)}</div>`
            + `<div class="rec r-rank"><span class="rec-l"><i>🥈 </i>2등</span>${who(rc.top[1], 2)}</div>`
            + `<div class="rec r-me"><span class="rec-l"><i>⚔ </i>내 계급</span>${me}</div>`;
          return;
        }
        if (g.testOnly) { foot.innerHTML = '<span>기록 없이 자유롭게 즐겨요</span>'; return; }   // v512 아바타 축구: 전적·포인트가 아직 없는 게임
        if (SET.get(g.id) && SET.get(g.id).recSoon) {   // v174 Skillcom Fight 베타테스트: 기록은 추후 예정 (선생님 11/22)
          foot.classList.add('rec3');
          foot.innerHTML = recLine('r-all', '<i>🏆 </i>신기록', '', '추후 예정') + recLine('r-season', '<i>⭐ </i>' + season.label, '', '추후 예정') + recLine('r-me', '<i>🙂 </i>내 기록', '', '추후 예정');
          return;
        }
        const st = SET.get(g.id) || {};
        const [tops, sea, mine] = await Promise.all([
          Hub.leaderboard(g.id, 1),
          Hub.seasonTop(g.id).catch(() => undefined),
          Hub.user ? Hub.myBest(g.id) : Promise.resolve(null)
        ]);
        if (!foot.isConnected) return;
        const top = tops && tops[0] && tops[0].best_score > 0 ? tops[0] : null;
        const sv = v => st.seasonWins ? v + '승' : sfmt(g.id, v);
        foot.classList.add('rec3');
        foot.innerHTML =
          recLine('r-all', '<i>🏆 </i>신기록', top && top.nickname, top ? sfmt(g.id, top.best_score) : '-') +
          recLine('r-season', '<i>⭐ </i>' + season.label, sea && sea.nickname, sea === undefined ? '…' : sea ? sv(sea.score) : '-') +
          recLine('r-me', '<i>🙂 </i>내 기록', '', !Hub.user ? '로그인 필요' : mine ? sfmt(g.id, mine) : '-');
      } catch (e) { if (foot.isConnected) foot.innerHTML = '<span>기록을 불러오지 못했어요</span>'; }
    }));
  }

  function renderAccountBox() {
    const box = $('#accountBox'); if (!box) return;
    const u = Hub.user;
    if (u) {
      box.innerHTML = `
        <div class="me">${avCanvas(u.avatar, 4, 'full', 'me-av', true)}
          <div><b>${esc(u.nickname)}</b><span class="lv">Lv.${Hub.levelInfo(u.earned).level}</span>${levelBlock(u)}</div></div>
        <div class="row"><a class="btn btn-sun" href="#room">내 방으로 <small>(아바타 꾸미기)</small></a><a class="btn" href="#my">내 전적</a></div>
        <p class="small acct-links"><a class="link" href="#shop">아바타 상점</a><button class="link" type="button" data-logout>로그아웃</button></p>`;
      AV.paintAll(box);
    } else {
      box.innerHTML = `
        <h3>로그인</h3>
        <form class="form" id="sideLogin" novalidate>
          <label for="sl-id">아이디</label>
          <input id="sl-id" autocomplete="username" autocapitalize="off" spellcheck="false">
          <label for="sl-pw">비밀번호</label>
          <input id="sl-pw" type="password" autocomplete="current-password">
          <p class="err" id="slErr" hidden></p>
          <button class="btn btn-primary btn-block" type="submit">로그인</button>
        </form>
        <p class="small">처음이세요? <button class="link" type="button" data-auth="signup">회원가입</button> 하고 모든 게임 전적을 남겨 보세요.</p>`;
      $('#sideLogin').addEventListener('submit', async e => {
        e.preventDefault();
        await doLogin($('#sl-id').value, $('#sl-pw').value, $('#slErr'), e.submitter || $('#sideLogin button'));
      });
    }
  }

  async function loadHomeRank() {
    const el = $('#rankList'); if (!el) return;
    try { fillRank(el, await Hub.leaderboard(homeRankGame, 10), 'best_score', homeRankGame); }
    catch (e) { el.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.</li>'; }
  }

  /* ---------- 맨 위 소개: 10초마다 다른 게임 ----------
   * 문구는 각 게임 폴더 settings.js 의 hero 값, 그림은 각 게임의 썸네일을 크게 그림 */
  const HERO_MS = 10000;
  let heroIndex = 0;
  // v92 선생님 그림 2장을 그대로 소개 화면으로 (그림 속 버튼 · ◀ ▶ 자리를 누르면 동작)
  //   자리는 그림 크기에 대한 % (왼쪽, 위, 너비, 높이)
  // v152 메인 새 단장: 그림(글자 없음) + 글자는 HTML (선명 · 높이 고정). theme = 왼쪽 글자 밑 색
  // v158 선생님 11/17: 큰 배너 그림도 실제 게임 화면 (사신의 회합 · 6.25. 하늘 로봇 변신 중 · 신호등 구구단)
  // v206 크리스마스 꾸미기 (선생님 11/24) — false 로 바꾸면 눈·전구·산타 모자·크리스마스 배경이 모두 원래대로
  const XMAS = true;
  if (XMAS) document.documentElement.classList.add('xmas');
  const HERO_SLIDES = [
    // v417 선생님 12/24 13:00: 시즌 2 를 열면서 시즌 안내 배너도 내림 (보일 배너가 없으면 배너 칸을 숨김)
    // v330 선생님 12/14: skillcom RPG 총 스토리 완결 배너 · 그림 = 실제 게임 화면 4칸(가로 2 · 세로 2)
    { id: 'rpgfin', until: '2026-12-23' /* v409 선생님 12/23: 배너 모두 내림 */, href: '#rpg', theme: ['#140E2A', '#6A3FC8'], v: 330,
      grid: [['img/hero/fin1.jpg', '저승 · 염라대왕'], ['img/hero/fin2.jpg', '이순신의 바다 · 와키자카'], ['img/hero/fin3.jpg', '부산왜성 · 히데요시'], ['img/hero/fin4.jpg', '시간의 틈 · 요괴왕']],
      tag: 'BETA TEST 시즌1 · skillcom RPG', title: 'skillcom RPG<br>총 스토리 완결!', sub: '저승 열 단계 · 광개토대왕 · 이순신 · 진주성 · 탄금대 · 동래성 · 부산왜성, 그리고 마지막 <b>「시간의 틈」 요괴왕</b>까지 — <b>구슬 7개</b>의 모든 이야기가 열렸어요!', cta: '마지막 이야기까지 모험하기' },
    // v319 선생님 12/12 10:58: 부산왜성 잠입 공개 (그림 = v317 Gemini 배너 img/hero/bs.jpg · 승리 영상은 다음에)
    { id: 'bsopen', until: '2026-12-14' /* v331 선생님 12/14 13:54: RPG 배너는 총 스토리 완결만 */, href: '#rpg', art: 'img/hero/bs.jpg', pos: '50% 45%', theme: ['#14101E', '#B0202A'], v: 319,
      tag: 'NEW · skillcom RPG 부산왜성 잠입', title: '부산왜성 잠입 오픈!<br>몰래 숨어들어라', sub: '부산 마을 <b>부산진성</b>에서 <b>환생 20번 · 구슬 6개</b>면 들어갈 수 있어요 · 보초의 눈을 피해 네 층 장수를 이기고 <b>무기 +12강</b>으로 히데요시를 쓰러뜨려요!', cta: '부산왜성으로 잠입' },
    // v297 선생님 12/7 17:05: 탄금대 용소 던전 오픈 배너 (v299 그림을 Gemini 로 새로 그림 · 2026gsmhai1 채팅 「이무기와 가요금 문」)
    // v308 선생님 12/11 11:16: 동래성 던전 오픈 · 메인 배너는 이무기·동래성·12월 이벤트만 (그림 = 고니시 등장 영상 한 장면 img/hero/dr.jpg)
    { id: 'dropen', until: '2026-12-14' /* v331 선생님 12/14 13:54: RPG 배너는 총 스토리 완결만 */, href: '#rpg', art: 'img/hero/dr.jpg', pos: '50% 45%', theme: ['#3A0E14', '#C8452A'], v: 308,
      tag: 'NEW · skillcom RPG 동래성 던전', title: '동래성 던전 오픈!<br>고니시 유키나가를 막아라', sub: '동래 위쪽(12시) 길로 <b>환생 15번 이상</b>이면 들어갈 수 있어요 · 동서남북 <b>성문 넷</b>을 지키고 왜장을 이기면 남문 밖에서 <b>고니시 유키나가(Lv.950)</b>가 기다려요!', cta: '동래성으로 출정' },
    { id: 'cjopen', until: '2026-12-14' /* v331 선생님 12/14 13:54: RPG 배너는 총 스토리 완결만 */, href: '#rpg', art: 'img/hero/cj.jpg', pos: '72% 40%', theme: ['#1A0E3A', '#7A3FC8'], v: 299,   // v299 그림 = Gemini 배너 그림 (이무기 + 가야금 봉인문)
      tag: 'NEW · skillcom RPG 요괴 던전', title: '탄금대 용소 던전 오픈!<br>이무기가 깨어났다', sub: '충주 위쪽(12시) 길로 <b>환생 10번 이상</b>이면 들어갈 수 있어요 · 요괴 장군 넷을 이겨 <b>가야금 줄 12개</b>를 모으면 봉인문이 열려요. 용소의 <b>이무기(Lv.800)</b>에게는 빛 마법만 통해요!', cta: '용소로 출정' },
    // v211 선생님 11/25: 12월 1일 0시부터 맨 앞 — 11월 신호등 구구단 이벤트 1·2·3등 (서버 gugu_event_top) + 정보교육부 상품 안내
    { id: 'guguwin', from: '2026-12-01', until: '2026-12-11',   // v308 선생님 12/11: 메인 배너는 이무기·동래성·12월 이벤트만 →  내림
   // v212: 내리는 날은 선생님이 알려 주실 때 (until: 'YYYY-MM-DD' 추가)
      podium: true, href: '#gugu', art: 'img/hero/guguwin.jpg', pos: '50% 50%', theme: ['#3A0E14', '#C8452A'], v: 211,
      tag: '🏆 EVENT 결과 · 신호등 구구단', title: '11월 구구단 이벤트<br>명예의 전당', sub: '1·2·3등을 축하해요! 1등 <b>+200P</b> · 2등 <b>+150P</b> · 3등 <b>+100P</b>', ribbon: '🎁 정보교육부로 와서 상품 타 가세요!', cta: '구구단 하러 가기' },
    // v199 선생님 11/24: Skillcom Fight 정식 오픈 배너 (6.25. 하늘 배너는 내림)
    { id: 'scfight', until: '2026-12-11' /* v308 내림 */, href: '#scfight', art: 'img/hero/scfight.jpg', pos: '60% 50%', theme: ['#5A1A12', '#C8452A'],
      tag: 'NEW · Skillcom Fight 정식 오픈', title: 'RPG 캐릭터로<br>3D 마법 대결!', sub: 'skillcom RPG 에서 키운 <b>능력치·마법 8칸</b> 그대로! 1~5 · QWE 로 마법을 쏘고 컴퓨터·친구와 1:1 · 2:2, <b>RPG 에서 이긴 보스</b>와도 다시 겨뤄요.', cta: '대결하러 가기', v: 199 },
    // v206 크리스마스 타자연습 배너 (12월 이벤트 예정)
    { id: 'xmastyping', until: '2026-12-23' /* v409 선생님 12/23: 배너 모두 내림 */, href: '#typing', art: 'img/hero/xmas_typing.jpg', pos: '70% 50%', theme: ['#123A2A', '#C8202A'],
      tag: 'CHRISTMAS · 12월 이벤트', title: '선물 상자를<br>타자로 열어라!', sub: (Date.now() >= Date.parse('2026-12-01T00:00:00+09:00') ? '눈 내리는 크리스마스 마을에 <b>선물 상자 낱말</b>이 떨어져요 · 눈밭에 닿기 전에 빨리 쳐서 열어 주세요. <b>12월 이벤트 진행 중!</b>' : '눈 내리는 크리스마스 마을에 <b>선물 상자 낱말</b>이 떨어져요 · 눈밭에 닿기 전에 빨리 쳐서 열어 주세요. <b>12월 이벤트</b>로 열릴 예정이에요!'), cta: '타자연습 하러 가기', v: 206 },
    // v238 선생님 11/29: 크리스마스 닷지 배너 (12월 이벤트 · 타자연습 배너와 짝)
    { id: 'xmasdodge', until: '2026-12-23' /* v409 선생님 12/23: 배너 모두 내림 */, href: '#dodge', art: 'img/xmas/ev_dodge.jpg', pos: '50% 50%', theme: ['#1A1E5A', '#C8202A'], v: 211,
      tag: 'CHRISTMAS · 12월 이벤트', title: '크리스마스 장식을<br>피해라! 닷지', sub: (Date.now() >= Date.parse('2026-12-01T00:00:00+09:00') ? '눈 내리는 밤하늘에서 쏟아지는 <b>크리스마스 장식 총알</b>을 피해 오래 버티기! <b>12월 시즌 1위</b>에게 보상 포인트를 드려요. <b>12월 이벤트 진행 중!</b>' : '눈 내리는 밤하늘에서 쏟아지는 <b>크리스마스 장식 총알</b>을 피해 오래 버티기! <b>12월 1일</b>부터 이벤트가 시작돼요 · 시즌 1위에게 보상 포인트!'), cta: '닷지 하러 가기' },
    // v238 선생님 11/29: 진주성 던전 · 환생 20회 = 12월 4일(금) 오후 1시 오픈 (그 전엔 '오픈 예정', 그 뒤엔 '오픈!')
    // v278 선생님 12/4 13:49: 13시 오픈 확인 → 진주성 던전·환생 20회 배너 내림 (until 지난 날)
    { id: 'jjopen', until: '2026-12-04', href: '#rpg', art: 'img/hero/jj.jpg', pos: '45% 40%', theme: ['#3A1A0E', '#C8452A'], v: 238,
      tag: Date.now() >= Date.parse('2026-12-04T13:00:00+09:00') ? 'NEW · skillcom RPG 진주성 던전' : 'COMING SOON · 12월 4일(금) 오후 1시',
      title: Date.now() >= Date.parse('2026-12-04T13:00:00+09:00') ? '진주성 던전 오픈!<br>환생도 20회까지' : '진주성 던전 오픈 &<br>환생 20회 상향!',
      sub: Date.now() >= Date.parse('2026-12-04T13:00:00+09:00') ? '진주 위쪽(12시) 길로 <b>환생 5번 이상</b>이면 들어갈 수 있어요 · 왜장 셋을 이기고 등불 셋을 밝혀 <b>우키타 히데이에</b>에게 도전! 환생 최대 횟수도 <b>10회 → 20회</b>로 늘었어요.' : '<b>12월 4일(금) 오후 1시</b>에 함께 열려요! ① <b>진주성 던전</b> — 환생 5번 이상, 왜장 셋과 <b>우키타 히데이에</b>에게 도전 ② <b>환생 최대 10회 → 20회</b>. 미리 레벨을 올려 두세요!',
      cta: Date.now() >= Date.parse('2026-12-04T13:00:00+09:00') ? '진주성으로 출정' : 'RPG 하러 가기' },
    // v182 선생님 11/23: 이순신 장군님 던전 배너 (11:33 던전 공개와 함께 모두에게) · adminOnly: true 를 넣으면 관리자에게만
    // v303 선생님 12/8: 메인 화면 이순신 던전 홍보 내림 (until 지난 날 · 던전은 그대로)
    { id: 'ysdungeon', until: '2026-12-08', href: '#rpg', art: 'img/hero/ys.jpg', pos: '70% 50%', theme: ['#0E2A4A', '#1E6FB0'],
      tag: 'NEW · skillcom RPG 숨은 던전', title: '이순신 장군님 던전 오픈!', sub: '통영 아래쪽 <b>남쪽 바닷길</b>로 누구나 들어갈 수 있어요 · 왜장 아홉을 이겨 도둑맞은 벽화를 되찾고 <b>와키자카</b>에게 도전하세요. 첫 공략자는 메인 화면에 이름이 올라가요!', cta: '바닷길로 출정' },
    // v238 선생님 11/29: 광개토대왕 던전 배너 내림 (until 지난 날)
    { id: 'dungeon', until: '2026-11-29', href: '#rpg', art: 'img/hero/dungeon.jpg', pos: '50% 55%', theme: ['#2A1B5E', '#6A3FC8'],
      tag: 'NEW · skillcom RPG 숨은 던전', title: '광개토대왕 던전 오픈!', sub: '환생한 용사만 찾을 수 있는 숲속 입구 · 사방신 넷을 이기고 <b>광개토대왕</b>에게 도전해 보세요. 먼저 이긴 10명은 던전 어귀 지킴이 곁에 이름이 남아요!', cta: '던전 찾으러 가기' },
    { id: 'event', until: '2026-12-23' /* v409 선생님 12/23: 배너 모두 내림 */, art: 'img/hero/gugu.jpg', pos: '50% 50%', theme: ['#1E2A6B', '#3E7BD8'],
      tag: 'EVENT · 이벤트 진행 중', title: '신호등 구구단<br>이번 시즌 1위에 도전!', sub: '<b>녹색불</b>이면 바른 답, <b>빨간불</b>이면 답의 십의 자리와 일의 자리를 바꿔서! 45초 · 10점마다 +1P (한 판 최대 3P)', cta: '이벤트 도전하기' }
  ];
  function startHeroRain() {
    const box = $('#heroSlides'); if (!box) return;
    const evg = SET.listAll().find(g => g.id === 'gugu' && evOn(g));   // v211: 구구단 배너는 이벤트 기간(11월)에만
    const slides = HERO_SLIDES.filter(s => (!s.from || Date.now() >= kstDay(s.from)) && (!s.until || Date.now() < kstDay(s.until))).filter(s => !s.adminOnly || (Hub.isAdmin && Hub.isAdmin()))   // v211: until 날짜(한국 0시)부터 내림
     .filter(s => s.id !== 'event' || evg).map(s => Object.assign({}, s, { href: s.href || '#' + evg.id }));
    $('#heroBox').hidden = !slides.length;
    if (Hub.user) setTimeout(() => { let seen = 1; try { seen = localStorage.getItem('gogo.note.s2open'); } catch (e) { /* noop */ } if (!seen && current === 'home' && !$$('.modal').some(m => !m.hidden)) season2Note(); }, 1200);   // v422 시즌 2 안내
    if (!slides.length) return;
    const one = slides.length < 2;   // v409 배너가 하나면 넘기기 단추·10초 막대 없음
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.innerHTML = slides.map((g, i) => `
      <div class="hero-slide hs2${g.podium ? ' hs2-pod' : ''}${g.grid ? ' hs2-g4' : ''}" data-i="${i}" ${i ? 'hidden' : ''} style="--h1:${g.theme[0]};--h2:${g.theme[1]}">
        ${g.grid ? `<a class="hs2-art hs2-grid" href="${g.href}" tabindex="-1" aria-hidden="true">${g.grid.map(([src, cap], k) => `<span class="hg-cell" style="background-image:url('${src}?v=${g.v || 158}')"><i>${k + 1}</i><em>${cap}</em></span>`).join('')}</a>` : `<a class="hs2-art" href="${g.href}" tabindex="-1" aria-hidden="true" style="background-image:url('${g.art}?v=${g.v || 158}');background-position:${g.pos}"></a>`}
        <div class="hs2-copy">
          <span class="hs2-tag">${g.tag}</span>
          <h2 class="hs2-title">${g.title}</h2>
          <p class="hs2-sub">${g.sub}</p>${g.ribbon ? `<p class="hs2-ribbon">${g.ribbon}</p>` : ''}
          <a class="btn btn-sun hs2-go" href="${g.href}">${g.cta} ▶</a>
        </div>${g.podium ? `<div class="hs2-podium" data-podium aria-label="구구단 이벤트 1·2·3등">${[2, 1, 3].map(r => `<div class="pd pd${r}" data-rank="${r}"><span class="pd-medal">${['', '🥇', '🥈', '🥉'][r]}</span><b class="pd-nick">…</b><small class="pd-sc"></small><div class="pd-step"><i>${r}</i><em>+${[0, 200, 150, 100][r]}P</em></div></div>`).join('')}<span class="pd-conf" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 53) % 100}%;--d:${(i % 6) * 0.45}s;--c:${['#FFD23F', '#FF6B9D', '#5FE3A1', '#5EB8FF', '#FFFFFF'][i % 5]}"></i>`).join('')}</span></div>` : ''}
      </div>`).join('') + (one ? '' : `
      <div class="hs2-nav"><button type="button" class="hs2-arrow" data-step="-1" aria-label="이전 소개">◀</button>
        <div class="hs2-dots">${slides.map((g, i) => `<button type="button" data-go="${i}" aria-label="${i + 1}번째 소개"></button>`).join('')}</div>
        <button type="button" class="hs2-arrow" data-step="1" aria-label="다음 소개">▶</button></div>`);
    if (slides.some(g => g.podium) && Hub.guguTop) Hub.guguTop().then(top => {   // v211 구구단 이벤트 1·2·3등 닉네임
      $$('[data-podium] .pd', box).forEach(el => { const r = +el.dataset.rank, x = top.find(t => t.rank === r);
        el.querySelector('.pd-nick').textContent = x ? x.nickname : '—'; el.querySelector('.pd-sc').textContent = x ? x.score + '점' : ''; el.classList.toggle('empty', !x); });
    }).catch(() => {});
    const els = $$('.hero-slide', box);
    let elapsed = 0, paused = false, raf = 0, last = 0;
    function go(i) {
      heroIndex = (i + slides.length) % slides.length; elapsed = 0;
      els.forEach((el, k) => { el.hidden = k !== heroIndex; if (k === heroIndex && !reduce) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } });
      $$('.hs2-dots button', box).forEach((d, k) => d.setAttribute('aria-current', String(k === heroIndex)));
    }
    $$('button[data-step]', box).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(heroIndex + Number(b.dataset.step)); }));
    $$('button[data-go]', box).forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(Number(b.dataset.go)); }));
    const hero = $('#heroBox');
    hero.addEventListener('mouseenter', () => { paused = true; });
    hero.addEventListener('mouseleave', () => { paused = false; });
    hero.addEventListener('focusin', () => { paused = true; });
    hero.addEventListener('focusout', () => { paused = false; });
    // 손가락으로 밀어서 넘기기 (민 경우에는 그림 링크로 가지 않음)
    let sx = null, swiped = false;
    hero.addEventListener('pointerdown', e => { sx = e.clientX; swiped = false; });
    hero.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) { swiped = true; if (!one) go(heroIndex + (dx < 0 ? 1 : -1)); } });
    hero.addEventListener('click', e => { if (swiped) { e.preventDefault(); swiped = false; } }, true);
    const bar = $('#heroBar');
    function tick(t) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(64, t - (last || t)); last = t;
      if (!paused && !document.hidden) { elapsed += dt; if (elapsed >= HERO_MS) go(heroIndex + 1); }
      if (bar) bar.style.width = (elapsed / HERO_MS * 100).toFixed(1) + '%';
    }
    go(heroIndex % slides.length);
    if (one) { if (bar) bar.style.width = '0'; return; }
    raf = requestAnimationFrame(tick);
    cleanups.push(() => cancelAnimationFrame(raf));
  }

  /* ---------- 게임 화면: 채팅 · 댓글 ---------- */
  const SOC = window.GoSocial;
  function mountSocial(id) {
    const ui = { toast, esc, openAuth, avCanvas, ago };
    cleanups.push(SOC.mountChat(id, ui));
    cleanups.push(SOC.mountComments(id, ui));
  }

  /* ---------- 게임 화면 ---------- */
  let session = null;
  function renderPlay(id) {
    if ((SET.get(id) || {}).board) return renderBoardPlay(id);
    const g = gameById(id), cfg = SET.get(id); current = 'play'; setNav('home');
    BGM.load(id);
    const pad = id === 'blocks'
      ? `<div class="pad" id="pad"><button type="button" data-act="left" aria-label="왼쪽">◀</button><button type="button" data-act="rotate" aria-label="회전">⟲</button><button type="button" data-act="right" aria-label="오른쪽">▶</button><button type="button" data-act="down" aria-label="천천히 내리기">▼</button><button type="button" class="pad-a" data-act="drop" aria-label="한 번에 내리기">⤓</button></div>`
      : `<div class="pad cross" id="pad"><span class="sp"></span><button type="button" data-act="up" aria-label="위">▲</button><span class="sp"></span><button type="button" data-act="left" aria-label="왼쪽">◀</button><button type="button" data-act="down" aria-label="아래">▼</button><button type="button" data-act="right" aria-label="오른쪽">▶</button></div>`;
    view().innerHTML = `
      <div class="play">
        <div class="play-head"><a class="back" href="#home">← 게임 목록</a><h1>${g.name}</h1><span class="cat">${g.cat}</span></div>
        <div class="play-grid">
          <div class="stage-col">
            <div class="cabinet" data-g="${g.id}" style="--cw:${g.w}px;--ar:${g.id === 'blocks' ? 0.75 : 1}"><div class="screen"><canvas id="gameCanvas" aria-label="${g.name} 게임 화면"></canvas><div class="overlay" id="ov"></div></div></div>
            ${pad}
          </div>
          <aside class="side">
            <div class="panel score-panel">
              <div class="score-line"><span class="lbl">SCORE</span><b class="num big" id="curScore">0</b></div>
              <div class="score-line"><span class="lbl">MY BEST</span><b class="num" id="myBest">${Hub.user ? '…' : '로그인 필요'}</b></div>
              <div class="ctrl-row"><button class="btn" type="button" id="btnPause">일시정지</button><button class="btn" type="button" id="btnRestart">처음부터</button></div>
              <button class="btn btn-sm btn-ghost music-btn" type="button" id="btnMusic" hidden></button>
              ${Hub.user ? `<div class="reset-line">${resetHTML(id, '내 ' + g.name + ' 전적 초기화')}</div>` : ''}
            </div>
            ${SOC.chatHTML()}
            <div class="panel player-card" id="playerCard"></div>
            <div class="panel"><h3>조작법</h3><dl class="keys">${g.keys.map(([k, d]) => `<dt><kbd>${k}</kbd></dt><dd>${d}</dd>`).join('')}</dl></div>
            <div class="panel"><h3>${g.name} 랭킹 <small>TOP 10</small></h3><ol class="rank" id="gameRank"><li class="empty">불러오는 중…</li></ol></div>
          </aside>
        </div>
        ${SOC.commentsHTML(g.name)}
      </div>`;
    if (!Hub.user) $('#myBest').style.fontSize = '9px';
    mountSocial(id);

    const hooks = {
      onScore: s => { const el = $('#curScore'); if (el) el.textContent = fmt(s); },
      onState: st => {
        if (!session) return; session.state = st; renderOverlay(); $('#btnPause').textContent = st === 'paused' ? '계속하기' : '일시정지';
        if (st === 'paused' || st === 'over') BGM.pause(); else if (st === 'playing') BGM.play();
      },
      onOver: res => finish(res),
      onToast: m => toast(m)
    };
    session = { id, state: 'ready', result: null, save: null };
    session.inst = window.GoGames[id].create($('#gameCanvas'), hooks);
    renderOverlay(); refreshBest(); refreshGameRank(); renderPlayerCard();
    // 배경음악 버튼 (bgm 파일이 있을 때만 보임)
    const musicBtn = $('#btnMusic');
    const syncMusic = () => { if (!musicBtn.isConnected) return; musicBtn.hidden = !BGM.ready; musicBtn.textContent = BGM.isMuted() ? '♪ 음악 켜기' : '♪ 음악 끄기'; };
    musicBtn.addEventListener('click', () => { BGM.toggleMute(); syncMusic(); });
    cleanups.push(BGM.onChange(syncMusic)); syncMusic();
    cleanups.push(() => BGM.stop());

    $('#btnPause').addEventListener('click', () => { if (session.state === 'ready') startGame(); else session.inst.togglePause(); });
    $('#btnRestart').addEventListener('click', () => {
      if (session.state === 'playing' || session.state === 'paused') { cleanup(); renderPlay(id); startGame(); }
      else startGame();
    });

    // 터치 패드 (누르고 있으면 반복)
    if (id === 'snake') {   // 스네이크: 버튼 사이 빈틈을 눌러도 가장 가까운 버튼으로, 누른 채 옆 버튼으로 미끄러져도 바로 꺾임
      const pad = $('#pad'); let pid = null, was = '';
      const near = e => { let best = '', bd = 1e9; $$('[data-act]', pad).forEach(b => { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2); if (d < bd) { bd = d; best = b.dataset.act; } }); return best; };
      const press = e => { const act = near(e); if (act === was) return; was = act; if (session && session.state === 'playing') session.inst.action(act); };
      pad.style.touchAction = 'none'; $$('button', pad).forEach(b => { b.style.touchAction = 'none'; });
      pad.addEventListener('pointerdown', e => { e.preventDefault(); if (session.state === 'ready' || session.state === 'over') startGame(); pid = e.pointerId; was = ''; try { pad.setPointerCapture(pid); } catch (err) { /* noop */ } press(e); });
      pad.addEventListener('pointermove', e => { if (e.pointerId === pid) press(e); });
      ['pointerup', 'pointercancel'].forEach(ev => pad.addEventListener(ev, e => { if (e.pointerId === pid) pid = null; }));
    } else $$('#pad [data-act]').forEach(b => {
      let t1 = 0, t2 = 0;
      const stop = () => { clearTimeout(t1); clearInterval(t2); };
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        const act = b.dataset.act;
        if (session.state === 'ready' || session.state === 'over') { startGame(); return; }
        session.inst.action(act);
        if (id === 'blocks' && ['left', 'right', 'down'].includes(act)) t1 = setTimeout(() => { t2 = setInterval(() => session && session.inst.action(act), 70); }, 200);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
      cleanups.push(stop);
    });
    // 화면 밀기
    cleanups.push((id === 'snake' ? P.swipeLive : P.swipe)($('#gameCanvas'), dir => {
      if (!session || session.state !== 'playing') return;
      session.inst.action(id === 'blocks' && dir === 'down' ? 'drop' : dir);
    }));
    cleanups.push(() => { if (session) { session.inst.destroy(); session = null; } });
  }

  /* ---------- 보드게임 화면 (바둑·오목·장기·체스·알까기·숫자 코드) ----------
   * 게임 폴더의 game.js 가 GoBoard 약속을 따름:
   *   start({mode:'ai'|'local', level}), press(buttonId), hooks.onTurn / onButtons / onOver({winner:0|1|-1, message})
   * 컴퓨터와 둘 때 사람은 항상 먼저 두는 쪽(0). 둘이서 한 기기로 둔 판은 포인트 없이 기록만 남음. */
  const LEVEL_NAME = { easy: '쉬움', normal: '보통', hard: '어려움' };
  function renderBoardPlay(id) {
    const g = gameById(id), cfg = SET.get(id); current = 'play'; setNav('home');
    BGM.load(id);
    const sides = (cfg.sides || '선 · 후').split('/')[0].split('·').map(x => x.trim());
    view().innerHTML = `
      <div class="play board-play">
        <div class="play-head"><a class="back" href="#home">← 게임 목록</a><h1>${g.name}</h1><span class="cat">${g.cat}</span></div>
        ${['fight', 'mecha', 'volley', 'tennis', 'soccer'].includes(id) ? '<div class="rot-tip"><i>📱</i><span>휴대폰을 <b>가로로 돌리면</b> 글자와 버튼이 크게 보여요</span></div>' : ''}
        <div class="play-grid">
          <div class="stage-col">
            <div class="cabinet${(cfg.ar || 1) > 1.2 ? ' wide' : ''}${cfg.stepLevels ? ' steps' : ''}" data-g="${g.id}" style="--cw:${g.w}px;--ar:${cfg.ar || 1}"><div class="screen"><canvas id="gameCanvas" aria-label="${g.name} 게임 화면"></canvas><div class="overlay" id="ov"></div></div></div>
          </div>
          <aside class="side">
            <div class="panel turn-panel">
              <div class="turn-line"><i class="turn-dot" id="turnDot"></i><b id="turnText">대국 방식을 골라 주세요</b></div>
              <div class="turn-sub small" id="turnSub">${esc(sides.join(' vs '))}</div>
              <div class="board-btns" id="boardBtns"></div>
              <div class="ctrl-row"><button class="btn" type="button" id="btnResign" disabled>${cfg.resignLabel || '기권'}</button><button class="btn" type="button" id="btnRestart">처음부터</button></div>
              <button class="btn btn-sm btn-ghost music-btn" type="button" id="btnMusic" hidden></button>
              ${Hub.user ? `<div class="reset-line">${resetHTML(id, '내 ' + g.name + ' 전적 초기화')}</div>` : ''}
            </div>
            ${SOC.chatHTML()}
            <div class="panel player-card" id="playerCard"></div>
            <div class="panel"><h3>조작법</h3><dl class="keys">${g.keys.map(([k, d]) => `<dt><kbd>${k}</kbd></dt><dd>${d}</dd>`).join('')}</dl></div>
            ${cfg.testOnly ? '' : `<div class="panel"><h3>${g.name} 랭킹 <small>${cfg.rankSub || '이긴 난이도 TOP 10'}</small></h3><ol class="rank" id="gameRank"><li class="empty">불러오는 중…</li></ol></div>`}
          </aside>
        </div>
        ${SOC.commentsHTML(g.name)}
      </div>`;
    const hooks = {
      onTurn: t => {
        const el = $('#turnText'), dot = $('#turnDot'); if (!el) return;
        el.textContent = t.text || '';
        dot.className = 'turn-dot' + (t.side === 0 ? ' s0' : t.side === 1 ? ' s1' : '');
      },
      onButtons: list => {
        const box = $('#boardBtns'); if (!box) return;
        box.innerHTML = (list || []).map(b => `<button class="btn btn-sm" type="button" data-press="${esc(b.id)}" ${b.disabled ? 'disabled' : ''}>${esc(b.label)}</button>`).join('');
      },
      onState: st => {
        if (!session) return; session.state = st; renderOverlay();
        const rb = $('#btnResign'); if (rb) { rb.disabled = st !== 'playing'; rb.textContent = SET.get(session.id).resignLabel || '기권'; rb.classList.remove('btn-danger'); }
        if (st === 'over') BGM.pause(); else if (st === 'playing') BGM.play();
      },
      onOver: res => finishBoard(res),
      onToast: m => toast(m),
      onMove: m => { if (session && session.net) session.net.ch.send({ t: 'mv', m }); }   // 온라인: 내가 둔 수를 상대에게
    };
    mountSocial(id);
    session = { id, board: true, state: 'ready', mode: 'ai', level: 'normal', result: null, save: null };
    try { const last = JSON.parse(localStorage.getItem('gogo_board_pick') || '{}'); if (last.mode && last.mode !== 'online' && !(cfg.noLocal && last.mode === 'local')) { session.mode = last.mode; session.level = last.level || 'normal'; } } catch (e) { /* noop */ }
    // v61: 단계는 게임마다 따로 기억 · 이 게임에 없는 단계면 바꿈 (예전 쉬움·보통·어려움 → 1·2·3단계)
    { const AL = cfg.aiLevels || ['easy', 'normal', 'hard']; let lv = session.level; try { const g = localStorage.getItem('gogo_lv_' + id); if (g) lv = g; } catch (e) { /* noop */ }
      if (!AL.includes(lv)) { const OLD = { easy: 'l1', normal: 'l2', hard: 'l3' }; lv = AL.includes(OLD[lv]) ? OLD[lv] : AL.includes(cfg.defaultLevel) ? cfg.defaultLevel : AL[Math.min(1, AL.length - 1)]; }
      session.level = lv; fixLockedLevel(cfg); }
    if (cfg.unlockFree) loadBeaten(id);
    if (cfg.players) { session.players = cfg.players.includes(2) ? 2 : cfg.players[0]; try { const n = +localStorage.getItem('gogo_players_' + id); if (cfg.players.includes(n)) session.players = n; } catch (e) { /* noop */ } }
    if (cfg.subModes) { session.sub = cfg.subModes[0][0]; try { const v = localStorage.getItem('gogo_sub_' + id); if (cfg.subModes.some(m => m[0] === v)) session.sub = v; } catch (e) { /* noop */ } }   // v49: 둘이서·온라인의 '방식' (예: 닷지 협동/대결)
    if (cfg.stones) { session.stone = cfg.stones[0][0]; try { const v = localStorage.getItem('gogo_stone_' + id); if (cfg.stones.some(m => m[0] === v)) session.stone = v; } catch (e) { /* noop */ } }   // v623 컴퓨터와 둘 때 내 돌 (오목 흑·백)
    if (cfg.teams) { let v = ''; try { v = localStorage.getItem('gogo_teams_' + id) || ''; } catch (e) { /* noop */ } session.sub = teamPair(cfg, v).map(t => t[0]).join('-'); }   // v511 나라 팀 고르기 (아바타 축구)
    session.inst = window.GoGames[id].create($('#gameCanvas'), hooks); session.hooks = hooks;
    renderOverlay(); refreshGameRank(); renderBoardCard(); rkLoadMe();
    const musicBtn = $('#btnMusic');
    const syncMusic = () => { if (!musicBtn.isConnected) return; musicBtn.hidden = !BGM.ready; musicBtn.textContent = BGM.isMuted() ? '♪ 음악 켜기' : '♪ 음악 끄기'; };
    musicBtn.addEventListener('click', () => { BGM.toggleMute(); syncMusic(); });
    cleanups.push(BGM.onChange(syncMusic)); syncMusic();
    cleanups.push(() => BGM.stop());

    $('#boardBtns').addEventListener('click', e => { const b = e.target.closest('[data-press]'); if (b && !b.disabled && session) session.inst.press(b.dataset.press); });
    // 기권: 실수 방지로 두 번 눌러야 함
    let resignTimer = 0;
    const rb = $('#btnResign');
    rb.addEventListener('click', () => {
      if (!session || session.state !== 'playing') return;
      if (!rb.classList.contains('btn-danger')) {
        rb.classList.add('btn-danger'); rb.textContent = '한 번 더 누르면 ' + (cfg.resignLabel || '기권');
        resignTimer = setTimeout(() => { if (rb.isConnected) { rb.classList.remove('btn-danger'); rb.textContent = cfg.resignLabel || '기권'; } }, 3000);
        return;
      }
      clearTimeout(resignTimer);
      if (session.mode === 'online' && session.net && !cfg.netRoom) netEarly(session, { id: Hub.clientId, nick: netNick(), uid: Hub.user ? Hub.user.id : null }, 'resign');   // v68 5초 안에 기권 → 무효
      session.inst.press('resign');
    });
    cleanups.push(() => clearTimeout(resignTimer));
    $('#btnRestart').addEventListener('click', () => { cleanup(); renderPlay(id); });
    cleanups.push(() => qmStop(session));   // 빠른 매칭 찾기 멈춤
    cleanups.push(() => rkStop(session, true));   // v296 계급전 찾기·알림 멈춤
    cleanups.push(() => { netLeave(); if (session && session.lobby) { session.lobby.ch.leave(); session.lobby = null; } });
    cleanups.push(() => { if (session) { session.inst.destroy(); session = null; } });
  }

  /* ---------- v296 계급전 (supabase/game_rank_v296.sql) ----------
   *  ⚔ 계급전 = 자동 짝짓기(1.5초마다 game_rank_find) → 판 번호로 방(broom-게임-R판번호)에 둘이 들어감 → 방장이 바로 시작
   *  판 도중 20초마다 game_rank_start(살아 있음) · 끝나면 game_rank_report(내 쪽 결과) · 한쪽만 알렸으면 2분 뒤 다시
   *  컴퓨터 10단계 승패는 전적 저장 뒤 game_rank_ai · 계급 그림 = RPG 와 같은 rank0~8.png */
  const RANK_LIVE = ['omok', 'janggi', 'chess', 'alkkagi', 'volley', 'tennis', 'fight', 'mecha'];   // 계급전을 켠 게임 (12/7 오목 → v332 선생님 12/14 '다른 게임에도': 8종 모두 · 계급전은 1:1만)
  const RK_AI_LV = ['l10', 'hard'];
  const RK_NAMES = ['해골', '동별', '은별', '금별', '동메달', '은메달', '금메달', '은왕관', '금왕관'];
  const rkTierOf = (pts, pos) => { const T = [0, 100, 250, 450, 700, 1000, 1400]; let t = 0; T.forEach((m, i) => { if (pts >= m) t = i; }); return t === 6 && pos === 1 ? 8 : t === 6 && pos && pos <= 3 ? 7 : t; };
  const rkImg = (t, cls) => `<img class="${cls || 'rk-ic'}" src="games/action/rpg/img/v79/rank${t}.png?v=245" alt="${RK_NAMES[t]}">`;
  const rkOn = id => RANK_LIVE.includes(id) && !!Hub.gameRankFind;   // 체험 모드는 이 브라우저 안에서만 흉내 (탭 두 개로 시험)
  async function rkLoadMe() {
    const s = session; if (!s || !rkOn(s.id) || !Hub.user) return;
    try { const all = await Hub.gameRankMe(); s.rkMe = all[s.id] || { pts: 0, w: 0, l: 0, d: 0, pos: 0, ok: null }; if (session === s && s.state !== 'playing') renderOverlay(); } catch (e) { /* 표가 없으면 조용히 */ }
  }
  function rkStop(s, cancelQueue) {
    if (!s || !s.rk) return;
    const k = s.rk; clearTimeout(k.timer); clearInterval(k.ping); clearTimeout(k.retry); clearTimeout(k.late);
    if (cancelQueue && k.finding) Hub.gameRankCancel().catch(() => {});
    s.rk = null;
  }
  function rkFind() {
    const s = session; if (!s) return;
    if (!Hub.user) { toast('로그인하면 계급전을 할 수 있어요.'); return; }
    s.rk = { finding: true, t0: Date.now(), info: null };
    const tick = async () => {
      if (session !== s || !s.rk || !s.rk.finding) return;
      let r;
      try { r = await Hub.gameRankFind(s.id, 2, netNick(), Hub.clientId); }
      catch (e) { if (session === s && s.rk && s.rk.finding) { s.rk = null; toast(e.message || '계급전 상대를 찾지 못했어요.'); renderOverlay(); } return; }
      if (session !== s || !s.rk || !s.rk.finding) return;
      if (r && r.match) { rkMatched(s, r.match); return; }
      s.rk.info = r || null; renderOverlay();
      s.rk.timer = setTimeout(tick, 1500);
    };
    renderOverlay(); tick();
  }
  async function rkMatched(s, match) {
    clearTimeout(s.rk.timer);
    s.rk = { match };
    netJoin('R' + match);
    s.net.ranked = match;
    renderOverlay();
    try {
      const st = await Hub.gameRankStart(match);
      if (session !== s || !s.rk || s.rk.match !== match) return;
      if (st && st.ok === false) { toast('상대가 늦게 들어와서 이번 계급전은 취소됐어요.'); rkStop(s, false); netLeave(); s.state = 'ready'; renderOverlay(); return; }
    } catch (e) { toast(e.message || '계급전을 시작하지 못했어요.'); rkStop(s, false); netLeave(); renderOverlay(); return; }
    s.rk.ping = setInterval(() => { if (session === s && s.rk && s.rk.match === match && !s.rk.reported) Hub.gameRankStart(match).catch(() => {}); }, 20000);   // 판 도중 '아직 하는 중'
    s.rk.late = setTimeout(() => {   // 30초 안에 상대가 안 들어오면 취소
      if (session === s && s.rk && s.rk.match === match && s.state === 'ready' && s.net && s.net.peers.length < 2) { toast('상대가 들어오지 않아 계급전을 취소했어요. 다시 찾아 볼까요?'); rkStop(s, false); netLeave(); renderOverlay(); }
    }, 30000);
  }
  function rkReport(s, rep) {
    const k = s.rk, match = k && k.match; if (!match || k.reported) return;   // v332 한 판에 한 번만 (상대가 나가 먼저 알린 뒤 다시 부르지 않게)
    clearInterval(k.ping); clearTimeout(k.late);
    if (!rep) { k.res = { void: true, reason: 'early' }; return; }
    k.reported = true; k.res = { wait: true };
    const go = async () => {
      try { const r = await Hub.gameRankReport(match, rep); k.res = r; if (!r.done) k.retry = setTimeout(go, Hub.mode === 'demo' ? 3000 : 125000); else if (!r.void && session === s) rkLoadMe(); }
      catch (e) { k.res = { err: e.message || '계급 점수를 저장하지 못했어요' }; }
      if (session === s && s.state === 'over') renderOverlay();
    };
    go();
  }
  async function rkAi(s) {
    if (!s || session !== s || !rkOn(s.id) || !RK_AI_LV.includes(s.level) || (s.players || 2) !== 2 || !s.result || !s.result.result || !s.save || s.save.status !== 'saved') return;
    try {
      const r = await Hub.gameRankAi(s.id, s.level, s.result.result, s.result.duration_sec || 0);
      if (session !== s) return;
      s.rkAiRes = r; if (r && r.delta) rkLoadMe();
      if (s.state === 'over') renderOverlay();
    } catch (e) { /* 계급 표가 없거나 오류면 조용히 */ }
  }
  function rkMeLine() {
    const m = session.rkMe; if (!m) return '';
    const t = rkTierOf(+m.pts || 0, m.pos);
    return `<div class="rk-me">${rkImg(t)}<span>내 계급 <b>${RK_NAMES[t]}</b> · ${fmt(+m.pts || 0)}점</span><small>${m.w || 0}승 ${m.l || 0}패${m.d ? ' ' + m.d + '무' : ''}</small></div>`;
  }
  function rkReadyHTML(cfg, inRoom) {
    if (!session || !rkOn(session.id) || inRoom || session.qm) return '';
    if (session.rk && session.rk.finding) {
      const i = session.rk.info || {}, sec = Math.round((Date.now() - session.rk.t0) / 1000);
      return `<div class="rk-box">${rkMeLine()}<div class="rk-h">⚔ 계급전 상대 찾는 중… <b class="num">${sec}초</b></div>
        <p class="ov-hint">${i.range === -1 ? '이제 점수와 상관없이 찾아요' : `내 점수 ±${i.range || 50}점 안에서 찾는 중`} · 기다리는 사람 ${i.n != null ? i.n : '?'}명</p>
        <button class="btn btn-sm" type="button" data-rk="cancel">그만 찾기</button></div>`;
    }
    if (session.mode !== 'online') return Hub.user ? `<div class="rk-box rk-mini">${rkMeLine()}</div>` : '';
    return `<div class="rk-box">${Hub.user ? rkMeLine() : ''}
      <button class="btn btn-primary rk-go" type="button" data-rk="find" ${Hub.user ? '' : 'disabled'}>⚔ 계급전 (자동 짝짓기)</button>
      <p class="ov-hint">${Hub.user ? '비슷한 계급의 상대를 찾아 바로 대결해요' + (cfg.players ? ' (1:1)' : '') + ' · 같은 계급끼리 이기면 +20점' : '로그인하면 계급전을 할 수 있어요'}</p></div>`;
  }
  function rkOverHTML() {
    const s = session; if (!s || !rkOn(s.id)) return '';
    const NOTE = { pair5: '오늘 이 상대와는 5판을 넘어서 점수 없음', pair7d: '이번 주 이 상대에게서 얻을 점수를 다 얻었어요', day15: '오늘 계급전 15판을 다 해서 점수 없음' };
    const WHY = { mismatch: '두 사람 결과가 서로 달라요', short: '너무 빨리 끝났어요', nostart: '둘 다 시작하지 않았어요', early: '시작 5초 안에 끝났어요' };
    if (s.mode === 'online' && s.rk && s.rk.res) {
      const r = s.rk.res;
      if (r.wait) return '<p class="ov-note rk-note">⚔ 계급 점수 계산 중…</p>';
      if (r.err) return `<p class="ov-note bad">⚔ ${esc(r.err)}</p>`;
      if (r.void) return `<p class="ov-note rk-note">⚔ 이번 판은 계급 점수 없음 (${WHY[r.reason] || '무효'})</p>`;
      if (!r.done) return '<p class="ov-note rk-note">⚔ 상대 결과를 기다리는 중… (늦어도 2분 뒤 정리돼요)</p>';
      const t = rkTierOf(+r.pts || 0);
      return `<p class="ov-note rk-note ${r.delta > 0 ? 'ok' : ''}">${rkImg(t)} 계급 점수 <b>${r.delta > 0 ? '+' : ''}${r.delta}점</b> → ${fmt(+r.pts || 0)}점 (${RK_NAMES[t]})${r.note && NOTE[r.note] ? ' · ' + NOTE[r.note] : ''}</p>`;
    }
    if (s.mode === 'ai' && s.rkAiRes && s.result) {
      const r = s.rkAiRes, t = rkTierOf(+r.pts || 0);
      if (r.why === 'level' || r.why === 'guest') return '';
      if (r.why === 'norecord' || r.why === 'short') return '<p class="ov-note rk-note">⚔ 이번 판은 계급 점수 없음</p>';
      const extra = r.why === 'cap450' ? ' · 컴퓨터로는 금별(450점)까지만 올라요' : r.why === 'day30' ? ' · 오늘 컴퓨터 계급 점수를 다 채웠어요' : '';
      return `<p class="ov-note rk-note ${r.delta > 0 ? 'ok' : ''}">${rkImg(t)} 계급 점수 <b>${r.delta > 0 ? '+' : ''}${r.delta}점</b> → ${fmt(+r.pts || 0)}점 (${RK_NAMES[t]})${extra}</p>`;
    }
    return '';
  }

  /* ---------- 보드게임 온라인 대결 (방 코드, 2명) ----------
   * 방장 = 먼저 들어온 사람. 판마다 선/후를 번갈아 맡음. 수는 { t:'mv', m } 로 주고받음. */
  const NET_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let netGuest = '손님' + (1000 + Math.random() * 9000 | 0);
  const netNick = () => (Hub.user ? Hub.user.nickname : netGuest);
  function netLobby() {
    if (!session || session.lobby) return;
    const s = session;
    s.lobby = { rooms: [], quick: [] };
    s.lobby.ch = Hub.channel('blobby-' + s.id, {
      onPeers(list) {
        s.lobby.rooms = list.filter(r => r && r.code); s.lobby.quick = list.filter(r => r && r.q && r.id && r.id !== Hub.clientId && !(r.uid && Hub.user && r.uid === Hub.user.id) && (!(SET.get(s.id) || {}).maxHumans || r.players === s.players));   // v513 축구: 같은 방식끼리만 · 같은 아이디의 다른 창과는 짝짓지 않음
        if (session === s && s.mode === 'online' && !s.net && s.state !== 'playing') renderOverlay();
      },
      onMsg: m => qmMsg(s, m), onError() { toast('실시간 서버에 연결하지 못했어요.'); }
    });
  }
  /* ---------- 빠른 매칭 (settings.js 의 quick: true) ----------
   *  ⚡ 빠른 매칭 = 로그인·계급 조건 없이 지금 기다리는 사람과 바로 1:1. 계급 점수는 안 바뀌고 포인트는 온라인 대결과 같음. 서버 표(SQL) 없이 로비 채널(blobby-게임)만 씀
   *  기다리는 사람은 로비에 { q: 1, id, nick, at } 로 보임 → 가장 오래 기다린 사람이 다음 사람에게 'ask' → 'ok' 가 오면 둘 다 비밀 방(broom-게임-Q…)으로 → 방장이 바로 시작
   *  대답이 없으면(휴대폰이 잠든 창 등) 3초 뒤 그 사람을 잠시 건너뜀 · 맨 앞사람이 멈춰 있어도 4초 뒤에는 뒷사람이 먼저 물어봄 */
  const QM = { ASK_MS: 3000, SKIP_MS: 10000, TURN_MS: 4000, ROOM_MS: 12000, SLOW_SEC: 20 };
  function qmTrack(s) { const q = s.qm; q.uid = Hub.user ? Hub.user.id : null; q.nick = netNick(); s.lobby.ch.track({ q: 1, id: Hub.clientId, nick: q.nick, at: q.at, players: s.players || 2 }); }
  function qmFind() {
    const s = session; if (!s) return;
    qmStop(s); rkStop(s, true); netLeave(); netLobby();
    s.mode = 'online'; s.state = 'ready'; s.result = null; s.save = null; { const c = SET.get(s.id) || {}; if (c.quickPlayers) s.players = c.quickPlayers; }   // v515 축구: 빠른 매칭은 늘 1대1
    s.qm = { at: Date.now(), ask: null, skip: {}, since: 0, iv: setInterval(() => qmTick(s), 1000) };
    qmTrack(s); renderOverlay(); qmTick(s);
  }
  function qmStop(s) {
    if (!s || !s.qm) return;
    clearInterval(s.qm.iv); s.qm = null;
    if (s.lobby) try { s.lobby.ch.untrack(); } catch (e) { /* noop */ }
  }
  function qmTick(s) {
    const q = s.qm; if (!q) return;
    if (session !== s) { qmStop(s); return; }
    if (q.uid !== (Hub.user ? Hub.user.id : null) || q.nick !== netNick()) qmTrack(s);   // 찾는 도중 로그인·로그아웃
    const now = Date.now(), sec = Math.round((now - q.at) / 1000), el = $('#qmSec');
    if (el) el.textContent = sec + '초';
    if (sec >= QM.SLOW_SEC && !q.slow) { q.slow = true; renderOverlay(); }
    if (q.ask && now - q.ask.t > QM.ASK_MS) { q.skip[q.ask.to] = now + QM.SKIP_MS; q.ask = null; }
    if (q.ask) return;
    const list = s.lobby.quick.filter(p => !(q.skip[p.id] > now)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    if (!list.length) { q.since = 0; return; }
    q.since = q.since || now;
    const p = list[0], first = q.at < p.at || (q.at === p.at && Hub.clientId < p.id);
    if (!first && now - q.since < QM.TURN_MS) return;
    q.ask = { to: p.id, t: now, code: 'Q' + Array.from({ length: 7 }, () => NET_CODE[Math.random() * NET_CODE.length | 0]).join('') };
    s.lobby.ch.send({ t: 'qm', k: 'ask', from: Hub.clientId, to: p.id, code: q.ask.code });
  }
  function qmMsg(s, m) {
    const q = s.qm; if (!m || m.t !== 'qm' || m.to !== Hub.clientId || session !== s || !q || typeof m.from !== 'string') return;
    const say = k => s.lobby.ch.send({ t: 'qm', k, from: Hub.clientId, to: m.from, code: m.code });
    if (m.k === 'ask') {
      if (!/^Q[A-Z0-9]{7}$/.test(m.code || '')) return;
      if (q.ask && q.ask.to !== m.from) { say('no'); return; }          // 다른 사람에게 묻는 중
      if (q.ask && Hub.clientId < m.from) return;                       // 서로 동시에 물으면 번호가 앞인 쪽 방으로
      say('ok'); qmGo(s, m.code);
    } else if (q.ask && q.ask.to === m.from && q.ask.code === m.code) {
      if (m.k === 'ok') qmGo(s, m.code);
      else if (m.k === 'no') { q.skip[m.from] = Date.now() + 1500; q.ask = null; }
    }
  }
  function qmGo(s, code) {
    qmStop(s);
    netJoin(code, { quick: true, round: Math.random() * 2 | 0 });   // 선·후는 무작위, 한 판 더는 번갈아
    const n = s.net;
    if (document.hidden) {   // 다른 탭을 보고 있으면 탭 제목으로 알림
      const old = document.title, back = () => { if (document.hidden) return; document.title = old; document.removeEventListener('visibilitychange', back); };
      document.title = '⚡ 상대를 찾았어요!'; document.addEventListener('visibilitychange', back);
    }
    setTimeout(() => { if (session === s && s.net === n && s.state === 'ready') { toast('상대가 들어오지 않아 다시 찾을게요.'); qmFind(); } }, QM.ROOM_MS);
  }
  function qmHTML(cfg) {
    const s = session, q = s.qm, others = s.lobby ? s.lobby.quick.length : 0;
    return `<div class="rk-box qm-box"><div class="rk-h">⚡ 빠른 매칭 상대 찾는 중… <b class="num" id="qmSec">${Math.round((Date.now() - q.at) / 1000)}초</b></div>
      <p class="ov-hint">${others ? `기다리는 사람이 ${others}명 더 있어요. 곧 이어져요!` : q.slow ? '아직 기다리는 사람이 없어요. 이 화면을 켜 두면 누가 들어올 때 바로 시작돼요.' : '상대가 나타나면 바로 시작돼요 · 계급 점수는 바뀌지 않아요'}</p>
      <div class="qm-btns"><button class="btn btn-sm" type="button" data-qm="cancel">그만 찾기</button>${q.slow && !others ? `<button class="btn btn-sm" type="button" data-qm="ai">${cfg.aiLabel || 'AI 대전'} 하기</button>` : ''}</div></div>`;
  }
  function netAdvertise() {
    const s = session, n = s && s.net; if (!n || n.ranked || n.quick || !s.lobby || n.hostId !== Hub.clientId) return;   // v296 계급전 방은 목록에 안 보임
    s.lobby.ch.track({ code: n.code, nick: netNick(), count: n.peers.length, status: s.state === 'playing' ? 'playing' : 'waiting', at: n.joinedAt });
  }
  function netJoin(code, opt) {
    netLeave();
    const s = session, n = s.net = { code, peers: [], hostId: Hub.clientId, joinedAt: Date.now(), round: 0, side: 0, oppId: null, oppNick: '', ...(opt || {}) };
    n.ch = Hub.channel('broom-' + s.id + '-' + code, {
      onPeers: list => netPeers(s, list),
      onMsg: m => netMsg(s, m),
      onError() { toast('방에 연결하지 못했어요.'); }
    });
    netTrack();
    renderOverlay();
    const max = netMax();
    setTimeout(() => {
      if (session !== s || s.net !== n) return;
      if (!n.peers.slice(0, max).some(p => p.id === Hub.clientId) && n.peers.length >= max) { toast('방이 꽉 찼어요. (최대 ' + max + '명)'); netLeave(); renderOverlay(); }
    }, 1500);
  }
  // 'room' 방식(숫자 코드·배구·격투): 최대 인원 = 고를 수 있는 가장 큰 인원
  const netMax = () => { const cfg = SET.get(session.id) || {}; return cfg.netRoom ? Math.max(...(cfg.players || [2])) : 2; };
  function netTrack() {
    const n = session && session.net; if (!n) return;
    n.ch.track({ id: Hub.clientId, nick: netNick(), avatar: Hub.user ? Hub.user.avatar : null, joinedAt: n.joinedAt, players: session.players || 2, sub: session.sub || null });
  }
  function netLeave() {
    const s = session, n = s && s.net; if (!n) return;
    try { n.ch.leave(); } catch (e) { /* noop */ }
    if (s.lobby) try { s.lobby.ch.untrack(); } catch (e) { /* noop */ }
    s.net = null;
  }
  function netPeers(s, list) {
    const n = s.net; if (!n || session !== s) return;
    n.peers = list.filter(p => p && p.id).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    n.hostId = n.peers.length ? n.peers[0].id : Hub.clientId;
    // 대국 중 상대가 나가면 내 승리
    if (s.state === 'playing' && n.oppId && !n.peers.some(p => p.id === n.oppId)) { if (!netEarly(s, n.opp || { id: n.oppId, nick: n.oppNick }, 'left')) toast('상대가 나갔어요.'); s.inst.remote({ resign: 1, left: 1 }); }
    if (n.roster && s.state === 'playing') n.roster.forEach(r => {
      if (r.id !== Hub.clientId && !r.gone && !n.peers.some(p => p.id === r.id)) {
        r.gone = true; const early = netEarly(s, r, 'left');
        if (!early && n.ranked && s.rk && s.rk.match === n.ranked) {   // v332 계급전(배구·테니스·일단 덤벼·메카): 상대가 나가면 컴퓨터로 이어 하지 않고 바로 내 승리
          if (s.rkLeftWin) return; s.rkLeftWin = true; toast(r.nick + ' 님이 나가서 계급전은 내 승리예요.');
          setTimeout(() => {
            if (session !== s || s.state !== 'playing' || s.net !== n) return;
            try { s.inst.destroy(); } catch (er) { /* noop */ }
            s.inst = window.GoGames[s.id].create($('#gameCanvas'), s.hooks);
            finishBoard({ win: true, winner: -1, duration_sec: Math.round((Date.now() - n.startAt) / 1000), title: '승리!', message: r.nick + ' 님이 경기 도중 나갔어요.' });
          }, 0);
          return;
        }
        if (!early) toast(r.nick + ' 님이 나갔어요.'); s.inst.remote({ left: r.id, wasHost: r.id === n.roster[0].id });
      }
    });
    netAdvertise();
    if ((n.ranked || n.quick) && !n.rkGo && s.state === 'ready' && n.hostId === Hub.clientId && n.peers.length >= 2) { n.rkGo = true; setTimeout(() => { if (session === s && s.net === n && s.state === 'ready') netHostStart(); }, 1500); }   // v296 계급전: 둘 다 들어오면 방장이 1.5초 뒤 바로 시작
    if (n.quick && s.state === 'ready') { if (n.peers.length >= 2) n.met = true; else if (n.met) { toast('상대가 나가서 다른 상대를 찾을게요.'); qmFind(); return; } }
    if (s.state !== 'playing') renderOverlay();
  }
  function netMsg(s, m) {
    if (!m || session !== s || !s.net) return;
    if (m.t === 'start') { if (m.roster) netStartRoom(m); else netStart(m.hostSide); }
    else if (m.t === 'mv' && s.state === 'playing') {
      if (m.m && m.m.resign && !m.m.left && s.net.oppId && !(SET.get(s.id) || {}).netRoom) netEarly(s, s.net.opp || { id: s.net.oppId, nick: s.net.oppNick }, 'resign');   // v68 상대가 5초 안에 기권
      s.inst.remote(m.m);
    }
  }
  /* v68 무단 이탈: 온라인 대결 시작 5초(Hub.QUIT_SEC) 안에 누가 나가거나(창 닫기·방 나가기) 기권하면 → 그 판은 무효(승패·무승부·포인트 없음)
   *  + 관리자만 보는 '무단 이탈' 기록 한 줄. 남은 사람 중 맨 앞 사람(회원) 화면이 남김. 내가 기권했는데 상대가 모두 손님이면 내 화면이 남김 */
  function netEarly(s, who, kind) {
    const n = s && s.net; if (!n || n.early || !n.startAt || s.state !== 'playing' || !who) return false;
    const ms = Date.now() - n.startAt; if (ms >= (Hub.QUIT_SEC || 5) * 1000) return false;
    const me = who.id === Hub.clientId, e = n.early = { id: who.id, nick: who.nick || '', uid: who.uid || null, kind, sec: ms / 1000, me };
    const humans = n.roster ? n.roster.map(r => ({ id: r.id, uid: r.uid || null })) : [{ id: Hub.clientId, uid: Hub.user ? Hub.user.id : null }, { id: n.oppId, uid: n.opp ? n.opp.uid || null : null }];
    const stay = humans.filter(h => h.id !== who.id && !(n.roster || []).some(r => r.id === h.id && r.gone && r.id !== who.id));
    const reporter = me ? (stay.some(h => h.uid) ? null : Hub.clientId) : (stay.find(h => h.uid) || {}).id;
    if (reporter === Hub.clientId && Hub.user && Hub.logQuit) Hub.logQuit({ game_id: s.id, quitter: e.uid, quitter_nick: e.nick, kind, sec: e.sec, extra: { code: n.code, players: humans.length, mode: n.roster ? 'room' : 'pair' } });
    toast(me ? `시작 ${Hub.QUIT_SEC || 5}초 안에 기권해서 이 판은 무효예요.` : `${who.nick || '상대'} 님이 ${Hub.QUIT_SEC || 5}초 안에 ${kind === 'resign' ? '기권해' : '나가'}서 이 판은 무효예요. (승패·포인트 없음)`);
    // room 방식(배구·격투 등): 남은 사람이 나 혼자면 컴퓨터와 계속하지 않고 바로 '무효 판'으로 끝냄
    if (n.roster && !me && n.roster.every(r => r.id === Hub.clientId || r.gone || r.id === who.id) && s.hooks) setTimeout(() => {
      if (session !== s || s.state !== 'playing' || !s.net || s.net.early !== e) return;
      try { s.inst.destroy(); } catch (er) { /* noop */ }
      s.inst = window.GoGames[s.id].create($('#gameCanvas'), s.hooks);
      finishBoard({ winner: -1, duration_sec: Math.round(e.sec), message: '' });
    }, 0);
    return true;
  }
  function netStart(hostSide) {
    const s = session, n = s.net; if (!n) return;
    const players = n.peers.slice(0, 2); if (!players.some(p => p.id === Hub.clientId)) return;
    n.side = n.hostId === Hub.clientId ? hostSide : 1 - hostSide;
    const opp = players.find(p => p.id !== Hub.clientId) || {};
    n.oppId = opp.id || null; n.oppNick = opp.nick || '상대'; n.opp = opp.id ? { id: opp.id, nick: opp.nick || '상대', uid: opp.uid || null } : null;
    n.startAt = Date.now(); n.early = null;   // v68
    s.result = null; s.save = null;
    s.inst.start({ mode: 'online', side: n.side, oppAvatar: opp.avatar || null, oppNick: n.oppNick }); BGM.restart();
    netAdvertise();
  }
  // 'room' 방식: 방장이 들어온 순서대로 자리를 정해 모두에게 보냄 (빈자리는 방장 기기의 컴퓨터)
  function netStartRoom(m) {
    const s = session, n = s.net; if (!n) return;
    const me = m.roster.findIndex(r => r.id === Hub.clientId); if (me < 0) return;
    n.roster = m.roster.map(r => ({ ...r })); n.side = null; n.oppId = null;
    n.oppNick = m.roster.filter(r => r.id !== Hub.clientId).map(r => r.nick).join(', ');
    n.startAt = Date.now(); n.early = null; s.rkLeftWin = false;   // v68 · v332
    s.result = null; s.save = null;
    s.inst.start({ mode: 'online', players: m.players, sub: m.sub || null, seed: m.seed, roster: m.roster, me, host: m.roster[0].id === Hub.clientId, level: 'normal' }); BGM.restart();
    netAdvertise();
  }
  function netHostStart() {
    const n = session && session.net; if (!n || n.hostId !== Hub.clientId || n.peers.length < 2) return;
    const cfg = SET.get(session.id) || {};
    if (cfg.netRoom) {
      const np = n.ranked ? 2 : session.players || 2, humans = n.peers.slice(0, n.ranked ? 2 : netMax());   // v332 계급전은 1:1 (방장이 2:2 를 골라 두었어도)
      if (cfg.maxHumans && humans.length > maxHumans(cfg, np)) { toast(`${playersLabel(cfg, np)}은 플레이어 ${maxHumans(cfg, np)}명까지 할 수 있어요. ${cfg.players.filter(k => maxHumans(cfg, k) >= humans.length).map(k => playersLabel(cfg, k)).join(', ')}로 바꾸면 모두 함께 해요.`); return; }
      if (!cfg.maxHumans && humans.length > np) { toast('사람이 ' + humans.length + '명이에요. 인원을 ' + humans.length + ' 이상으로 골라 주세요.'); return; }
      const m = { t: 'start', seed: (Math.random() * 2147483647) | 0, players: np, sub: cfg.teams ? netTeams(cfg, humans).map(t => t[0]).join('-') : session.sub || null, roster: humans.map(p => ({ id: p.id, nick: p.nick, avatar: p.avatar || null, uid: p.uid || null })) };
      n.ch.send(m); netStartRoom(m); return;
    }
    const hostSide = n.round++ % 2;
    n.ch.send({ t: 'start', hostSide });
    netStart(hostSide);
  }
  // 온라인 대기 화면 (오버레이 안)
  const playersLabel = (cfg, n) => (cfg.teamLabels && cfg.teamLabels[n]) || n + '명';
  /* v511 팀 고르기: cfg.teams = [[id, 이름, [윗옷, 무늬, 바지], …]] · 고른 값은 session.sub 에 '우리-상대' 로 (온라인은 방장이 고름) */
  function teamPair(cfg, v) { const T = cfg.teams, q = String(v || '').split('-').map(k => T.find(t => t[0] === k)), a = q[0] || T[0]; return [a, q[1] && q[1] !== a ? q[1] : T.find(t => t !== a && t !== T[1]) || T[1]]; }
  const teamShirt = t => { const [c, m, s] = t[2]; return `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><g stroke="#05081A" stroke-width="2" stroke-linejoin="round"><path d="M12 25h16v11h-7l-1-5-1 5h-7z" fill="${s}"/><path d="M14 4h12l10 6-4 8-4-2v12H12V16l-4 2-4-8z" fill="${c}"/></g>${t[4] ? `<path d="M15 6h3v21h-3zM22 6h3v21h-3z" fill="${m}"/>` : `<path d="M13 19h14v4H13z" fill="${m}"/>`}</svg>`; };
  // v513 혼자 = 우리 팀 · 상대 팀을 고름 · 온라인 = 저마다 자기 팀만 고름 (상대 팀은 상대가 고름)
  const teamRowsHTML = (cfg, on) => teamPair(cfg, session.sub).slice(0, on ? 1 : 2).map((t, i) => { const nm = on ? '내 팀' : ['우리 팀', '상대 팀'][i]; return `<div class="mode-row"><span class="mode-lbl">${nm}</span><div class="mode-btns team-pick"><button class="btn" type="button" data-team="${i}:-1" aria-label="${nm} 앞 팀">◀</button><button class="btn team-now" type="button" data-team="${i}:1" aria-label="${nm} ${esc(t[1])}, 누르면 다음 팀">${teamShirt(t)}<b>${esc(t[1])}</b></button><button class="btn" type="button" data-team="${i}:1" aria-label="${nm} 다음 팀">▶</button></div></div>`; }).join('');
  function teamStep(cfg, i, d) { const T = cfg.teams, p = teamPair(cfg, session.sub), old = p[i], on = session.mode === 'online'; let k = T.indexOf(p[i]); do k = (k + d + T.length) % T.length; while (!on && T[k] === p[1 - i]); p[i] = T[k]; if (p[0] === p[1]) p[1 - i] = old; session.sub = p.map(t => t[0]).join('-'); }
  const netTeams = (cfg, peers) => peers.slice(0, 2).map(p => teamPair(cfg, p.id === Hub.clientId ? session.sub : p.sub)[0]);   // [방장의 팀, 두 번째 사람의 팀]
  const maxHumans = (cfg, np) => (cfg.maxHumans && cfg.maxHumans[np]) || np;   // 단추 번호 → 온라인에 들어갈 수 있는 사람 수
  function netPanelHTML(cfg) {
    const s = session, n = s.net;
    const sides = (cfg.sides || '선 · 후').split('/')[0].split('·').map(x => x.trim());
    if (!n) {
      const rooms = (s.lobby ? s.lobby.rooms : []).filter(r => r.status !== 'playing' && r.count < 2);
      return `<div class="net-box">
        <button class="btn btn-primary" type="button" data-net="create">방 만들기</button>
        <form class="code-row" data-net-form><input maxlength="4" placeholder="코드 4자리" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="방 코드"><button class="btn" type="submit">입장</button></form>
        ${cfg.quick && s.lobby && s.lobby.quick.length ? `<p class="ov-hint">⚡ 지금 <b>${s.lobby.quick.length}명</b>이 빠른 매칭에서 상대를 기다려요</p>` : ''}
        ${rooms.length ? `<div class="net-rooms">${rooms.slice(0, 5).map(r => `<button class="btn btn-sm" type="button" data-net-join="${esc(r.code)}">${esc(r.nick)}의 방 · ${esc(r.code)}</button>`).join('')}</div>` : '<p class="ov-hint">열린 방이 없으면 방을 만들고 코드를 친구에게 알려 주세요.</p>'}
        <button class="btn btn-sm" type="button" data-net="back">← 뒤로 (AI 대전 고르기)</button>
      </div>`;
    }
    if (n.ranked) { const opp = n.peers.find(p => p.id !== Hub.clientId);   // v296 계급전 방
      return `<div class="net-box rk-box"><div class="rk-h">⚔ 계급전 상대를 찾았어요!</div><p class="ov-hint">${opp ? '<b>' + esc(opp.nick) + '</b> 님과 곧 시작해요…' : '상대가 들어오는 중…'}</p><button class="btn btn-sm" type="button" data-rk="quit">그만두기</button></div>`; }
    if (n.quick) { const opp = n.peers.find(p => p.id !== Hub.clientId);
      return `<div class="net-box rk-box qm-box"><div class="rk-h">⚡ 상대를 찾았어요!</div><p class="ov-hint">${opp ? '<b>' + esc(opp.nick) + '</b> 님과 곧 시작해요…' : '상대가 들어오는 중…'}</p><button class="btn btn-sm" type="button" data-net="leave">그만두기</button></div>`; }
    const host = n.hostId === Hub.clientId, two = n.peers.length >= 2;
    const mySide = host ? n.round % 2 : 1 - n.round % 2;
    const hostPeer = n.peers.find(p => p.id === n.hostId) || {}, np = host ? (session.players || 2) : (hostPeer.players || 2), max = cfg.maxHumans ? Math.max(n.peers.length, maxHumans(cfg, np)) : netMax();
    return `<div class="net-box">
      <div class="net-code">방 코드 <b class="num">${esc(n.code)}</b></div>
      ${host ? `<button class="btn btn-primary" type="button" data-net="start" ${two ? '' : 'disabled'}>${two ? '시작 ▶' : '친구를 기다리는 중…'}</button>` : `<p class="ov-hint">${two ? '방장이 시작하면 바로 시작돼요.' : '방장을 기다리는 중…'}</p>`}
      <ul class="net-peers">${n.peers.slice(0, max).map((p, i) => `<li>${esc(p.nick)}${cfg.teams && cfg.maxHumans && two && i < maxHumans(cfg, np) ? ' <small>' + (maxHumans(cfg, np) > 2 ? (i % 2 + 1) + '편 · ' : '') + esc(netTeams(cfg, n.peers)[i % 2][1]) + ' 팀</small>' : ''}${p.id === Hub.clientId ? ' <small>(나)</small>' : ''}${p.id === n.hostId ? ' <small>방장</small>' : ''}</li>`).join('')}${n.peers.length < max ? `<li class="wait">${two ? '더 들어올 수 있어요…' : '상대를 기다리는 중…'}</li>` : ''}</ul>
      ${cfg.netRoom ? `<p class="ov-hint">방장 설정: <b>${esc(playersLabel(cfg, np))}</b>${cfg.teams && two ? ' · <b>' + netTeams(cfg, n.peers).map(t => esc(t[1])).join(' 대 ') + '</b>' : ''}${maxHumans(cfg, np) > n.peers.length && !(cfg.maxHumans && maxHumans(cfg, np) === 2) ? ' · 빈자리는 컴퓨터' : ''}</p>` : two ? `<p class="ov-hint">이번 판: 나는 <b>${esc(sides[mySide] || (mySide ? '후' : '선'))}</b> (판마다 바뀌어요)</p>` : ''}
      <button class="btn btn-sm" type="button" data-net="leave">방 나가기</button>
    </div>`;
  }
  function renderBoardCard() {
    const el = $('#playerCard'); if (!el || !session) return;
    const cfg = SET.get(session.id), u = Hub.user, pts = cfg.points, ls = cfg.levelScore || {};
    el.innerHTML = `
      <div class="pc-top">${avCanvas(u ? u.avatar : {}, 4, 'full', 'pc-av')}
        <div class="pc-info"><b>${u ? esc(u.nickname) : '손님'}</b>${u ? `<span class="lv">Lv.${Hub.levelInfo(u.earned).level}</span><span class="num pc-pt">${fmt(u.points)}P</span>` : '<span class="small">로그인하면 포인트를 모아요</span>'}</div></div>
      <dl class="rules">${cfg.cardRules ? cfg.cardRules() : `
        <dt>포인트</dt><dd>${(session.players || 2) > 2 && cfg.pointsByRank ? rankPointText(cfg, session.players) : `컴퓨터에게 승리 <b class="plus">+${pts.win}P</b> · 패배 <b class="minus">${pts.lose}P</b> · 무승부 0P`}</dd>
        <dt>랭킹 점수</dt><dd>${cfg.stepLevels ? `이긴 단계 × 100 · 1단계 ${ls.l1} … ${cfg.stepLevels}단계 ${fmt(ls['l' + cfg.stepLevels])}${ls['l' + (cfg.stepLevels + 1)] ? ` · AI 대전 ${fmt(ls['l' + (cfg.stepLevels + 1)])}` : ''} (랭킹에는 'N단계'로 보여요)` : `이긴 난이도 · 쉬움 ${ls.easy || 100} / 보통 ${ls.normal || 200} / 어려움 ${ls.hard || 300}`}</dd>
        ${cfg.noLocal ? '' : '<dt>오프라인</dt><dd>한 기기로 번갈아 두기 · 포인트 없음</dd>'}
        ${cfg.online ? `<dt>온라인</dt><dd>방 코드로 다른 기기 친구와 · 승리 <b class="plus">+${pts.win}P</b> · 패배 <b class="minus">${pts.lose}P</b></dd>` : ''}`}
      </dl>`;
    AV.paintAll(el);
  }
  /* v258 선생님 12/1: 이벤트 게임(닷지·한글 타자연습) 게임 끝 화면을 Gemini 그림으로 화려하게
   *  그림: img/xmas/res_frame.png (금 테 · 위 빨간 리본 · 안쪽 남색 = border-image) · res_btn_gold/red/green.png
   *  o = { ribbon, av, big, msg, hint, note, btns: [[색, 속성, 글]] } — 타자연습(games/study/typing)도 window.GoEvResult 로 같이 씀 */
  const evImg = n => new URL('img/xmas/' + n + '?v=258', location.href).href;
  function evSaveNote(s, r) {
    if (!s || !s.status) return '';
    if (s.status === 'saving') return '<p class="evr-note">기록 저장 중…</p>';
    if (s.status === 'saved' && s.queued) return '<p class="evr-note">지금은 오프라인이에요. 연결되면 자동으로 저장돼요.</p>';
    if (s.status === 'saved') return `<p class="evr-note ok">${pointText(s.gained, s.delta)} · 전적에 저장했어요</p>`;
    if (s.status === 'error') return `<p class="evr-note bad">${esc(s.msg)}</p>`;
    if (s.status === 'short') return '<p class="evr-note">3초 넘게 버텨야 기록이 남아요 · 이번 판은 너무 짧아서 저장하지 않았어요</p>';   // v395
    if (s.status === 'guest') return `<p class="evr-note">로그인하면 이 기록과 포인트가 남아요.</p><button class="btn btn-primary" type="button" data-ov="save">로그인하고 기록 저장</button>`;
    return '';
  }
  function evResultHtml(o) {
    return `<div class="ov-box ov-evres"><div class="evr-panel" style="--evr:url('${evImg('res_frame.png')}')">
      <div class="evr-ribbon" style="--evrb:url('${evImg('res_ribbon.png')}')"><span>${o.ribbon}</span></div>
      <div class="evr-in">
        ${o.av ? avCanvas(Hub.user ? Hub.user.avatar : {}, 4, 'full', 'ov-avatar evr-av') : ''}
        <div class="evr-big">${o.big}</div>
        ${o.msg ? `<p class="evr-msg">${o.msg}</p>` : ''}${o.hint ? `<p class="evr-hint">${o.hint}</p>` : ''}
        ${o.note || ''}
        <div class="evr-btns">${o.btns.map(([c, at, t]) => at.startsWith('href') ? `<a class="evr-btn" ${at} style="--evb:url('${evImg('res_btn_' + c + '.png')}')"><span>${t}</span></a>` : `<button class="evr-btn" type="button" ${at} style="--evb:url('${evImg('res_btn_' + c + '.png')}')"><span>${t}</span></button>`).join('')}</div>
      </div></div></div>`;
  }
  window.GoEvResult = (o) => evResultHtml(o);
  /* v398 휴대폰 세로: 끝난 화면의 [다시 하기]가 화면 아래로 밀려 안 보이면 보이는 데까지 한 번만 내려 줌 */
  function seeResult(ov, st) {
    if (st !== 'over') { session.sawEnd = false; return; }
    if (session.sawEnd || !matchMedia('(max-width: 560px) and (orientation: portrait)').matches) return;
    session.sawEnd = true;
    setTimeout(() => { const b = ov.isConnected && ov.querySelector('[data-ov="again"]'); if (!b) return; const d = b.getBoundingClientRect().bottom + 14 - innerHeight; if (d > 0) window.scrollBy({ top: d, behavior: 'smooth' }); }, 350);
  }
  function renderBoardOverlay() {
    const ov = $('#ov'); if (!ov || !session) return;
    const g = gameById(session.id), cfg = SET.get(session.id), st = session.state;
    // 방 목록이 바뀌어 화면을 다시 그려도, 입력 중인 방 코드는 지우지 않음
    const codeIn = ov.querySelector('[data-net-form] input'), keep = codeIn ? { v: codeIn.value, f: document.activeElement === codeIn } : null;
    ov.hidden = st === 'playing';
    const np = session.players || 2;
    if (TD.on === session.id && (st === 'ready' || st === 'over')) {   // v429 오늘의 도전
      session.mode = 'ai'; session.level = (cfg.aiLevels || ['normal'])[0];
      ov.innerHTML = st === 'ready' ? TD.readyHTML(session.id, 'data-ov="start"') : TD.overHTML(session.id, session.save, 'data-ov="again"', 'data-ov="save"');
    } else if (st === 'ready' && cfg.soloStart) {   // v254 이벤트 게임(닷지): 혼자 하기만 · Gemini 시작 버튼 + 설명 판
      const E = cfg.soloStart; session.mode = 'ai'; session.level = (cfg.aiLevels || ['normal'])[0];
      ov.innerHTML = `<div class="ov-box ov-ev ov-ev-${esc(session.id)}">
        <div class="ev-head">${E.badge ? `<span class="ev-badge">${esc(E.badge)}</span>` : ''}<div class="ev-title">${esc(E.title || g.name)}</div>${E.sub ? `<p class="ev-sub">${E.sub}</p>` : ''}</div>
        <button class="ev-start" type="button" data-ov="start" style="--evbtn:url('${new URL(E.btn, location.href).href}')"><span>${esc(E.label || '시작')} ▶</span></button>
        <div class="ev-panel" style="--evpan:url('${new URL(E.panel, location.href).href}')"><ul>${(E.lines || []).map(l => `<li>${l}</li>`).join('')}</ul></div>
        ${Hub.user ? '' : '<p class="ev-guest">손님 플레이 · 로그인하면 기록과 포인트가 남아요</p>'}</div>`;
    } else if (st === 'ready') {
      const lvName = l => (cfg.levelNames && cfg.levelNames[l]) || LEVEL_NAME[l];
      fixLockedLevel(cfg);
      const lv = (cfg.aiLevels || ['easy', 'normal', 'hard']).map(l => { const open = levelOpen(cfg, session.id, l), n = stepOf(l), ai = cfg.stepLevels && n > cfg.stepLevels;
        return `<button class="btn ${session.mode === 'ai' && session.level === l ? 'btn-sun' : ''}${open ? '' : ' locked'}${ai ? ' ai-lv' : ''}" type="button" data-pick="ai:${l}" ${open ? '' : `disabled title="${ai ? cfg.stepLevels + '단계' : (n - 1) + '단계'}를 이기면 열려요"`}>${lvName(l)}${open ? '' : '<small>잠김</small>'}</button>`; }).join('');
      const openTo = Math.min((cfg.aiLevels || []).length, Math.max(cfg.unlockFree, beaten(session.id) + 1));   // AI 대전이 없으면 10단계까지
      const lockNote = cfg.unlockFree ? `<p class="lv-note">1~${cfg.unlockFree}단계 자유 · 이기면 다음 단계가 열려요 · 지금 <b>${openTo > cfg.stepLevels ? 'AI 대전' : openTo + '단계'}</b>까지</p>` : '';
      const subName = v => ((cfg.subModes || []).find(m => m[0] === v) || [, ''])[1];
      const inRoom = session.mode === 'online' && session.net, roomHost = inRoom && session.net.hostId === Hub.clientId;   // 방 안: 꼭 필요한 것만 (시작 버튼이 화면 밖으로 밀리지 않게)
      ov.innerHTML = `<div class="ov-box ov-board"><div class="ov-title">${g.name}</div>
        ${inRoom ? '' : `<p class="ov-goal">${esc(g.blurb)}</p>`}
        <div class="mode-pick">
          ${inRoom ? '' : `<div class="mode-row"><span class="mode-lbl">${cfg.aiLabel || 'AI 대전'}</span><div class="mode-btns${cfg.stepLevels ? ' steps' : ''}">${lv}</div></div>${lockNote}`}
          ${cfg.stones && session.mode === 'ai' ? `<div class="mode-row"><span class="mode-lbl">내 돌</span><div class="mode-btns">${cfg.stones.map(([v, t]) => `<button class="btn ${session.stone === v ? 'btn-sun' : ''}" type="button" data-stone="${v}" aria-pressed="${session.stone === v}">${esc(t)}</button>`).join('')}</div></div>` : ''}
          ${cfg.noLocal || inRoom ? '' : `<div class="mode-row"><span class="mode-lbl">오프라인</span><div class="mode-btns"><button class="btn ${session.mode === 'local' ? 'btn-sun' : ''}" type="button" data-pick="local">${np > 2 ? np + '명이' : '둘이서'} 한 기기</button></div></div>`}
          ${cfg.online && !inRoom ? `<div class="mode-row"><span class="mode-lbl">온라인</span><div class="mode-btns">${cfg.quick ? `<button class="btn btn-qm" type="button" data-qm="find" ${session.qm ? 'disabled' : ''}>⚡ 빠른 매칭</button>` : ''}<button class="btn ${session.mode === 'online' && !session.qm ? 'btn-sun' : ''}" type="button" data-pick="online">${cfg.onlineBtn || '다른 기기 친구와'}</button></div></div>` : ''}
          ${cfg.subModes && session.mode !== 'ai' && (!inRoom || roomHost) && !(inRoom && session.net.ranked) ? `<div class="mode-row"><span class="mode-lbl">방식</span><div class="mode-btns">${cfg.subModes.map(([v, t]) => `<button class="btn ${session.sub === v ? 'btn-sun' : ''}" type="button" data-sub="${v}">${esc(t)}</button>`).join('')}</div></div>` : ''}
          ${cfg.players && (!cfg.playersOnline || (session.mode === 'online' && !session.qm)) && (!inRoom || roomHost) && !(inRoom && session.net.ranked) ? `<div class="mode-row"><span class="mode-lbl">인원</span><div class="mode-btns">${cfg.players.map(n => `<button class="btn ${np === n ? 'btn-sun' : ''}" type="button" data-players="${n}">${esc(playersLabel(cfg, n))}</button>`).join('')}</div></div>` : ''}
          ${cfg.teams && (!inRoom || session.net.peers.findIndex(p => p.id === Hub.clientId) < 2) ? teamRowsHTML(cfg, session.mode === 'online') : ''}
        </div>
        ${rkReadyHTML(cfg, inRoom)}
        ${session.qm ? qmHTML(cfg) : session.mode === 'online' && !(session.rk && session.rk.finding) ? netPanelHTML(cfg) : session.mode === 'online' ? '' : `<button class="btn btn-primary" type="button" data-ov="start">${cfg.startLabel ? (session.mode === 'local' ? (np > 2 ? np + '명' : '둘이서') : '') : session.mode === 'local' ? (np > 2 ? np + '명' : '둘이서') + (cfg.subModes ? ' · ' + esc(subName(session.sub).split(' ')[0]) : '') : lvName(session.level) + (np > 2 ? ' · ' + np + '명' : '')} 시작 ▶</button>`}
        <p class="ov-note">${cfg.noteText ? cfg.noteText(session.mode) : session.mode === 'local' ? '포인트 없이 기록만 남아요' : session.mode === 'online' ? `온라인 승리 +${cfg.points.win}P / 패배 ${cfg.points.lose}P` : rankPointText(cfg, np)}${rkOn(session.id) && session.mode === 'ai' ? (RK_AI_LV.includes(session.level) && np === 2 ? ' · ⚔ 이기면 계급 점수 +5~8' : ` · ⚔ 계급 점수는 ${cfg.stepLevels ? '10단계' : '어려움 1:1'}만`) : ''}${Hub.user ? '' : ' · 손님 플레이'}</p></div>`;
    } else if (st === 'over' && cfg.soloStart) {   // v258 12월 이벤트 게임 결과 화면 (Gemini 금 테 판 · 리본 · 버튼 셋)
      const r = session.result || {}, s = session.save || {};
      ov.innerHTML = evResultHtml({ ribbon: '게임 끝!', av: true, big: esc(r.title || '수고했어요!'), msg: esc(r.message || ''), hint: '', note: evSaveNote(s, r),
        btns: [['gold', 'data-ov="again"', '다시 하기 ▶'], ['red', 'data-ov="menu"', '처음 화면'], ['green', 'href="#home"', '다른 게임']] });
    } else if (st === 'over') {
      const r = session.result || {}, s = session.save || {};
      let note = '';
      if (session.mode === 'ai' || session.mode === 'online') {
        if (s.status === 'saving') note = '<p class="ov-note">기록 저장 중…</p>';
        else if (s.status === 'saved' && s.queued) note = '<p class="ov-note">지금은 오프라인이에요. 연결되면 자동으로 저장돼요.</p>';
        else if (s.status === 'saved') note = `<p class="ov-note ${s.gained > 0 ? 'ok' : ''}">${pointText(s.gained, s.delta)} · 전적에 저장했어요</p>`;
        else if (s.status === 'error') note = `<p class="ov-note bad">${esc(s.msg)}</p>`;
        else if (s.status === 'test') note = '<p class="ov-note">이 게임은 아직 전적과 포인트가 남지 않아요</p>';
        else if (s.status === 'void') note = '<p class="ov-note">승리·패배·무승부와 포인트 없이 끝났어요. 전적에 남지 않아요.</p>';
        else if (s.status === 'short') note = '<p class="ov-note">3초 넘게 해야 기록이 남아요 · 이번 판은 너무 짧아서 저장하지 않았어요</p>';
        else if (s.status === 'guest') note = `<p class="ov-note">로그인하면 이 기록과 포인트(${r.points_delta > 0 ? '+' : ''}${r.points_delta || 0}P)가 남아요.</p><button class="btn btn-primary" type="button" data-ov="save">로그인하고 기록 저장</button>`;
      } else if (s.status === 'saved') note = `<p class="ov-note">${((r.extra || {}).players || 2) > 2 ? (r.extra || {}).players + '명이' : '둘이서'} 한 판 · 전적에 기록했어요</p>`;
      const ex = r.extra || {}, multi = (ex.players || 2) > 2 && !cfg.teamLabels;
      const title = r.title ? r.title : session.mode === 'local' ? '대국 끝!' : multi ? (ex.rank === 1 ? '1등!' : ex.rank + '등') : r.result === 'win' ? '승리!' : r.result === 'lose' ? '아쉬워요!' : '무승부';
      ov.innerHTML = `<div class="ov-box">
        ${avCanvas(Hub.user ? Hub.user.avatar : {}, 4, 'full', 'ov-avatar')}
        <div class="ov-title">${title}</div>
        <p class="ov-goal">${esc(r.message || '')}</p>
        <p class="ov-hint">${session.mode === 'local' ? (multi ? ex.players + '명이서' : '둘이서') : session.mode === 'online' ? '온라인 · ' + esc(session.net ? session.net.oppNick : '상대') : ((n => (cfg.aiLabel ? (n.startsWith(cfg.aiLabel) ? '' : cfg.aiLabel + ' ') : '컴퓨터 ') + n)((cfg.levelNames && cfg.levelNames[session.level]) || LEVEL_NAME[session.level])) + (multi ? ' · ' + ex.players + '명' : '')} · ${r.moves ? r.moves + (cfg.category === 'sports' ? '랠리' : cfg.category === 'study' ? '단어' : '수') + ' · ' : ''}${dur(r.duration_sec || 0)}</p>
        ${note}${rkOverHTML()}
        ${session.mode === 'online' && session.net && session.net.ranked
          ? `<div class="ov-btns"><button class="btn btn-sun" type="button" data-rk="again">⚔ 다시 계급전</button><button class="btn" type="button" data-rk="quit">나가기</button></div>`
          : session.mode === 'online' && session.net
          ? `<div class="ov-btns">${session.net.hostId === Hub.clientId ? `<button class="btn btn-sun" type="button" data-net="start" ${session.net.peers.length >= 2 ? '' : 'disabled'}>한 판 더 ▶</button>` : ''}${session.net.quick ? '<button class="btn btn-qm" type="button" data-qm="find">⚡ 새 상대 찾기</button>' : ''}<button class="btn" type="button" data-net="leave">${session.net.quick ? '나가기' : '방 나가기'}</button></div>${session.net.quick && session.net.peers.length < 2 ? '<p class="ov-hint">상대가 나갔어요. 새 상대를 찾아 볼까요?</p>' : session.net.hostId === Hub.clientId ? '' : `<p class="ov-hint">${session.net.quick ? '상대가' : '방장이'} 한 판 더를 누르면 바로 시작돼요.</p>`}`
          : `<div class="ov-btns"><button class="btn btn-sun" type="button" data-ov="again">다시 하기</button><button class="btn" type="button" data-ov="menu">${cfg.soloStart ? '처음 화면' : '방식 바꾸기'}</button><a class="btn" href="#home">다른 게임</a></div>`}</div>`;
    } else ov.innerHTML = '';
    AV.paintAll(ov); seeResult(ov, st);
    if (st === 'ready' && session.mode === 'online' && session.net) ov.scrollTop = 0;   // 방 안: 맨 위(방 코드·시작 버튼)가 보이게
    if (keep) { const ni = ov.querySelector('[data-net-form] input'); if (ni) { ni.value = keep.v; if (keep.f) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); } } }
    $$('[data-stone]', ov).forEach(b => b.addEventListener('click', () => { session.stone = b.dataset.stone; try { localStorage.setItem('gogo_stone_' + session.id, session.stone); } catch (e) { /* noop */ } renderOverlay(); }));
    $$('[data-sub]', ov).forEach(b => b.addEventListener('click', () => {
      session.sub = b.dataset.sub; netTrack();
      try { localStorage.setItem('gogo_sub_' + session.id, session.sub); } catch (e) { /* noop */ }
      renderOverlay();
    }));
    $$('[data-team]', ov).forEach(b => b.addEventListener('click', () => {
      const [i, d] = b.dataset.team.split(':').map(Number); teamStep(cfg, i, d); netTrack();
      try { localStorage.setItem('gogo_teams_' + session.id, session.sub); } catch (e) { /* noop */ }
      const k = b.dataset.team, w = b.classList.contains('team-now'); renderOverlay(); const n = $$('[data-team="' + k + '"]', $('#ov')).find(x => x.classList.contains('team-now') === w); if (n) n.focus({ preventScroll: true });
    }));
    $$('[data-players]', ov).forEach(b => b.addEventListener('click', () => {
      session.players = +b.dataset.players; netTrack();
      if (session.qm && cfg.maxHumans) { qmFind(); return; }   // 찾는 중에 방식을 바꾸면 그 방식으로 다시 찾음
      try { localStorage.setItem('gogo_players_' + session.id, String(session.players)); } catch (e) { /* noop */ }
      renderOverlay(); renderBoardCard();
    }));
    $$('[data-net]', ov).forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.net;
      if (a === 'create') netJoin(Array.from({ length: 4 }, () => NET_CODE[Math.random() * NET_CODE.length | 0]).join(''));
      else if (a === 'start') netHostStart();
      else if (a === 'leave') { netLeave(); session.state = 'ready'; renderOverlay(); }
      else if (a === 'back') {   // 온라인 대기 화면 → 처음 고르기 화면 (AI 대전)
        netLeave(); session.mode = 'ai';
        try { localStorage.setItem('gogo_board_pick', JSON.stringify({ mode: session.mode, level: session.level })); } catch (e) { /* noop */ }
        renderOverlay();
      }
    }));
    $$('[data-qm]', ov).forEach(b => b.addEventListener('click', () => {   // 빠른 매칭
      const a = b.dataset.qm;
      if (a === 'find') qmFind();
      else { qmStop(session); if (a === 'ai') session.mode = 'ai'; renderOverlay(); }
    }));
    $$('[data-rk]', ov).forEach(b => b.addEventListener('click', () => {   // v296 계급전
      const a = b.dataset.rk;
      if (a === 'find' || a === 'again') { rkStop(session, false); netLeave(); session.state = 'ready'; rkFind(); }
      else if (a === 'cancel') { rkStop(session, true); renderOverlay(); }
      else if (a === 'quit') { rkStop(session, false); netLeave(); session.state = 'ready'; renderOverlay(); }
    }));
    $$('[data-net-join]', ov).forEach(b => b.addEventListener('click', () => netJoin(b.dataset.netJoin)));
    const nf = $('[data-net-form]', ov);
    if (nf) nf.addEventListener('submit', e => {
      e.preventDefault();
      const code = nf.querySelector('input').value.trim().toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) { toast('방 코드 4자리를 입력해 주세요.'); return; }
      netJoin(code);
    });
    $$('[data-pick]', ov).forEach(b => b.addEventListener('click', () => {
      const [m, l] = b.dataset.pick.split(':');
      qmStop(session);
      if (m !== 'online') { netLeave(); if (session.rk && session.rk.finding) rkStop(session, true); } else netLobby();
      session.mode = m; if (l) session.level = l;
      try { localStorage.setItem('gogo_board_pick', JSON.stringify({ mode: session.mode, level: session.level })); if (l) localStorage.setItem('gogo_lv_' + session.id, l); } catch (e) { /* noop */ }
      renderOverlay();
    }));
    $$('[data-ov]', ov).forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.ov;
      if (a === 'start' || a === 'again') startGame();
      else if (a === 'menu') { const id = session.id; cleanup(); renderPlay(id); }
      else if (a === 'save') openAuth('login', () => { if (session && session.save && session.save.status === 'guest') saveResult(); });
    }));
  }
  // 등수별 포인트 안내 (예: 1등 +4P · 2등 +2P · 3등 0P · 4등 -1P)
  function rankPointText(cfg, n) {
    if (n <= 2 || !cfg.pointsByRank || !cfg.pointsByRank[n]) return `${cfg.vsText || (session && session.stone === 'w' ? '컴퓨터가 먼저 둬요' : '내가 먼저 둬요')} · 승리 +${cfg.points.win}P / 패배 ${cfg.points.lose}P`;
    return '컴퓨터 ' + (n - 1) + '명과 · ' + cfg.pointsByRank[n].map((p, i) => `${i + 1}등 ${p > 0 ? '+' : ''}${p}P`).join(' · ');
  }
  function finishBoard(res) {
    if (!session) return;
    session.state = 'over'; BGM.pause(); session.rkAiRes = null;
    const rb = $('#btnResign'); if (rb) { rb.disabled = true; rb.textContent = SET.get(session.id).resignLabel || '기권'; rb.classList.remove('btn-danger'); }
    const cfg = SET.get(session.id), ai = session.mode === 'ai', online = session.mode === 'online' && session.net;
    let result = null, delta = 0, score = 0;
    if (cfg.scoreRank) {   // 점수 랭킹 게임 (예: 하늘 편대): 게임이 준 점수·포인트 그대로 (둘이서 한 기기는 기록만)
      if (ai || online) { result = res.win ? 'win' : 'lose'; score = Math.max(0, Math.round(res.score || 0)); delta = Math.round(res.points || 0); }
    } else {
    const onlineWin = !online ? null : res.rank && res.players > 2 ? res.rank === 1 : res.win != null ? res.win : res.winner >= 0 ? res.winner === session.net.side : null;
    if (online && onlineWin != null) {
      const win = onlineWin;
      result = win ? 'win' : 'lose';
      delta = res.rank && res.players > 2 && cfg.pointsByRank && cfg.pointsByRank[res.players] ? (cfg.pointsByRank[res.players][res.rank - 1] || 0) : SET.pointsFor(session.id, win).delta;
      score = win ? ((cfg.levelScore || {}).online || (cfg.levelScore || {}).hard || 300) : 0;
    } else
    if (ai && res.rank && res.players > 2 && cfg.pointsByRank) {
      const table = cfg.pointsByRank[res.players] || [];
      delta = table[res.rank - 1] || 0; result = res.rank === 1 ? 'win' : 'lose';
      if (res.rank === 1) score = ((cfg.levelScore || {})[session.level] || 100) + (res.players - 2) * (cfg.playersBonus || 0);
    } else if (ai && res.winner === 0) { result = 'win'; delta = SET.pointsFor(session.id, true).delta; score = (cfg.levelScore || {})[session.level] || 100; }
    else if (ai && res.winner === 1) { result = 'lose'; delta = SET.pointsFor(session.id, false).delta; }
    }
    const early = online && session.net.early;   // v68 시작 5초 안에 누가 나가거나 기권 → 무효 (저장 안 함)
    if (early) { result = null; delta = 0; score = 0; }
    session.result = {
      game_id: session.id, score, duration_sec: res.duration_sec || 0, result, points_delta: delta,
      message: early ? (early.me ? `시작 ${Hub.QUIT_SEC || 5}초 안에 기권해서 무효예요.` : `${early.nick || '상대'} 님이 시작 ${Hub.QUIT_SEC || 5}초 안에 ${early.kind === 'resign' ? '기권해' : '나가'}서 무효예요.`) : res.message,
      moves: res.moves, title: early ? '무효 판' : res.title, void: !!early,
      extra: Object.assign({}, res.extra || {}, { mode: session.mode, level: ai ? session.level : null, winner: res.winner }, online ? { side: session.net.side } : {})
    };
    session.save = { status: early ? 'void' : cfg.testOnly ? 'test' : Hub.user ? 'saving' : (ai || online ? 'guest' : 'none') };
    if (online) netAdvertise();
    renderOverlay();
    if (Hub.user && !early && !cfg.testOnly) { const s0 = session, p = saveResult(); if (ai) p.then(() => rkAi(s0)); }
    if (online && session.net.ranked && session.rk && session.rk.match === session.net.ranked) rkReport(session, early ? null : result || 'draw');   // v296 계급전 결과 알리기 (5초 안 이탈 = 알리지 않음 → 서버에서 무효)
    if (ai && cfg.records && res.record) saveRecord(session.id, session.level, res);
    if (ai && cfg.unlockFree && res.winner === 0) {   // v63 이기면 다음 단계 열림
      const n = stepOf(session.level);
      if (setBeaten(session.id, n)) { const next = (cfg.aiLevels || [])[n]; if (n >= cfg.unlockFree && n <= cfg.stepLevels) toast(!next ? `${n}단계 승리! 모든 단계를 깼어요` : n >= cfg.stepLevels ? `${n}단계 승리! AI 대전이 열렸어요` : `${n}단계 승리! ${n + 1}단계가 열렸어요`); }
    }
  }
  /* v63 단계 열기: 1~unlockFree 단계는 자유, 그 위는 바로 아래 단계를 이겨야 열림 (10단계를 이기면 AI 대전)
   *  이긴 가장 높은 단계 = max(이 기기 기록, 서버 최고 점수 ÷ 100). 랭킹 점수 = 이긴 단계 × 100 이라 서버 기록으로 알 수 있음 */
  const beatKey = id => 'gogo_beat_' + id + '_' + (Hub.user ? Hub.user.id : 'guest'), beatSrv = {};
  function beaten(id) { let v = 0; try { v = +localStorage.getItem(beatKey(id)) || 0; } catch (e) { /* noop */ } return Math.max(v, beatSrv[(Hub.user ? Hub.user.id : 'guest') + id] || 0); }
  function setBeaten(id, n) { if (n <= beaten(id)) return false; try { localStorage.setItem(beatKey(id), String(n)); } catch (e) { /* noop */ } return true; }
  async function loadBeaten(id) {
    if (!Hub.user) return;
    try { const b = await Hub.myBest(id), n = Math.floor((b || 0) / 100), k = Hub.user.id + id; if (n > (beatSrv[k] || 0)) { beatSrv[k] = n; if (session && session.id === id && session.state === 'ready') renderOverlay(); } } catch (e) { /* noop */ }
  }
  const stepOf = l => (window.GoBoard && window.GoBoard.step ? window.GoBoard.step(l) : 2);
  function levelOpen(cfg, id, l) { if (!cfg.unlockFree) return true; const n = stepOf(l); return n <= cfg.unlockFree || n <= beaten(id) + 1; }
  function fixLockedLevel(cfg) { if (!session || !cfg.unlockFree || levelOpen(cfg, session.id, session.level)) return; const AL = cfg.aiLevels || []; session.level = AL.filter(l => levelOpen(cfg, session.id, l)).pop() || AL[0]; }
  // v62 기보 저장 (머신러닝 준비): 로그인 + 서버 모드 + 컴퓨터와 둔 판만. 표가 없으면(SQL 전) 조용히 넘어감
  let recordOff = false;
  async function saveRecord(gid, level, res) {
    if (recordOff || Hub.mode !== 'online' || !Hub.user || !Hub._sb) return;
    const r = res.record || {}, mv = Array.isArray(r.moves) ? r.moves.slice(0, 1000) : [];
    if (mv.length < 2) return;
    const step = (window.GoBoard && window.GoBoard.step) ? window.GoBoard.step(level) : 2;
    const row = { game_id: gid, level: step, human_side: r.side ? 1 : 0, result: res.winner === 0 ? 'win' : res.winner === 1 ? 'lose' : 'draw',
      n_moves: Math.min(1000, mv.length), moves: mv, extra: r.extra || null, duration_sec: Math.max(0, Math.min(86400, Math.round(res.duration_sec || 0))), ver: 'v63' };
    try {
      const { error } = await Hub._sb.from('game_records').insert(row);
      if (error) { if (/relation|does not exist|schema cache|permission/i.test(error.message)) recordOff = true; console.warn('[gogo] 기보 저장 안 됨', error.message); }
    } catch (e) { /* noop */ }
  }

  function startGame() {
    if (!session) return;
    if (TD.on === session.id && TD.left(session.id) <= 0) { toast('오늘 도전 3번을 다 했어요. 내일 또 도전해요!'); renderOverlay(); return; }   // v429
    session.result = null; session.save = null;
    if (session.board) {
      if (session.mode === 'ai') fixLockedLevel(SET.get(session.id));   // v63 잠긴 단계로는 시작하지 않음
      session.inst.start({ mode: session.mode, level: session.level, players: session.players || 2, sub: session.sub || null, stone: session.stone || null }); BGM.restart();
      // 휴대폰: 시작하면 게임 화면이 화면 가운데로 오게 (가로로 돌렸을 때 위가 잘리지 않게)
      const cv = $('#gameCanvas'); if (cv && window.matchMedia && matchMedia('(pointer: coarse)').matches) setTimeout(() => { try { cv.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* noop */ } }, 80);
      return;
    }
    $('#curScore').textContent = '0';
    session.inst.start();
    BGM.restart();
  }
  // 게임 화면 오른쪽: 내 아바타 + 승리 조건 + 포인트 규칙
  function renderPlayerCard() {
    const el = $('#playerCard'); if (!el || !session) return;
    const cfg = SET.get(session.id), u = Hub.user, pts = cfg.points;
    el.innerHTML = `
      <div class="pc-top">${avCanvas(u ? u.avatar : {}, 4, 'full', 'pc-av')}
        <div class="pc-info"><b>${u ? esc(u.nickname) : '손님'}</b>${u ? `<span class="lv">Lv.${Hub.levelInfo(u.earned).level}</span><span class="num pc-pt">${fmt(u.points)}P</span>` : '<span class="small">로그인하면 포인트를 모아요</span>'}</div></div>
      <dl class="rules">
        <dt>승리 조건</dt><dd>${esc(cfg.goalText ? cfg.goalText() : '-')}</dd>
        <dt>포인트</dt><dd>승리 <b class="plus">+${pts.win}P</b> · 패배 <b class="minus">${pts.lose}P</b></dd>
      </dl>`;
    AV.paintAll(el);
  }

  function renderOverlay() {
    if (session && session.board) return renderBoardOverlay();
    const ov = $('#ov'); if (!ov || !session) return;
    const g = gameById(session.id), st = session.state;
    ov.hidden = st === 'playing';
    if (st === 'ready') {
      const cfg = SET.get(session.id);
      ov.innerHTML = `<div class="ov-box"><div class="ov-title">${g.name}</div>
        <p class="ov-goal">승리 조건 · <b>${esc(cfg.goalText())}</b><br>승리 +${cfg.points.win}P / 패배 ${cfg.points.lose}P</p>
        <button class="btn btn-sun" type="button" data-ov="start">시작하기 ▶</button>
        <p class="ov-hint">Enter · Space 또는 방향키로도 시작해요</p>
        ${Hub.user ? `<p class="ov-note">${esc(Hub.user.nickname)}님의 기록으로 저장돼요</p>` : '<p class="ov-note">지금은 손님 플레이예요. 끝난 뒤 로그인하면 그 판 기록도 저장할 수 있어요.</p>'}</div>`;
    } else if (st === 'paused') {
      ov.innerHTML = '<div class="ov-box"><div class="ov-title">일시정지</div><button class="btn btn-sun" type="button" data-ov="resume">계속하기</button><p class="ov-hint">P 또는 Esc</p></div>';
    } else if (st === 'over') {
      const r = session.result, s = session.save || {};
      let note = '';
      if (s.status === 'saving') note = '<p class="ov-note">기록 저장 중…</p>';
      else if (s.status === 'saved' && s.queued) note = '<p class="ov-note">지금은 오프라인이에요. 인터넷이 연결되면 이 기록이 자동으로 저장돼요.</p>';
      else if (s.status === 'saved') note = `${s.newBest ? '<span class="ov-best">NEW BEST!</span>' : ''}<p class="ov-note ${s.gained > 0 ? 'ok' : ''}">${pointText(s.gained, s.delta)} · 전적에 저장했어요</p>`;
      else if (s.status === 'error') note = `<p class="ov-note bad">${esc(s.msg)}</p>`;
      else if (s.status === 'short') note = '<p class="ov-note">3초 넘게 해야 기록이 남아요 · 이번 판은 너무 짧아서 저장하지 않았어요</p>';
      else if (s.status === 'guest') note = `<p class="ov-note">로그인하면 이 기록과 포인트(${r && r.result === 'win' ? '+' : ''}${r ? r.points_delta : 0}P)가 남아요.</p><button class="btn btn-primary" type="button" data-ov="save">로그인하고 기록 저장</button>`;
      const win = r && r.result === 'win', cfg = SET.get(session.id);
      ov.innerHTML = `<div class="ov-box">
        ${avCanvas(Hub.user ? Hub.user.avatar : {}, 4, 'full', 'ov-avatar')}
        <div class="ov-title">${win ? '승리!' : '아쉬워요!'}</div>
        <p class="ov-goal">${win ? '목표 달성' : '목표'} · ${esc(cfg.goalText())}</p>
        <div class="ov-score">${fmt(r ? r.score : 0)}</div>
        <p class="ov-hint">플레이 시간 ${dur(r ? r.duration_sec : 0)}</p>
        ${note}
        <div class="ov-btns"><button class="btn btn-sun" type="button" data-ov="again">다시 하기</button><a class="btn" href="#home">다른 게임</a></div></div>`;
    }
    AV.paintAll(ov);
    $$('[data-ov]', ov).forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.ov;
      if (a === 'start' || a === 'again') startGame();
      else if (a === 'resume') session.inst.togglePause();
      else if (a === 'save') openAuth('login', () => { if (session && session.save && session.save.status === 'guest') saveResult(); });
    }));
  }

  function finish(res) {
    if (!session) return;
    // 승패 판정과 포인트는 게임 폴더의 settings.js 규칙을 따름
    const cfg = SET.get(session.id), win = !!cfg.judge(res), pts = SET.pointsFor(session.id, win);
    session.result = { game_id: session.id, ...res, result: win ? 'win' : 'lose', points_delta: pts.delta };
    session.save = { status: Hub.user ? 'saving' : 'guest' };
    renderOverlay();
    if (Hub.user) saveResult();
  }
  async function saveResult() {
    const s = session; if (!s || !s.result) return;
    const daily = !!(s.result.extra && s.result.extra.daily);
    if (daily && (+s.result.duration_sec || 0) < 3) s.result.score = 0;   // v429 오늘의 도전은 짧은 판도 한 번으로 셈 (순위는 extra.dv 로)
    if ((+s.result.score || 0) > 0 && (+s.result.duration_sec || 0) < 3) { s.save = { status: 'short' }; if (session === s) renderOverlay(); return; }   // v395 서버 규칙(점수가 있으면 3초 이상)에 걸리는 짧은 판은 보내지 않고 안내만 (닷지·스네이크 '플레이 시간이 너무 짧습니다' 빨간 오류)
    s.save = { status: 'saving' }; renderOverlay();
    try { const { message, moves, title, void: _void, ...rec } = s.result; const r = await Hub.submitScore(rec); s.save = { status: 'saved', ...r }; if (daily) await TD.saved(s.id); }
    catch (e) { s.save = { status: 'error', msg: e.message }; }
    if (session === s) { renderOverlay(); refreshBest(); refreshGameRank(); if (s.board) renderBoardCard(); }
  }
  async function refreshBest() {
    const el = $('#myBest'); if (!el || !session) return;
    if (!Hub.user) { el.textContent = '로그인 필요'; el.style.fontSize = '9px'; return; }
    el.style.fontSize = '';
    try { el.textContent = sfmt(session.id, await Hub.myBest(session.id)); } catch (e) { el.textContent = '-'; }
  }
  async function refreshGameRank() {
    const el = $('#gameRank'); if (!el || !session) return;
    try { fillRank(el, await Hub.leaderboard(session.id, 10), 'best_score', session.id); }
    catch (e) { el.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.</li>'; }
  }

  // 키보드
  const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyX: 'rotate', KeyZ: 'rotateL', Space: 'drop' };
  document.addEventListener('keydown', e => {
    if (!session || session.board || !$('#authModal').hidden) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    const st = session.state;
    if (tag === 'button' && (e.code === 'Enter' || e.code === 'Space') && st !== 'playing') return;
    if (e.code === 'KeyP' || (e.code === 'Escape' && (st === 'playing' || st === 'paused'))) { e.preventDefault(); session.inst.togglePause(); return; }
    const act = KEYMAP[e.code] || KEYMAP[e.key];   // e.key: 숫자판 화살표 등 code 가 다른 자판
    if (st === 'ready' || st === 'over') {
      if (e.code === 'Enter' || e.code === 'Space' || (st === 'ready' && act)) { e.preventDefault(); startGame(); if (act && session && session.id === 'snake') session.inst.action(act); }
      return;
    }
    if (st === 'playing' && act) { e.preventDefault(); session.inst.action(act); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && session && !session.board && session.state === 'playing') session.inst.togglePause(); });
  // v34 (플레이어 입장 점검): 게임판이 화면에 보이는 동안 방향키·스페이스·PageUp/Down 이 페이지를 스크롤하지 않게
  //   (배구·격투·스네이크·지뢰찾기에서 ↓ 나 스페이스를 누르면 페이지가 1,000px 넘게 내려가 게임판이 사라지던 문제)
  //   입력칸·버튼·링크에 포커스가 있을 때와, 게임판이 화면 밖으로 내려가 있을 때(랭킹·채팅을 보는 중)는 원래대로 스크롤
  const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown']);
  document.addEventListener('keydown', e => {
    if (!SCROLL_KEYS.has(e.code) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target || {}, tag = (t.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select', 'button', 'a', 'summary'].includes(tag) || t.isContentEditable) return;
    if (!$('#authModal').hidden || document.querySelector('.modal:not([hidden])')) return;
    const gid = decodeURIComponent(location.hash.slice(1)); if (!SET.get(gid)) return;   // 게임 화면에서만 (홈의 작은 그림 캔버스 제외)
    const view = $('#view'); if (!view) return;
    const cv = [...view.querySelectorAll('canvas')].find(c => { const r = c.getBoundingClientRect(); if (r.width < 150 || r.height < 120) return false; const vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return vis > r.height * 0.4; });
    if (cv) e.preventDefault();
  });

  /* ---------- 랭킹 ---------- */
  async function renderRank() {
    current = 'rank'; setNav('rank');
    view().innerHTML = `
      <div class="page-head"><h1>랭킹</h1><p>게임별 최고 점수 순위예요.</p></div>
      <div class="rank-grid">
        ${GAMES.filter(g => !g.testOnly).map(g => `<div class="panel"><h3>${g.name} <small>${g.scoreText ? '최고 기록' : '최고 점수'} TOP 20</small></h3><ol class="rank" data-rank="${g.id}"><li class="empty">불러오는 중…</li></ol></div>`).join('')}
      </div>`;
    GAMES.filter(g => !g.testOnly).forEach(g => Hub.leaderboard(g.id, 20).then(rows => fillRank($(`[data-rank="${g.id}"]`), rows, 'best_score', g.id)).catch(() => {}));
  }

  /* ---------- 내 전적 ---------- */
  async function renderMy() {
    current = 'my'; setNav('my');
    const u = Hub.user;
    if (!u) {
      view().innerHTML = `<div class="panel gate"><h2>로그인하면 내 전적이 보여요</h2><p>게임별 최고 점수, 플레이 횟수, 플레이 시간이 자동으로 쌓입니다.</p>
        <div class="row" style="justify-content:center"><button class="btn" type="button" data-auth="login">로그인</button><button class="btn btn-primary" type="button" data-auth="signup">회원가입</button></div></div>`;
      return;
    }
    view().innerHTML = '<div class="panel"><p class="empty">전적을 불러오는 중…</p></div>';
    let st;
    try { st = await Hub.myStats(); } catch (e) { view().innerHTML = '<div class="panel"><p class="err">전적을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</p></div>'; return; }
    if (current !== 'my' || !Hub.user) return;
    const L = Hub.levelInfo(u.earned);
    const favorite = GAMES.slice().sort((a, b) => st.per[b.id].plays - st.per[a.id].plays)[0];
    view().innerHTML = `
      <div class="stack">
        <div class="panel profile">
          ${avCanvas(u.avatar, 6, 'full', 'profile-av', true)}
          <div><h1>${esc(u.nickname)} <span class="lv">Lv.${L.level}</span></h1><div class="sub">@${esc(u.username)}</div>
            <a class="btn btn-sun btn-sm" href="#shop" style="margin-top:10px">아바타 꾸미기</a> <a class="btn btn-sm btn-room" href="#room" style="margin-top:10px"><span>내 방</span><i class="room-spark" aria-hidden="true">✦</i></a></div>
          ${levelBlock(u)}
        </div>
        <div class="tiles">
          <div class="tile"><span class="lbl">TOTAL PLAYS</span><b class="num">${fmt(st.total.plays)}판</b></div>
          <div class="tile"><span class="lbl">PLAY TIME</span><b class="num" style="font-size:14px">${dur(st.total.totalSec)}</b></div>
          <div class="tile"><span class="lbl">WIN / LOSE</span><b class="num"><span class="plus">${fmt(st.total.wins)}승</span> <span class="minus">${fmt(st.total.losses)}패</span></b></div>
          <div class="tile"><span class="lbl">POINTS</span><b class="num">${fmt(u.points)}P</b><span class="small" style="margin:0">누적 ${fmt(u.earned)}P</span></div>
          <div class="tile"><span class="lbl">FAVORITE</span><b style="font-family:var(--f-display);font-size:20px">${st.total.plays ? favorite.name : '-'}</b></div>
        </div>
        <div class="panel"><h3>게임별 전적</h3><div class="tbl-wrap"><table>
          <thead><tr><th>게임</th><th class="n">최고 점수</th><th class="n">승</th><th class="n">패</th><th class="n">플레이</th><th class="n">플레이 시간</th><th>마지막 플레이</th><th></th><th>전적 초기화</th></tr></thead>
          <tbody>${GAMES.map(g => { const p = st.per[g.id]; return `<tr><td><b>${g.name}</b></td><td class="n">${p.plays ? sfmt(g.id, p.best) : '-'}</td><td class="n plus">${fmt(p.wins)}</td><td class="n minus">${fmt(p.losses)}</td><td class="n">${fmt(p.plays)}</td><td class="n">${p.plays ? dur(p.totalSec) : '-'}</td><td>${ago(p.last)}</td><td><a class="btn btn-sm" href="#${g.id}">플레이</a></td><td>${p.plays ? resetHTML(g.id) : '<span class="small">-</span>'}</td></tr>`; }).join('')}</tbody>
        </table></div></div>
        <div class="panel"><h3>최근 기록 <small>최근 10판</small></h3>
          ${st.recent.length ? `<div class="tbl-wrap"><table><thead><tr><th>게임</th><th>결과</th><th class="n">점수</th><th class="n">시간</th><th>언제</th></tr></thead><tbody>
          ${st.recent.map(r => `<tr><td>${esc(nameOf(r.game_id))}</td><td>${r.result === 'win' ? '<span class="res win">승리</span>' : r.result === 'lose' ? '<span class="res lose">패배</span>' : '-'}</td><td class="n">${sfmt(r.game_id, r.score)}</td><td class="n">${dur(r.duration_sec)}</td><td>${ago(r.played_at)}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="empty">아직 플레이 기록이 없어요. <a href="#battle">블록 대전</a>으로 첫 기록을 남겨 보세요.</p>'}
        </div>
      </div>`;
    AV.paintAll(view());
  }

  /* ---------- 라우팅 ---------- */
  // v428 휴대폰 가로(높이 500px 이하)에서 게임 화면에 들어가면 게임판이 화면 맨 위에 오게 내려 줌 → '시작' 버튼이 첫 화면에 보이게
  //   윗메뉴는 가로에서는 따라 내려오지 않음(css .top · 위로 올리면 보임)
  const LAND = window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 500px)') : null;
  // v529 휴대폰 세로: 시작 버튼이 화면 아래로 넘어가면 보일 만큼만 내려 줌 (6.25. 하늘·닷지·장기 알까기)
  function portFit(h) {
    if (!(window.matchMedia && matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 560px)').matches) || !(h === 'battle' || SET.get(h))) return;
    setTimeout(() => {
      if ((location.hash || '').replace(/^#/, '') !== h || scrollY > 4) return;
      const st = view().querySelector('[data-ov="start"]'); if (!st || !st.offsetParent) return;
      const r = st.getBoundingClientRect(); if (r.bottom > innerHeight - 24) window.scrollTo(0, scrollY + r.bottom - innerHeight + 36);
    }, 350);
  }
  function landFit(h) {
    portFit(h);
    if (!LAND || !LAND.matches || !(h === 'battle' || h === 'gugu' || SET.get(h))) return;
    setTimeout(() => {
      if ((location.hash || '').replace(/^#/, '') !== h) return;
      if (h === 'gugu') { const gg = view().querySelector('.gg'); if (gg) window.scrollTo(0, Math.max(0, gg.getBoundingClientRect().top + scrollY - 4)); return; }   // v529 문제와 숫자판이 나란히 (testgames.js CSS)
      const v = view(), modes = v.querySelector('.play-mode'), cab = modes || v.querySelector('.cabinet') || v.querySelector('canvas');   // 대결 방식 고르기 화면은 큰 카드부터
      const st = modes ? null : v.querySelector('[data-ov="start"], #rgStart') || [...v.querySelectorAll('button')].find(b => /시작|도전/.test(b.textContent) && b.offsetParent);
      const tgt = cab || st; if (!tgt) return;
      window.scrollTo(0, Math.max(0, tgt.getBoundingClientRect().top + scrollY - 4));
      if (st) {
        const ov = st.closest('.overlay');   // 글이 많은 시작 창(닷지 이벤트 등)은 창 안에서 버튼까지 내려 줌
        if (ov && ov.scrollHeight > ov.clientHeight + 4) { const o = ov.getBoundingClientRect(), r0 = st.getBoundingClientRect(); if (r0.bottom > o.bottom - 6) ov.scrollTop += r0.bottom - o.bottom + 10; }
        const r = st.getBoundingClientRect(); if (r.bottom > innerHeight - 6) window.scrollBy(0, r.bottom - innerHeight + 10);
      }
    }, 350);
  }
  /* v428 한 판을 하는 도중에 뒤로 가기·메뉴를 잘못 누르면 판이 그대로 끝나던 것 → 한 번 물어봄 (RPG 는 저절로 저장되니 안 물음)
   *  보통 게임은 session.state, 따로 만든 화면은 window.GoLeaveAsk = () => 판이 진행 중인가 */
  let leaveOk = false, hereHash = '';
  const midGame = () => {
    if (current === 'play' && session) return session.state === 'playing' || session.state === 'paused';
    try { return !!(window.GoLeaveAsk && window.GoLeaveAsk()); } catch (e) { return false; }
  };
  function onHash() {
    if (!leaveOk && hereHash && location.hash !== hereHash && midGame()) {
      const to = location.hash || '#home';
      history.pushState(null, '', hereHash);   // 주소만 되돌림 (화면은 그대로)
      leaveAsk(to); return;
    }
    leaveOk = false; route();
  }
  function leaveAsk(to) {
    if (document.getElementById('leaveModal')) return;
    if (current === 'play' && session && !session.board && session.state === 'playing') session.inst.togglePause();
    if (document.pointerLockElement) document.exitPointerLock();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'leaveModal';
    m.innerHTML = `<div class="modal-card s2n" style="max-width:440px" role="alertdialog" aria-modal="true" aria-labelledby="lvTitle">
      <h2 id="lvTitle" class="modal-title">게임을 그만할까요?</h2>
      <p>아직 판이 끝나지 않았어요. 지금 나가면 이번 판은 사라져요.</p>
      <div class="s2n-btn"><button class="btn btn-primary" type="button" data-lv="stay">계속하기</button><button class="btn btn-sun" type="button" data-lv="go">나가기</button></div>
    </div>`;
    document.body.appendChild(m);
    const key = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };   // 창이 떠 있는 동안 게임에 글쇠가 안 가게
    const close = () => { m.remove(); window.removeEventListener('keydown', key, true); };
    window.addEventListener('keydown', key, true);
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-lv]'); if (!b && e.target !== m) return;
      close(); if (b && b.dataset.lv === 'go') { leaveOk = true; if (location.hash === to) onHash(); else location.hash = to; }
    });
    m.querySelector('[data-lv="stay"]').focus();
  }
  function route() {
    cleanup(); window.GoLeaveAsk = null; hereHash = location.hash || '#home'; TD.route(hereHash.slice(1));
    { const m = document.getElementById('leaveModal'); if (m) m.remove(); }
    const h = (location.hash || '').replace(/^#/, '') || 'home';
    if (h === 'battle') {
      current = 'battle'; setNav('home');
      cleanups.push(window.GoBattle.render(view(), { toast, esc, fmt, dur, openAuth, resetHTML, pointText }));
      cleanups.push(playLock('battle'));   // v174
    }
    else if ((h === 'shop' || h.startsWith('shop/')) && shopLocked()) {   // v113 상점 잠시 쉬기
      current = 'shopoff'; setNav('shop');
      view().innerHTML = `<div class="page-head"><a class="back" href="#home">← 게임 목록</a><h1>🔒 상점 업데이트 중</h1><p>새 아바타와 새 옷을 만들고 있어요. 다 만들면 다시 열게요! 전에 산 아바타 물건은 산 값 그대로 포인트로 돌려드렸어요.</p></div>`;
    }
    else if (h === 'shop' || h === 'shop/furn' || h === 'shop/music' || h === 'shop/nick') {
      current = 'shop'; setNav('shop');
      cleanups.push(window.GoShop.render(view(), { toast, esc, fmt, openAuth, avCanvas }, h === 'shop/furn' ? 'furn' : h === 'shop/music' ? 'music' : h === 'shop/nick' ? 'nick' : null));
    }
    else if (h === 'room' || h.startsWith('room/')) {   // v88 내 방 · 친구 방 (#room/아이디)
      current = 'room'; setNav('my');
      cleanups.push(window.GoRoom.render(view(), { toast, esc, fmt, ago, openAuth, avCanvas }, h.startsWith('room/') ? decodeURIComponent(h.slice(5)) : null));
    }
    else if (h === 'closet') {
      current = 'closet'; setNav('shop');
      cleanups.push(window.GoCloset.render(view(), { toast, esc, fmt, openAuth }));
    }
    else if (h === 'blocks') { location.replace('#battle'); return; }   // 블록 쌓기는 블록 대전으로 합침
    else if (h === '2048' || h === 'p1024') { location.replace('#p512'); return; }   // 2048 → 퍼즐512
    else if (SET.get(h) && SET.get(h).page && window[SET.get(h).page]) {
      current = h; setNav('home');
      try {
        cleanups.push(window[SET.get(h).page].render(view(), { toast, esc, fmt, dur, openAuth, resetHTML, pointText, rankItems, ago, avCanvas }));
      } catch (e) { console.error(e); if (window.GoLoadHelp) window.GoLoadHelp(); }   // v506 파일이 빠져 게임을 못 열면 START 만 보이고 멈추던 것 → 안내와 다시 불러오기 단추
      cleanups.push(playLock(h));   // v174 같은 아이디로 같은 게임 두 곳 금지
    }
    else if (gameById(h)) { renderPlay(h); cleanups.push(playLock(h)); }
    else if (h === 'rank') renderRank();
    else if (h === 'admin') {
      current = 'admin'; setNav('admin');
      cleanups.push(window.GoAdmin.render(view(), { toast, esc, fmt, dur, ago, nameOf, avCanvas, games: SET.listAll().map(g => ({ id: g.id, name: g.name })) }));
    }
    else if ((h === 'maker' || h === 'avstudio') && window.GoAvStudio) {   // v304 메이커(메이커·관리자만) · 아바타 작업실
      current = h; setNav('');   // v459 위쪽 메뉴에서 메이커 뺌 (주소 #maker · #avstudio 는 그대로)
      cleanups.push(h === 'maker' ? window.GoAvStudio.renderMaker(view()) : window.GoAvStudio.render(view(), { toast, esc, fmt }));
    }
    else if ((h === 'mapedit' || h === 'mapadmin') && window.GoMapEdit) {   // v125 지도 그리기 · 맵 관리 → v304 둘 다 관리자만 (메이커 메뉴에서 지도 그리기 뺌)
      current = h; setNav('admin');
      const ui = { toast, esc, fmt, openAuth };
      if (h === 'mapedit' && !Hub.isAdmin()) view().innerHTML = '<div class="panel gate"><h2>관리자만 들어올 수 있어요</h2><p>지도 그리기는 이제 관리자의 맵 관리에서만 써요.</p><div class="row" style="justify-content:center"><a class="btn" href="#home">홈으로</a></div></div>';
      else cleanups.push(h === 'mapadmin' ? window.GoMapEdit.renderAdmin(view(), ui) : window.GoMapEdit.render(view(), ui));
    }
    else if ((h === 'test' || h.startsWith('test-')) && window.GoTestGames) {   // v70 관리자 테스트 게임
      current = h; setNav('test');
      cleanups.push(window.GoTestGames.render(view(), { toast, esc, fmt }, h.startsWith('test-') ? h.slice(5) : null));
    }
    else if (h === 'my') renderMy();
    else renderHome();
    window.scrollTo(0, 0);
    landFit(h);
    if (window.GoUpdates) window.GoUpdates.show(h === 'home' ? null : h.split('/')[0]);   // v147 게임별 업데이트 띠 (js/updates.js)
  }

  /* ---------- 전적 초기화 (게임별, 화면 안에서 한 번 더 확인) ---------- */
  function resetHTML(gameId, label) {
    return `<span class="reset-box" data-reset="${gameId}"><button class="btn btn-sm btn-ghost" type="button" data-reset-ask>${label || '초기화'}</button></span>`;
  }
  document.addEventListener('click', async e => {
    const box = e.target.closest('[data-reset]'); if (!box) return;
    const id = box.dataset.reset, g = { name: nameOf(id) };
    if (e.target.closest('[data-reset-ask]')) {
      box.dataset.label = e.target.closest('[data-reset-ask]').textContent;
      box.innerHTML = `<span class="reset-q">${g.name} 기록을 모두 지울까요? 되돌릴 수 없어요.</span><button class="btn btn-sm btn-danger" type="button" data-reset-yes>지우기</button><button class="btn btn-sm btn-ghost" type="button" data-reset-no>취소</button>`;
      const no = box.querySelector('[data-reset-no]'); if (no) no.focus();
    } else if (e.target.closest('[data-reset-no]')) {
      box.innerHTML = `<button class="btn btn-sm btn-ghost" type="button" data-reset-ask>${esc(box.dataset.label || '초기화')}</button>`;
    } else if (e.target.closest('[data-reset-yes]')) {
      box.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        const n = await Hub.resetStats(id);
        toast(`${g.name} 전적 ${n}판을 지웠어요. 포인트·레벨·아이템은 그대로예요.`);
        if (current === 'my') renderMy();
        else if (current === 'play') { refreshBest(); refreshGameRank(); box.innerHTML = `<button class="btn btn-sm btn-ghost" type="button" data-reset-ask>${esc(box.dataset.label || '초기화')}</button>`; }
        else box.innerHTML = `<button class="btn btn-sm btn-ghost" type="button" data-reset-ask>${esc(box.dataset.label || '초기화')}</button>`;
      } catch (err) {
        toast(err.message);
        box.innerHTML = `<button class="btn btn-sm btn-ghost" type="button" data-reset-ask>${esc(box.dataset.label || '초기화')}</button>`;
      }
    }
  });

  async function boot() {
    if (Hub.mode === 'demo') $('#demoStrip').hidden = false;
    bindAuth();
    Hub.onChange(() => {
      renderUserChip();
      if (current === 'home') { renderAccountBox(); renderGrid(); loadHomeRank(); loadEventRank(); }
      else if (current === 'my') renderMy();
      else if (current === 'play') { refreshBest(); refreshGameRank(); if (session && session.board) renderBoardCard(); else renderPlayerCard(); if (session && session.state === 'ready') renderOverlay(); }
      else if (current === 'shop' && window.GoShop.refresh) window.GoShop.refresh();
      else if (current === 'closet' && window.GoCloset.refresh) window.GoCloset.refresh();
      else if (current === 'room' && window.GoRoom.refresh) window.GoRoom.refresh();
      else if (current === 'admin' || current === 'maker' || current === 'avstudio' || current === 'mapadmin' || current === 'mapedit' || String(current).startsWith('test')) route();
    });
    // v397 서버가 답하지 않으면 화면이 계속 비어 있던 것 → 7초까지만 기다리고 먼저 보여 줌 (늦게 로그인되면 위 onChange 가 고쳐 그림)
    let slow = 0; const late = new Promise(r => { slow = setTimeout(() => { toast('서버 답이 늦어요. 로그인은 연결되면 저절로 돼요.'); r(); }, 7000); });
    await Promise.race([Hub.init().catch(e => console.error(e)), late]); clearTimeout(slow);
    renderUserChip();
    window.addEventListener('hashchange', onHash);
    route();
  }
  boot();
})();
