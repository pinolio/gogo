/*
 * gogo?gogo! — 블록 대전 (최대 6명 실시간)
 *  공격 규칙(스피드전): 한 번에 3줄 지우면 상대 모두에게 1줄, 4줄 지우면 3줄 (빈칸 위치는 무작위)
 *  v96 아이템전(v97: 줄 공격도 보냄): 3줄 = 약한 아이템 · 4줄 = 좋은 아이템 · ★칸 줄을 지워도 아이템, 숫자 키로 그 번호 사람에게 사용 (settings.js item)
 *  흐름: 로비(방 목록·코드 입장) → 대기실(방장이 컴퓨터 추가·시작) → 경기 → 결과
 */
(function () {
  'use strict';
  const Hub = window.GameHub, P = window.GoPixel, B = window.GoBlocks;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const AV = window.GoAvatar, BGM = window.GoBGM;
  const CFG = window.GoSettings.get('battle');          // 이 폴더의 settings.js
  const ATTACK = CFG.attack || { 3: 1, 4: 3 };          // 지운 줄 수 → 상대에게 보내는 줄 수
  const MAX = CFG.maxPlayers || 6;                      // 한 방 최대 인원 (컴퓨터 포함)
  const C = 24, HOLDW = 72, METER = 14, SIDE = 132, BX = HOLDW + METER, W = BX + B.COLS * C + SIDE, H = B.ROWS * C, MINI = 9;
  const EVERY = () => ((window.GoSettings.get('battle') || {}).speedEverySec || 20) * 1000;
  const levelFn = e => Math.min(15, Math.max(1 + Math.floor(e.lines / 10), 1 + Math.floor(e.elapsed / EVERY()))); // v62: 20초마다 빨라짐 (예전 30초)
  // v56 랭킹 대전: 혼자 점수 쌓기. 처음부터 빠르고(온라인 대전보다) 더 자주 빨라짐 — 숫자는 settings.js 의 rank
  const RK = () => Object.assign({ speed: 1.5, startLevel: 5, levelEverySec: 20, linesPerLevel: 8, maxLevel: 15, pointsPer: 50, maxPoints: 5, lineScore: { 1: 1, 2: 2, 3: 6, 4: 10 }, tetrisChain: [10, 20, 30, 40], stepBonus: 0.2 }, (window.GoSettings.get('battle') || {}).rank || {});
  const RANK_ID = () => (window.GoSettings.get('battle') || {}).rankId || 'battle-rank';
  // v58 랭킹 대전 점수: 1줄 1 · 2줄 2 · 3줄 6 · 4줄 10, 4줄을 연달아 지우면 20 → 30 → 40
  function rankPoints(n, st) {
    const r = RK();
    if (n >= 4) { st.chain = (st.chain || 0) + 1; return r.tetrisChain[Math.min(r.tetrisChain.length, st.chain) - 1]; }
    st.chain = 0; return r.lineScore[n] || 0;
  }
  // v62 랭킹 대전 단계: 시작 속도 = 1단계, 빨라질 때마다 +1단계. 점수 배율 = 1 + 0.2 × (단계 − 1) → 1단계 ×1 · 2단계 ×1.2 · 3단계 ×1.4 …
  const rankStep = e => Math.max(1, e.level - RK().startLevel + 1), rankMult = e => Math.round((1 + RK().stepBonus * (rankStep(e) - 1)) * 10) / 10;
  const rankLevelFn = e => { const r = RK(); return Math.min(r.maxLevel, Math.max(r.startLevel + Math.floor(e.lines / r.linesPerLevel), r.startLevel + Math.floor(e.elapsed / (r.levelEverySec * 1000)))); };
  // v56 좌우·아래 키를 누르고 있으면: 0.13초 뒤부터 0.035초마다 한 칸 (예전: 키보드 자동 반복 약 0.5초 뒤 · 초당 30번 → 처음이 느렸음)
  const DAS = 130, ARR = 35, SOFT = 35;
  const battleScore = (n, place, sent) => (n - place) * 100 + sent * 10;
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join('');
  const BOT_NAMES = ['블록봇', '테트봇', '쌓기봇', '고고봇', '줄삭봇'];
  // 혼자 조작 (랭킹 대전·온라인): 방향키·WASD, Ctrl = 블록 저장/바꾸기
  const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'rotate', KeyS: 'down', KeyX: 'rotate', KeyZ: 'rotateL', Space: 'drop', ControlLeft: 'hold', ControlRight: 'hold', KeyC: 'hold' };
  // 오프라인 대결 (한 키보드에 2명)
  // (Ctrl+W 를 같이 누르면 브라우저 탭이 닫혀서, 오프라인에서는 저장 키를 Shift 로 둠)
  const KEY_1P = { KeyA: 'left', KeyD: 'right', KeyW: 'rotate', KeyS: 'down', KeyQ: 'rotateL', Space: 'drop', ShiftLeft: 'hold', KeyE: 'hold' };
  const KEY_2P = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', Slash: 'rotateL', Enter: 'drop', NumpadEnter: 'drop', Numpad0: 'drop', ShiftRight: 'hold', Period: 'hold' };
  const P2 = 'local-2p';
  const PLAY = {
    rank: { name: '랭킹 대전', desc: '혼자 하며 점수를 쌓아 랭킹에 올라요. 처음부터 빠르고 20초마다 더 빨라져요! 빨라질수록(단계) 점수 ×1.2 · ×1.4 … 4줄을 연달아 지우면 점수가 커져요.', pts: '50점마다 +1P (한 판 최대 +5P)' },
    // v59: 오프라인 대결(한 키보드 2명)은 뺌 (선생님 결정 2026-11-03) — 관련 코드는 남아 있지만 고를 수 없음
    online: { name: '온라인 대결', desc: '방 코드로 다른 기기의 친구와 실시간으로 겨뤄요.', pts: '사람과 대결 승리 +2P · 패배 -1P' }
  };
  const fakeCh = { send() {}, track() {}, untrack() {}, leave() {} };
  /* v96 아이템전 */
  const IT = () => Object.assign({ startRows: 10, startItems: 5, maxItems: 10, cellEverySec: 9, maxCells: 3, cellStrong: 0.35, shieldSec: 2, weirdCount: 5, hideCount: 3, weak: ['add1', 'sub1', 'shield', 'hide'], strong: ['add2', 'sub2', 'swap', 'weird', 'clear'] }, (window.GoSettings.get('battle') || {}).item || {});
  // bad = 상대에게 쓰는 공격 아이템 (방패로 막힘) · 나머지는 나·같은 편에게 쓰는 도움 아이템
  const ITEM = {
    add1: { name: '1줄 추가', ic: '+1', bad: true },
    add2: { name: '2줄 추가', ic: '+2', bad: true },
    swap: { name: '판 바꾸기', ic: '⇄', bad: true },
    sub1: { name: '1줄 빼기', ic: '−1' },
    sub2: { name: '2줄 빼기', ic: '−2' },
    shield: { name: '방패', ic: '盾', own: true },   // own = 나·같은 편에게만
    weird: { name: '기괴한 모양', ic: '✶', bad: true },
    clear: { name: '모두 사라지기', ic: '✦' },
    hide: { name: '안 보이기', ic: '?', bad: true }
  };
  const RULE = { speed: { name: '스피드전', desc: '빈 판 · 3줄=1줄, 4줄=3줄 공격' }, item: { name: '아이템전', desc: '줄 공격 + 아이템으로 공격·방어' } };
  const isStrong = k => IT().strong.includes(k);
  const randItem = strong => { const l = strong ? IT().strong : IT().weak; return l[Math.random() * l.length | 0]; };
  const ALL_ITEMS = () => IT().weak.concat(IT().strong);
  // 아이템전 시작 줄: 씨앗이 같으면 모두 같은 모양 (줄마다 빈칸 1개 · 아이템 칸 2개)
  function startRowsOf(seed) {
    const rnd = B.mulberry32((seed ^ 0x5EED1) | 0), n = IT().startRows, keys = 'IOTSZJL', rows = [];
    for (let r = 0; r < n; r++) {
      const hole = rnd() * B.COLS | 0; let row = '';
      for (let c = 0; c < B.COLS; c++) row += c === hole ? '.' : keys[rnd() * keys.length | 0];
      rows.push(row);
    }
    for (let k = 0; k < 2; k++) { const r = 2 + (rnd() * (n - 2) | 0), c = rnd() * B.COLS | 0; if (rows[r][c] !== '.') rows[r] = rows[r].slice(0, c) + B.ITEM_CELL + rows[r].slice(c + 1); }
    return rows;
  }

  let A = null;          // app 도우미 { toast, esc, fmt, dur, openAuth }
  let root = null;       // 화면 영역
  let lobby = null;      // { ch, rooms }
  let room = null;       // 현재 방
  let match = null;      // 현재 경기
  let guestNick = null;
  try { guestNick = sessionStorage.getItem('gogogogo.guestNick'); } catch (e) { /* noop */ }
  if (!guestNick) guestNick = '손님' + (1000 + Math.random() * 9000 | 0);

  const myNick = () => (Hub.user ? Hub.user.nickname : guestNick);
  const myAvatar = () => (Hub.user ? Hub.user.avatar : AV.normalize({}));
  const bust = (av, scale) => `<canvas class="av-bust" data-avatar="${AV.attr(av)}" data-crop="bust" data-scale="${scale || 2}" aria-hidden="true"></canvas>`;
  const esc = s => A.esc(s);

  /* ================= 로비 ================= */
  function openLobby() {
    if (lobby) return;
    lobby = { rooms: [] };
    lobby.ch = Hub.channel('lobby', {
      onPeers(list) { lobby.rooms = list.filter(r => r && r.code); if (!room) renderRoomList(); },
      onMsg() { /* 로비는 presence만 사용 */ },
      onError() { A.toast('실시간 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    });
  }
  function closeLobby() { if (lobby) { lobby.ch.leave(); lobby = null; } }

  function renderLobby() {
    root.innerHTML = `
      <div class="page-head"><button class="back" type="button" data-home>← 대결 방식 고르기</button><h1>온라인 대결</h1><p>최대 ${MAX}명이 개인전 또는 블루·레드 팀전으로 겨뤄요. 마지막까지 살아남으면 승리!</p></div>
      ${Hub.mode === 'demo' ? '<div class="note-box"><b>체험 모드</b> · 지금은 같은 브라우저의 다른 탭끼리만 대전돼요. 방을 만든 뒤 <b>컴퓨터 상대</b>를 추가하면 혼자서도 바로 해 볼 수 있어요.</div>' : ''}
      <div class="battle-lobby">
        <div class="panel">
          <h3>대전 시작</h3>
          ${Hub.user ? `<p class="small" style="margin:0 0 12px"><b>${esc(Hub.user.nickname)}</b> 님으로 참가해요. 결과가 전적에 저장됩니다. ${A.resetHTML('battle', '대전 전적 초기화')}</p>`
            : `<form class="form" id="nickForm" novalidate><label for="bt-nick">닉네임 <small>손님은 기록이 저장되지 않아요</small></label><input id="bt-nick" maxlength="10" value="${esc(guestNick)}"></form>
               <p class="small" style="margin:6px 0 12px"><button class="link" type="button" data-auth="login">로그인</button>하면 대전 결과가 내 전적에 남아요.</p>`}
          <button class="btn btn-primary btn-block" type="button" id="btCreate">방 만들기</button>
          <form class="code-join" id="joinForm" novalidate>
            <label for="bt-code">방 코드로 입장</label>
            <div class="code-row"><input id="bt-code" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" type="submit">입장</button></div>
          </form>
        </div>
        <div class="panel">
          <h3>열린 방 <small>누르면 입장</small></h3>
          <ul class="room-list" id="roomList"><li class="empty">방을 찾는 중…</li></ul>
        </div>
        <div class="panel b-rules">
          <h3>공격 규칙</h3>
          <table class="atk-table"><thead><tr><th>한 번에 지운 줄</th><th class="n">상대에게</th></tr></thead>
            <tbody><tr><td>1~2줄</td><td class="n">-</td></tr><tr><td>3줄</td><td class="n hot">1줄</td></tr><tr><td>4줄</td><td class="n hot">3줄</td></tr></tbody></table>
          <ul class="rule-list">
            <li><b>개인전</b>: 공격이 살아 있는 모든 상대에게 동시에 올라가요.</li>
            <li><b>팀전 (블루 vs 레드)</b>: 공격은 상대 팀에게만 가요. 한 팀이 모두 탈락하면 끝!</li>
            <li>올라오는 줄은 빈칸 위치가 <b>무작위</b>예요. 왼쪽 빨간 막대가 받을 줄 수예요.</li>
            <li>모두 같은 순서로 블록이 나오고, 20초마다 빨라져요.</li>
            <li><b>아이템전</b>: 10줄이 깔린 같은 판과 같은 아이템 5개로 시작해요. 줄 공격은 스피드전과 같고, 3줄 = 약한 아이템, 4줄 = 좋은 아이템, 금색 ★칸이 든 줄을 지워도 아이템! 숫자 키(또는 상대 판 누르기)로 사용해요. 최대 10개.</li>
            <li>개인전 점수 = (참가자 수 − 순위) × 100 + 보낸 공격 줄 × 10</li>
            <li>팀전 점수 = 승리 팀 200 + 보낸 공격 줄 × 10</li>
          </ul>
        </div>
      </div>`;
    const nickIn = $('#bt-nick');
    if (nickIn) nickIn.addEventListener('change', () => {
      const v = nickIn.value.trim();
      if (v.length >= 2) { guestNick = v.slice(0, 10); try { sessionStorage.setItem('gogogogo.guestNick', guestNick); } catch (e) { /* noop */ } }
      else nickIn.value = guestNick;
    });
    $('[data-home]', root).addEventListener('click', () => { closeLobby(); renderHome(); });
    $('#btCreate').addEventListener('click', () => { syncNick(); joinRoom(newCode()); });
    $('#joinForm').addEventListener('submit', e => {
      e.preventDefault(); syncNick();
      const code = $('#bt-code').value.trim().toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) { A.toast('방 코드 4자리를 입력해 주세요.'); return; }
      joinRoom(code);
    });
    $('#roomList').addEventListener('click', e => { const b = e.target.closest('[data-code]'); if (b) { syncNick(); joinRoom(b.dataset.code); } });
    renderRoomList();
  }
  function syncNick() { const i = $('#bt-nick'); if (i && i.value.trim().length >= 2) { guestNick = i.value.trim().slice(0, 10); try { sessionStorage.setItem('gogogogo.guestNick', guestNick); } catch (e) { /* noop */ } } }

  function renderRoomList() {
    const ul = $('#roomList'); if (!ul || !lobby) return;
    const rooms = lobby.rooms.slice().sort((a, b) => (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || b.at - a.at);
    if (!rooms.length) { ul.innerHTML = '<li class="empty">아직 열린 방이 없어요. 방을 만들고 코드를 친구에게 알려 주세요.</li>'; return; }
    ul.innerHTML = rooms.map(r => {
      const full = r.count >= MAX;
      return `<li><button type="button" class="room-item" ${full ? 'disabled' : ''} data-code="${esc(r.code)}">
        <span class="room-code">${esc(r.code)}</span>
        <span class="room-host">${esc(r.nick)}의 방</span>
        <span class="room-meta">${r.rule === 'item' ? '아이템전' : '스피드전'} · ${r.mode === 'team' ? '팀전' : '개인전'} · ${r.count}/${MAX}명 · ${r.status === 'playing' ? '경기 중' : full ? '꽉 참' : '대기 중'}</span></button></li>`;
    }).join('');
  }

  /* v112 ↑ 회전 방향 고르기 (사람마다 · 이 기기에 저장) — 'ccw' 반시계(기본, v50) / 'cw' 시계
   *  시작 전 화면(처음 화면·대기실)에서 고르고, ↑ 키를 누르면 오른쪽 그림의 블록이 고른 방향으로 돌아 미리 볼 수 있음 */
  const ROT_KEY = 'gogogogo.battle.rot';
  let rotPref = 'ccw'; try { if (localStorage.getItem(ROT_KEY) === 'cw') rotPref = 'cw'; } catch (e) { /* noop */ }
  let rotDemo = 0;   // 미리 보기 블록 방향 (0~3)
  const T_CELLS = [[1, 0], [0, 1], [1, 1], [2, 1]];
  function rotPanelHTML(compact) {
    return `<div class="rot-pick${compact ? ' compact' : ''}">
      <p class="small" style="margin:${compact ? '16px' : '0'} 0 8px"><b>↑ 키 회전 방향</b> <small>나만 바뀌어요 · 시작 전에 골라요</small></p>
      <div class="rot-row">
        <div class="seg" role="radiogroup" aria-label="↑ 키 회전 방향">
          <button type="button" role="radio" aria-checked="${rotPref === 'cw'}" data-rot="cw">↻ 시계 방향<small>오른쪽으로 돌아요</small></button>
          <button type="button" role="radio" aria-checked="${rotPref === 'ccw'}" data-rot="ccw">↺ 반시계 방향<small>왼쪽으로 돌아요</small></button>
        </div>
        <canvas class="rot-prev" id="rotPrev" width="84" height="84" title="↑ 키를 누르면 돌아요"></canvas>
      </div>
      <p class="small" style="margin:6px 0 0">↑ 키를 눌러 미리 돌려 보세요. 반대 방향은 Z 키예요.</p>
    </div>`;
  }
  function drawRotPrev() {
    const cv = $('#rotPrev'); if (!cv) return; const x = cv.getContext('2d'), S = 22, O = 9;
    x.fillStyle = '#1D2340'; x.fillRect(0, 0, cv.width, cv.height);
    T_CELLS.forEach(([a, b]) => {
      let p = [a, b]; for (let i = 0; i < rotDemo; i++) p = [2 - p[1], p[0]];   // 시계 방향으로 rotDemo 번
      const X = O + p[0] * S, Y = O + p[1] * S;
      x.fillStyle = '#FFD23F'; x.fillRect(X, Y, S - 2, S - 2); x.fillStyle = '#FFF3B0'; x.fillRect(X, Y, S - 2, 4); x.fillStyle = '#C9A21E'; x.fillRect(X, Y + S - 6, S - 2, 4);
    });
  }
  function spinRotPrev(rev) { const cw = (rotPref === 'cw') !== !!rev; rotDemo = (rotDemo + (cw ? 1 : 3)) % 4; drawRotPrev(); }
  function bindRotPanel() {
    $$('[data-rot]', root).forEach(b => b.addEventListener('click', () => {
      rotPref = b.dataset.rot; try { localStorage.setItem(ROT_KEY, rotPref); } catch (e) { /* noop */ }
      $$('[data-rot]', root).forEach(x => x.setAttribute('aria-checked', String(x.dataset.rot === rotPref)));
      spinRotPrev(false); b.blur();
    }));
    drawRotPrev();
  }

  /* ================= 처음 화면: 대결 방식 고르기 ================= */
  function renderHome() {
    root.innerHTML = `
      <div class="page-head"><a class="back" href="#home">← 게임 목록</a><h1>블록 대전</h1><p>떨어지는 블록을 맞춰 줄을 지우고, 여러 줄을 한 번에 지워 상대에게 공격을 보내요. 최대 ${MAX}명, 마지막까지 살아남으면 승리!</p></div>
      <div class="play-modes">${Object.entries(PLAY).map(([k, v]) => `
        <button type="button" class="play-mode pm-${k}" data-play="${k}">
          <span class="pm-name">${v.name}</span><span class="pm-desc">${v.desc}</span><span class="pm-pts">${v.pts}</span>
        </button>`).join('')}
      </div>
      <div class="battle-lobby" style="margin-top:18px">
        <div class="panel b-rules">
          <h3>공격 규칙</h3>
          <table class="atk-table"><thead><tr><th>한 번에 지운 줄</th><th class="n">상대에게</th></tr></thead>
            <tbody><tr><td>1~2줄</td><td class="n">-</td></tr><tr><td>3줄</td><td class="n hot">1줄</td></tr><tr><td>4줄</td><td class="n hot">3줄</td></tr></tbody></table>
          <ul class="rule-list"><li>다음 블록 5개가 미리 보여요.</li><li><b>Ctrl</b>을 누르면 지금 블록을 저장하고, 다시 누르면 저장한 블록과 바꿔요. (블록 하나당 1번)</li><li>20초마다 빨라져요. <b>랭킹 대전</b>은 빨라질 때마다 단계가 올라 점수가 늘어나요: 1단계 ×1 · 2단계 ×1.2 · 3단계 ×1.4 · 4단계 ×1.6 · 5단계 ×1.8 …</li></ul>
        </div>
        <div class="panel b-rules">
          <h3>조작 키</h3>
          <ul class="rule-list">
            <li><b>랭킹 대전 · 온라인 대결</b>: ← → 이동 · ↑ 회전 · ↓ 내리기 · Space 한 번에 · Ctrl 저장</li>
            <li>휴대폰은 화면 버튼(HOLD 포함)으로 해요.</li>
          </ul>
        </div>
        <div class="panel b-rules">${rotPanelHTML(false)}</div>
      </div>`;
    bindRotPanel();
    $$('[data-play]', root).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.play;
      if (k === 'online') { openLobby(); renderLobby(); }
      else createLocal(k);
    }));
  }
  // 랭킹 대전 · 오프라인 대결: 서버 없이 이 기기 안에서만 도는 방
  function createLocal(play) {
    leaveRoom(true);
    const me = { id: Hub.clientId, nick: myNick(), avatar: myAvatar(), joinedAt: Date.now(), team: null };
    room = { code: '', local: true, play, ch: fakeCh, peers: [me], bots: [], status: 'waiting', mode: 'solo', rule: 'speed', banned: new Set(), myTeam: null, hostId: Hub.clientId, joinedAt: me.joinedAt, checkedFull: true };
    if (play === 'rank') { startRank(); return; }
    if (play === 'offline') room.bots.push({ id: P2, nick: '2P', human: true, owner: Hub.clientId, team: null, avatar: AV.random('2p-friend') });
    else room.bots.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), nick: BOT_NAMES[0], level: 'normal', owner: Hub.clientId, team: null, avatar: AV.random('bot-a') });
    renderRoom();
  }

  /* ================= 방 (대기실) ================= */
  function joinRoom(code) {
    leaveRoom(true);
    room = { code, peers: [], bots: [], status: 'waiting', mode: 'solo', rule: 'speed', banned: new Set(), myTeam: null, hostId: null, joinedAt: Date.now(), checkedFull: false };
    room.ch = Hub.channel('room-' + code, { onMsg: onRoomMsg, onPeers: onRoomPeers, onError() { A.toast('방에 연결하지 못했어요.'); } });
    retrack();
    renderRoom();
    // 늦게 들어왔는데 자리가 없으면 나가기
    setTimeout(() => {
      if (!room || room.code !== code || room.checkedFull) return;
      room.checkedFull = true;
      const before = room.peers.filter(p => p.joinedAt < room.joinedAt).length + room.bots.length;
      if (before >= MAX) { A.toast('방이 꽉 찼어요. 다른 방을 골라 주세요.'); leaveRoom(); }
    }, 1500);
  }
  function leaveRoom(silent) {
    stopMatch();
    if (!room) return;
    if (room.local) { room = null; if (!silent) renderHome(); return; }
    if (lobby) lobby.ch.untrack();
    room.ch.leave(); room = null;
    if (!silent) renderLobby();
  }
  const isHost = () => room && room.hostId === Hub.clientId;
  const totalCount = () => room.peers.length + room.bots.length;
  function retrack() {
    room.ch.track({ id: Hub.clientId, nick: myNick(), uid: Hub.user ? Hub.user.id : null, joinedAt: room.joinedAt, team: room.myTeam, avatar: myAvatar() });
  }

  /* ---- 팀 ---- */
  // 대기실에서 각 참가자의 팀 (사람은 본인이 고르고, 컴퓨터는 방장이 정함)
  function roomTeamOf(id) {
    if (id === Hub.clientId) return room.myTeam;
    const p = room.peers.find(x => x.id === id); if (p) return p.team;
    const b = room.bots.find(x => x.id === id); return b ? b.team : null;
  }
  function teamCounts(exceptId) {
    const c = { blue: 0, red: 0 };
    room.peers.forEach(p => { const t = roomTeamOf(p.id); if (p.id !== exceptId && c[t] != null) c[t]++; });
    room.bots.forEach(b => { if (b.id !== exceptId && c[b.team] != null) c[b.team]++; });
    return c;
  }
  const smallerTeam = exceptId => { const c = teamCounts(exceptId); return c.blue <= c.red ? 'blue' : 'red'; };
  function autoTeam() {
    if (room.mode !== 'team' || room.myTeam) return;
    room.myTeam = smallerTeam(Hub.clientId); retrack();
  }
  function setMyTeam(t) { room.myTeam = t; retrack(); renderRoom(); }

  function onRoomPeers(list) {
    if (!room) return;
    room.peers = list.filter(p => p && p.id).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    const prevHost = room.hostId;
    room.hostId = room.peers.length ? room.peers[0].id : Hub.clientId;
    if (prevHost && prevHost !== room.hostId && room.hostId === Hub.clientId) {
      A.toast('방장이 나가서 내가 방장이 됐어요.');
      room.bots = room.bots.filter(b => b.owner === Hub.clientId);
    }
    // 경기 중 나간 사람(과 그 사람이 돌리던 컴퓨터)은 탈락 처리
    if (match && !match.ended) {
      const here = new Set(room.peers.map(p => p.id));
      match.roster.forEach(r => {
        const gone = r.bot ? !here.has(r.owner) : !here.has(r.id);
        if (gone && match.alive.has(r.id)) { earlyQuit(r, here); koLocal(r.id, true); }
      });
    }
    if (isHost()) { broadcastRoom(); advertise(); room.peers.forEach(p => { if (room.banned.has(p.id)) room.ch.send({ t: 'kick', id: p.id }); }); }   // v96 내보낸 사람이 다시 오면 또 내보냄
    autoTeam();
    if (!match) renderRoom();
  }
  function broadcastRoom() { room.ch.send({ t: 'room', bots: room.bots, status: room.status, mode: room.mode, rule: room.rule }); }
  function advertise() {
    if (!lobby || !room || room.local || !isHost()) return;
    lobby.ch.track({ code: room.code, nick: myNick(), count: totalCount(), status: room.status, mode: room.mode, rule: room.rule, at: room.joinedAt });
  }
  function setMode(mode) {
    room.mode = mode;
    if (mode === 'team') {
      if (!room.myTeam) room.myTeam = smallerTeam(Hub.clientId);
      retrack();
      room.bots.forEach(b => { b.team = null; });
      room.bots.forEach(b => { b.team = smallerTeam(b.id); });
    }
    broadcastRoom(); advertise(); renderRoom();
  }
  function setRule(rule) { room.rule = rule; broadcastRoom(); advertise(); renderRoom(); }
  // v96 방장이 내보내기
  function kick(id) {
    if (!isHost() || id === Hub.clientId) return;
    const p = room.peers.find(x => x.id === id);
    room.banned.add(id); room.ch.send({ t: 'kick', id });
    A.toast((p ? p.nick : '참가자') + ' 님을 내보냈어요.');
  }

  function onRoomMsg(m) {
    if (!room || !m) return;
    if (m.t === 'room') {
      if (!isHost()) { room.bots = m.bots || []; room.status = m.status; room.mode = m.mode || 'solo'; room.rule = m.rule || 'speed'; autoTeam(); if (!match) renderRoom(); }
    } else if (m.t === 'kick') { if (m.id === Hub.clientId) { A.toast('방장이 나를 방에서 내보냈어요.'); leaveRoom(); } }
    else if (m.t === 'start') startMatch(m.seed, m.roster, m.mode, m.rule, m.items);
    else if (!match) return;
    else if (m.t === 'board') { match.others[m.id] = m; drawMini(m.id); if (match.ended) showResult(); }
    else if (m.t === 'atk') applyAttackLocal(m.from, m.n);
    else if (m.t === 'ko') koLocal(m.id, false);
    else if (m.t === 'item') onItem(m);
    else if (m.t === 'swapback') { const L = match.local[m.to]; if (L && match.alive.has(m.to)) { L.eng.setRows(m.rows); sendBoard(m.to, true); } }
  }

  const TEAM_NAME = { blue: '블루', red: '레드' };
  function memberLi(m, host) {
    const isBot = !!m.bot, isLocal = !!m.human, mine = m.id === Hub.clientId, t = room.mode === 'team' ? roomTeamOf(m.id) : null;
    let ctrl = '';
    if (t && mine) ctrl = `<button class="link" type="button" data-myteam="${t === 'blue' ? 'red' : 'blue'}">${TEAM_NAME[t === 'blue' ? 'red' : 'blue']} 팀으로</button>`;
    else if (t && (isBot || isLocal) && host) ctrl = `<button class="link" type="button" data-botteam="${esc(m.id)}">팀 바꾸기</button>`;
    const rm = isBot && host ? `<button class="link" type="button" data-rmbot="${esc(m.id)}">빼기</button>` : !isBot && !isLocal && !mine && host && !room.local ? `<button class="link danger" type="button" data-kick="${esc(m.id)}">내보내기</button>` : '';
    return `<li class="${t ? 'team-' + t : ''}">${bust(m.avatar || AV.random(m.id), 2)}<span class="nm">${esc(m.nick)}</span>`
      + (m.id === room.hostId && !room.local ? '<span class="badge host">방장</span>' : '')
      + (mine ? `<span class="badge me">${room.play === 'offline' ? '1P · 나' : '나'}</span>` : '')
      + (isLocal ? '<span class="badge bot">같은 키보드 · 방향키</span>' : '')
      + (isBot ? `<span class="badge bot">컴퓨터 · ${B.BOT_LEVELS[m.level].name}</span>` : '')
      + `<span class="li-ctrl">${ctrl}${rm}</span></li>`;
  }
  function canStart() {
    const total = totalCount();
    if (total < 2) return { ok: false, why: '2명 이상이어야 시작할 수 있어요. 친구를 기다리거나 컴퓨터를 추가해 보세요.' };
    if (room.mode === 'team') {
      const c = teamCounts();
      if (!c.blue || !c.red) return { ok: false, why: '블루 팀과 레드 팀에 각각 1명 이상 있어야 해요.' };
      return { ok: true, why: `블루 ${c.blue}명 vs 레드 ${c.red}명` + (c.blue !== c.red ? ' · 인원이 다르면 적은 팀이 불리해요.' : '으로 시작해요.') };
    }
    return { ok: true, why: `${total}명이 개인전으로 시작해요.` };
  }

  function renderRoom() {
    if (!room || !root) return;
    const host = isHost(), total = totalCount();
    const meInGame = match && match.roster.some(r => r.id === Hub.clientId);
    if (room.status === 'playing' && !meInGame) {
      root.innerHTML = `<div class="panel gate"><h2>경기가 진행 중이에요</h2><p>방 <b class="num">${esc(room.code)}</b> · 이번 판이 끝나면 다음 판부터 함께할 수 있어요.</p><button class="btn" type="button" id="btLeave">나가기</button></div>`;
      $('#btLeave').addEventListener('click', () => leaveRoom());
      return;
    }
    const hostPeer = room.peers.find(p => p.id === room.hostId);
    const members = room.peers.map(p => ({ id: p.id, uid: p.uid || null, nick: p.nick, avatar: p.avatar })).concat(room.bots.map(b => ({ ...b, bot: !b.human })));
    const team = room.mode === 'team';
    const list = team
      ? `<div class="teams">${['blue', 'red'].map(t => `<div class="team-col team-${t}"><div class="team-title">${TEAM_NAME[t]} 팀 <small>${members.filter(m => roomTeamOf(m.id) === t).length}명</small></div><ul class="players">${members.filter(m => roomTeamOf(m.id) === t).map(m => memberLi(m, host)).join('') || '<li class="empty">아직 없어요</li>'}</ul></div>`).join('')}</div>`
      : `<ul class="players">${members.map(m => memberLi(m, host)).join('')}</ul>`;
    const cs = canStart();
    root.innerHTML = `
      <div class="room">
        ${room.local ? `<div class="panel room-head">
          <div><span class="lbl">블록 대전</span><h2 style="margin:4px 0 0">${PLAY[room.play].name}</h2><p class="small" style="margin:4px 0 0">${room.play === 'offline' ? '1P는 WASD 이동·회전, Space 한 번에, 왼쪽 Shift 저장 / 2P는 방향키, Enter 한 번에, 오른쪽 Shift 저장이에요.' : '컴퓨터 상대를 더하거나 빼고 시작하세요.'} ${PLAY[room.play].pts}</p></div>
          <div class="row" style="margin:0"><button class="btn" type="button" id="btLeave">다른 방식 고르기</button></div>
        </div>` : `<div class="panel room-head">
          <div><span class="lbl">ROOM CODE</span><div class="room-code-big num">${esc(room.code)}</div><p class="small" style="margin:4px 0 0">친구에게 이 코드를 알려 주면 같은 방에 들어올 수 있어요.</p></div>
          <div class="row" style="margin:0"><button class="btn" type="button" id="btCopy">코드 복사</button><button class="btn" type="button" id="btLeave">나가기</button></div>
        </div>`}
        <div class="room-grid">
          <div class="panel">
            <h3>${team ? '팀 구성' : '참가자'} <small>${total}/${MAX}명 · ${team ? '팀전' : '개인전'}</small></h3>
            ${list}
          </div>
          <div class="panel">
            ${host ? `
              <h3>${room.local ? '경기 설정' : '방장 설정'}</h3>
              <p class="small" style="margin:0 0 8px">경기 방식</p>
              <div class="seg" role="radiogroup" aria-label="경기 방식">
                <button type="button" role="radio" aria-checked="${!team}" data-mode="solo">개인전<small>모두가 서로 공격</small></button>
                <button type="button" role="radio" aria-checked="${team}" data-mode="team">팀전<small>블루 vs 레드</small></button>
              </div>
              <p class="small" style="margin:16px 0 8px">대전 종류</p>
              <div class="seg" role="radiogroup" aria-label="대전 종류">${Object.entries(RULE).map(([k, v]) => `<button type="button" role="radio" aria-checked="${room.rule === k}" data-rule="${k}">${v.name}<small>${v.desc}</small></button>`).join('')}</div>
              <p class="small" style="margin:16px 0 8px">컴퓨터 상대 추가</p>
              <div class="bot-add">${Object.entries(B.BOT_LEVELS).map(([k, v]) => `<button class="btn btn-sm" type="button" data-addbot="${k}" ${total >= MAX ? 'disabled' : ''}>+ ${v.name}</button>`).join('')}</div>
              ${rotPanelHTML(true)}
              <button class="btn btn-primary btn-block" type="button" id="btStart" ${cs.ok ? '' : 'disabled'} style="margin-top:16px">대전 시작 ▶</button>
              <p class="small">${cs.why}</p>`
            : `<h3>준비 완료</h3><p class="small" style="margin:0 0 6px"><b>${RULE[room.rule].name}</b> · ${RULE[room.rule].desc}</p><p class="small" style="margin:0">${team ? `<b>${TEAM_NAME[room.myTeam] || ''} 팀</b>으로 참가해요. 팀은 왼쪽에서 바꿀 수 있어요. ` : ''}${esc(hostPeer ? hostPeer.nick : '방장')} 님이 시작하면 바로 경기가 시작돼요.</p>
               <div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div>${rotPanelHTML(true)}`}
          </div>
        </div>
      </div>`;
    AV.paintAll(root); bindRotPanel();
    $('#btLeave').addEventListener('click', () => leaveRoom());
    if ($('#btCopy')) $('#btCopy').addEventListener('click', () => {
      const done = () => A.toast('방 코드 ' + room.code + '를 복사했어요.');
      try { navigator.clipboard.writeText(room.code).then(done, () => A.toast('방 코드: ' + room.code)); } catch (e) { A.toast('방 코드: ' + room.code); }
    });
    $$('[data-myteam]', root).forEach(b => b.addEventListener('click', () => setMyTeam(b.dataset.myteam)));
    if (host) {
      $$('[data-mode]', root).forEach(b => b.addEventListener('click', () => { if (room.mode !== b.dataset.mode) setMode(b.dataset.mode); }));
      $$('[data-rule]', root).forEach(b => b.addEventListener('click', () => { if (room.rule !== b.dataset.rule) setRule(b.dataset.rule); }));
      $$('[data-kick]', root).forEach(b => b.addEventListener('click', () => { const p = room.peers.find(x => x.id === b.dataset.kick); if (p && confirm(p.nick + ' 님을 방에서 내보낼까요?')) kick(p.id); }));
      $$('[data-addbot]', root).forEach(b => b.addEventListener('click', () => {
        if (totalCount() >= MAX) return;
        const used = new Set(room.bots.map(x => x.nick));
        const nick = BOT_NAMES.find(n => !used.has(n)) || ('봇' + (room.bots.length + 1));
        const id = 'bot-' + Math.random().toString(36).slice(2, 8);
        room.bots.push({ id, nick, level: b.dataset.addbot, owner: Hub.clientId, team: room.mode === 'team' ? smallerTeam(id) : null, avatar: AV.random(id) });
        broadcastRoom(); advertise(); renderRoom();
      }));
      $$('[data-rmbot]', root).forEach(b => b.addEventListener('click', () => {
        room.bots = room.bots.filter(x => x.id !== b.dataset.rmbot || x.human); broadcastRoom(); advertise(); renderRoom();
      }));
      $$('[data-botteam]', root).forEach(b => b.addEventListener('click', () => {
        const bot = room.bots.find(x => x.id === b.dataset.botteam); if (!bot) return;
        bot.team = bot.team === 'blue' ? 'red' : 'blue'; broadcastRoom(); renderRoom();
      }));
      const st = $('#btStart');
      if (st) st.addEventListener('click', hostStart);
    }
  }

  function hostStart() {
    if (!isHost() || !canStart().ok) return;
    const seed = (Math.random() * 2147483647) | 0, mode = room.mode, team = id => (mode === 'team' ? roomTeamOf(id) : null);
    const roster = room.peers.map(p => ({ id: p.id, uid: p.uid || null, nick: p.nick, team: team(p.id), avatar: p.avatar }))
      .concat(room.bots.map(b => ({ id: b.id, nick: b.nick, bot: !b.human, human: !!b.human, level: b.level, owner: b.owner, team: team(b.id), avatar: b.avatar })));
    const rule = room.rule === 'item' ? 'item' : 'speed';
    const all = ALL_ITEMS(), items = rule === 'item' ? Array.from({ length: IT().startItems }, () => all[Math.random() * all.length | 0]) : [];   // 모두 같은 아이템으로 시작
    room.ch.send({ t: 'start', seed, roster, mode, rule, items });
    startMatch(seed, roster, mode, rule, items);
  }

  function startRank() {
    const me = room.peers[0];
    startMatch((Math.random() * 2147483647) | 0, [{ id: me.id, nick: me.nick, team: null, avatar: me.avatar }], 'solo');
  }

  /* ================= 경기 ================= */
  function startMatch(seed, roster, mode, rule, startItems) {
    if (!room) return;
    stopMatch();
    room.status = 'playing';
    if (isHost()) { broadcastRoom(); advertise(); }
    const inGame = roster.some(r => r.id === Hub.clientId);
    if (!inGame) { renderRoom(); return; }

    match = {
      seed, roster, n: roster.length, alive: new Set(roster.map(r => r.id)), places: {}, others: {},
      mode: mode === 'team' ? 'team' : 'solo', teamOf: Object.fromEntries(roster.map(r => [r.id, r.team || null])), winTeam: null,
      running: false, ended: false, raf: 0, last: 0, clock: P.clock(), flash: {}, popups: {}, saved: null, play: room.local ? room.play : 'online', rule: rule === 'item' && !(room.local && room.play === 'rank') ? 'item' : 'speed', log: [],
      local: {} // 이 기기에서 돌리는 참가자: 나 + (방장이면) 컴퓨터 + (오프라인이면) 2P
    };
    const rank = room.local && room.play === 'rank', itemMode = match.rule === 'item', sRows = itemMode ? startRowsOf(seed) : null;
    const mk = id => ({
      seed, levelFn: rank ? rankLevelFn : levelFn, speed: rank ? RK().speed : 1, startRows: sRows,
      onClear: n => onClear(id, n),
      onItems: n => { for (let i = 0; i < n; i++) gainItem(id, randItem(Math.random() < IT().cellStrong), '★ 아이템 칸'); },
      onLock: () => sendBoard(id),
      onTopOut: () => { sendBoard(id, true); ko(id); }
    });
    match.local[Hub.clientId] = { eng: B.Engine(mk(Hub.clientId)), bot: null };
    roster.filter(r => r.human && r.owner === Hub.clientId).forEach(r => { match.local[r.id] = { eng: B.Engine(mk(r.id)), bot: null, human: true }; });
    roster.filter(r => r.bot && r.owner === Hub.clientId).forEach(r => {
      const bot = B.Bot(r.level, mk(r.id));
      match.local[r.id] = { eng: bot.eng, bot };
    });
    roster.forEach(r => { match.others[r.id] = { id: r.id, rows: null, sent: 0, lines: 0 }; });
    Object.values(match.local).forEach(L => { L.items = itemMode ? (startItems || []).slice(0, IT().maxItems) : []; L.cellT = Math.random() * 3000; L.botT = 0; L.shieldUntil = 0; });
    renderMatch();
    countdown();
  }

  function stopMatch() {
    stopAllHolds();
    if (!match) return;
    BGM.pause();
    cancelAnimationFrame(match.raf);
    clearTimeout(match.cdTimer);
    Object.values(match.throttle || {}).forEach(q => clearTimeout(q.timer));
    match = null;
  }

  const myEng = () => match && match.local[Hub.clientId] && match.local[Hub.clientId].eng;
  // 이 기기에서 사람이 조작하는 판 (나 + 오프라인 2P)
  const mainIds = () => match ? [Hub.clientId].concat(match.roster.filter(r => r.human && match.local[r.id]).map(r => r.id)) : [];

  window.__GOGO_QA = Object.assign(window.__GOGO_QA || {}, { battle: { match: () => match, rankStep: e => rankStep(e), rankMult: e => rankMult(e), clear: (id, n) => onClear(id, n) } });   // v62 점검용
  function onClear(id, n) {
    if (match.play === 'rank') {   // 랭킹 대전: 공격 없음, 점수만
      const st = match.rk || (match.rk = { score: 0, chain: 0, tetris: 0 }), L0 = match.local[id], mul = L0 ? rankMult(L0.eng) : 1, add = Math.round(rankPoints(n, st) * mul * 10) / 10;
      st.score = Math.round((st.score + add) * 10) / 10; if (n >= 4) st.tetris++;
      (match.popups[id] = match.popups[id] || []).push({ text: n + '줄! +' + add + (mul > 1 ? ' (×' + mul + ')' : '') + (n >= 4 && st.chain > 1 ? ' ' + st.chain + '연속' : ''), t: 0, hot: n >= 3 });
      return;
    }
    // v97 아이템전: 줄 공격도 보내고(스피드전과 같음) + 3줄 = 약한 아이템 · 4줄 = 좋은 아이템
    if (match.rule === 'item' && n >= 3) gainItem(id, randItem(n >= 4), n + '줄');
    const atk = ATTACK[n] || 0;
    if (mainIds().includes(id)) (match.popups[id] = match.popups[id] || []).push({ text: n + '줄!' + (atk ? ' 공격 +' + atk : ''), t: 0, hot: !!atk });
    if (!atk) return;
    const L = match.local[id]; if (L) L.eng.sent += atk;
    room.ch.send({ t: 'atk', from: id, n: atk });
    applyAttackLocal(id, atk);
  }
  function applyAttackLocal(from, n) {
    if (!match || match.ended || !match.running) return;
    Object.entries(match.local).forEach(([id, L]) => {
      if (id === from || !match.alive.has(id)) return;
      if (match.mode === 'team' && match.teamOf[id] === match.teamOf[from]) return;   // 같은 팀은 공격받지 않음
      L.eng.addGarbage(n);
      if (id === Hub.clientId || L.human) match.flash[id] = 400;
    });
  }
  /* ================= v96 아이템전 ================= */
  const slotOf = id => match ? match.roster.findIndex(r => r.id === id) + 1 : 0;
  const nickOf = id => { const r = match && match.roster.find(x => x.id === id); return r ? (r.id === Hub.clientId ? '나' : r.nick) : '?'; };
  const sameSide = (a, b) => a === b || (match.mode === 'team' && match.teamOf[a] === match.teamOf[b]);
  function gainItem(id, kind, why) {
    const L = match && match.local[id]; if (!L || !match.alive.has(id) || match.ended) return;
    const mine = mainIds().includes(id);
    if (L.items.length >= IT().maxItems) { if (mine) (match.popups[id] = match.popups[id] || []).push({ text: '아이템 칸이 가득!', t: 0 }); return; }
    L.items.push(kind);
    if (mine) { (match.popups[id] = match.popups[id] || []).push({ text: (why ? why + ' → ' : '') + ITEM[kind].name, t: 0, hot: isStrong(kind) }); renderItemBar(); }
  }
  // 맨 앞 아이템을 to 에게 사용 (from = 이 기기에서 돌리는 참가자)
  function useItem(from, to) {
    if (!match || match.rule !== 'item' || !match.running || match.ended) return false;
    const L = match.local[from]; if (!L || !L.items.length || !match.alive.has(from)) return false;
    if (!to || !match.alive.has(to)) { if (from === Hub.clientId) A.toast('살아 있는 사람에게만 쓸 수 있어요.'); return false; }
    const kind = L.items[0], def = ITEM[kind];
    if (def.bad && sameSide(from, to)) { if (from === Hub.clientId) A.toast(`'${def.name}'은 공격 아이템이라 상대에게만 쓸 수 있어요.`); return false; }
    if (def.own && !sameSide(from, to)) { if (from === Hub.clientId) A.toast(`'${def.name}'은 나와 같은 편에게만 쓸 수 있어요.`); return false; }   // v97
    L.items.shift(); L.eng.sent++;
    const m = { t: 'item', from, to, kind, k: Math.random().toString(36).slice(2, 8) };
    if (kind === 'swap') m.rows = L.eng.rows();
    room.ch.send(m);
    onItem(m);
    if (from === Hub.clientId) renderItemBar();
    return true;
  }
  // 아이템이 날아감: 모두의 화면에 반짝이 + 아래 기록, 받는 사람을 돌리는 기기가 효과 적용
  function onItem(m) {
    if (!match || !ITEM[m.kind]) return;
    const def = ITEM[m.kind];
    match.log.unshift({ from: m.from, to: m.to, kind: m.kind }); match.log.length = Math.min(match.log.length, 4);
    renderLog();
    flySparkle(m.from, m.to, def.bad);
    if (match.local[m.to]) { const mm = match; setTimeout(() => { if (match === mm) applyItem(m); }, 650); }
  }
  function applyItem(m) {
    const L = match.local[m.to], eng = L && L.eng, def = ITEM[m.kind], cfg = IT();
    if (!eng || eng.over || !match.alive.has(m.to) || match.ended) return;
    const mine = mainIds().includes(m.to), pop = (text, hot) => { if (mine) (match.popups[m.to] = match.popups[m.to] || []).push({ text, t: 0, hot }); };
    tagAt(m.to, def.name, def.bad);
    if (def.bad && L.shieldUntil > Date.now()) { pop('방패로 막았어요!', true); tagAt(m.to, '막음!', false); return; }
    if (m.kind === 'add1' || m.kind === 'add2') eng.addGarbage(m.kind === 'add1' ? 1 : 2);
    else if (m.kind === 'sub1' || m.kind === 'sub2') eng.removeBottom(m.kind === 'sub1' ? 1 : 2);
    else if (m.kind === 'shield') L.shieldUntil = Date.now() + cfg.shieldSec * 1000;
    else if (m.kind === 'weird') eng.makeWeird(cfg.weirdCount);
    else if (m.kind === 'clear') eng.clearAll();
    else if (m.kind === 'hide') eng.hidePieces = cfg.hideCount;
    else if (m.kind === 'swap') {
      const F = match.local[m.from], mineRows = eng.rows();
      if (F) { eng.setRows(F.eng.rows()); F.eng.setRows(mineRows); sendBoard(m.from, true); }   // 둘 다 이 기기에 있으면 바로 바꿈
      else { eng.setRows(m.rows); room.ch.send({ t: 'swapback', to: m.from, rows: mineRows }); }
    }
    pop(nickOf(m.from) + ' → ' + def.name, def.bad);
    if (def.bad && mine) match.flash[m.to] = 400;
    sendBoard(m.to, true);
  }
  // 반짝이: 보낸 사람 판 → 받은 사람 판
  function boardEl(id) { return root && (root.querySelector(`canvas[data-main="${CSS.escape(id)}"]`) || root.querySelector(`[data-mini="${CSS.escape(id)}"] .mini-screen`)); }
  function flySparkle(from, to, bad) {
    const host = root && root.querySelector('.match'), a = boardEl(from), b = boardEl(to); if (!host || !a || !b) return;
    const hr = host.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const x0 = ra.left + ra.width / 2 - hr.left, y0 = ra.top + ra.height / 2 - hr.top, x1 = rb.left + rb.width / 2 - hr.left, y1 = rb.top + rb.height / 2 - hr.top;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const star = document.createElement('div'); star.className = 'it-spark' + (bad ? ' bad' : ''); host.appendChild(star);
    const t0 = performance.now(), dur = reduce ? 1 : 650, lift = Math.min(160, Math.abs(x1 - x0) * 0.35 + 50);
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * lift;
      star.style.transform = `translate(${x}px, ${y}px) rotate(${t * 540}deg)`;
      if (!reduce && Math.random() < 0.8) { const d = document.createElement('i'); d.className = 'it-trail' + (bad ? ' bad' : ''); d.style.transform = `translate(${x + (Math.random() - 0.5) * 14}px, ${y + (Math.random() - 0.5) * 14}px)`; host.appendChild(d); setTimeout(() => d.remove(), 450); }
      if (t < 1) requestAnimationFrame(step); else { star.remove(); burst(host, x1, y1, bad); }
    };
    requestAnimationFrame(step);
  }
  function burst(host, x, y, bad) {
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('i'); d.className = 'it-trail big' + (bad ? ' bad' : ''); const a = i / 10 * Math.PI * 2, r = 26 + Math.random() * 14;
      d.style.transform = `translate(${x}px, ${y}px)`; host.appendChild(d);
      requestAnimationFrame(() => { d.style.transform = `translate(${x + Math.cos(a) * r}px, ${y + Math.sin(a) * r}px) scale(.4)`; d.style.opacity = '0'; });
      setTimeout(() => d.remove(), 500);
    }
  }
  // 받은 판 아래에 작은 글씨로 무엇을 맞았는지
  function tagAt(id, text, bad) {
    const host = root && root.querySelector('.match'), el = boardEl(id); if (!host || !el) return;
    const hr = host.getBoundingClientRect(), r = el.getBoundingClientRect();
    const t = document.createElement('div'); t.className = 'it-tag' + (bad ? ' bad' : ''); t.textContent = text;
    t.style.left = (r.left + r.width / 2 - hr.left) + 'px'; t.style.top = (r.bottom - hr.top - 4) + 'px'; host.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  }
  function renderLog() {
    const el = root && root.querySelector('#itemLog'); if (!el || !match) return;
    el.innerHTML = match.log.map(l => `<li class="${ITEM[l.kind].bad ? 'bad' : 'good'}"><b>${slotOf(l.from)} ${esc(nickOf(l.from))}</b> → <b>${slotOf(l.to)} ${esc(nickOf(l.to))}</b> · ${ITEM[l.kind].name}</li>`).join('') || '<li class="empty">아이템을 쓰면 여기에 나와요</li>';
  }
  function renderItemBar() {
    const el = root && root.querySelector('#itemBar'), L = match && match.local[Hub.clientId]; if (!el || !L) return;
    const max = IT().maxItems;
    el.innerHTML = Array.from({ length: max }, (_, i) => { const k = L.items[i]; return k ? `<span class="it-chip ${ITEM[k].bad ? 'bad' : 'good'} ${isStrong(k) ? 'strong' : ''} ${i === 0 ? 'first' : ''}" title="${ITEM[k].name}"><b>${ITEM[k].ic}</b><small>${ITEM[k].name}</small></span>` : '<span class="it-chip empty"></span>'; }).join('');
  }
  // 컴퓨터 상대: 공격 아이템은 상대에게, 도움 아이템은 가장 높이 쌓인 같은 편(또는 자기)에게
  function botItems(id, L, dt) {
    if (!L.items.length) return;
    L.botT += dt; if (L.botT < 2600 + Math.random() * 2600) return; L.botT = 0;
    const k = L.items[0], def = ITEM[k], alive = Array.from(match.alive);
    if (def.bad) { const foes = alive.filter(x => !sameSide(id, x)); if (foes.length) useItem(id, foes[Math.random() * foes.length | 0]); return; }
    const hOf = x => match.local[x] ? match.local[x].eng.height() : rowsHeight((match.others[x] || {}).rows);
    const friends = alive.filter(x => sameSide(id, x)).sort((a, b) => hOf(b) - hOf(a));
    if (k === 'shield' || hOf(friends[0]) >= 7 || L.items.length >= IT().maxItems - 1) useItem(id, k === 'shield' ? id : friends[0]);
  }
  const rowsHeight = rows => { if (!rows) return 0; for (let r = 0; r < rows.length; r++) if (/[^.]/.test(rows[r])) return rows.length - r; return 0; };

  // 상대 화면 갱신은 참가자마다 최대 2초에 1번만 전송 (무료 요금제 메시지 한도 절약)
  const BOARD_EVERY = 2000;
  function sendBoard(id, now) {
    const L = match && match.local[id]; if (!L) return;
    const msg = { t: 'board', id, rows: L.eng.rows(), sent: L.eng.sent, lines: L.eng.lines };
    match.others[id] = msg; drawMini(id);
    const tq = match.throttle || (match.throttle = {});
    const q = tq[id] || (tq[id] = { last: 0, timer: 0 });
    const m = match;
    const fire = () => { q.timer = 0; q.last = Date.now(); if (match === m && room) room.ch.send(m.others[id]); };
    if (now || Date.now() - q.last >= BOARD_EVERY) { clearTimeout(q.timer); fire(); }
    else if (!q.timer) q.timer = setTimeout(fire, BOARD_EVERY - (Date.now() - q.last));
  }
  /* v68 무단 이탈: 온라인 경기 시작 5초(Hub.QUIT_SEC, 카운트다운 포함) 안에 사람이 나가면 이 판은 무효(승패·포인트 없음)
   *  + 관리자만 보는 기록 한 줄 (남은 사람 중 맨 앞 회원의 화면이 남김) */
  function earlyQuit(r, here) {
    if (!match || match.play !== 'online' || match.early || match.ended || r.bot || r.human || r.id === Hub.clientId) return;
    const ms = match.t0 ? Date.now() - match.t0 : 0; if (ms >= (Hub.QUIT_SEC || 5) * 1000) return;
    match.early = { nick: r.nick || '', sec: ms / 1000 };
    const rep = match.roster.find(x => !x.bot && !x.human && x.id !== r.id && here.has(x.id) && x.uid);
    if (rep && rep.id === Hub.clientId && Hub.user && Hub.logQuit) Hub.logQuit({ game_id: 'battle', quitter: r.uid || null, quitter_nick: r.nick, kind: 'left', sec: ms / 1000, extra: { code: room && room.code, players: match.n } });
    A.toast(`${r.nick || '상대'} 님이 ${Hub.QUIT_SEC || 5}초 안에 나가서 이 판은 무효예요. (승패·포인트 없음)`);
  }
  function ko(id) {
    if (!match || !match.alive.has(id)) return;
    room.ch.send({ t: 'ko', id });
    koLocal(id, false);
  }
  function koLocal(id, left) {
    if (!match || !match.alive.has(id)) return;
    match.places[id] = match.alive.size;
    match.alive.delete(id);
    const r = match.roster.find(x => x.id === id);
    if (id === Hub.clientId && match.play === 'rank') match.clock.stop();
    else if (id === Hub.clientId) { match.clock.stop(); A.toast(match.mode === 'team' ? '탈락! 남은 팀원을 응원해 주세요.' : '탈락! ' + match.places[id] + '위 · 다른 사람 경기를 지켜볼 수 있어요.'); }
    else if (r && match.running) A.toast(r.nick + (left ? ' 님이 나갔어요' : ' 님 탈락') + ' · ' + aliveText());
    drawMini(id);
    checkEnd();
  }
  function aliveText() {
    if (!match) return '';
    if (match.mode !== 'team') return match.alive.size + '/' + match.n + '명 생존';
    const c = { blue: 0, red: 0 }; match.alive.forEach(id => { c[match.teamOf[id]]++; });
    return '블루 ' + c.blue + ' · 레드 ' + c.red + ' 생존';
  }
  function checkEnd() {
    if (!match || match.ended) return;
    if (match.mode === 'team') {
      const teams = new Set(Array.from(match.alive).map(id => match.teamOf[id]));
      if (teams.size > 1) return;
      match.winTeam = Array.from(teams)[0] || null;
      match.roster.forEach(r => { match.places[r.id] = r.team === match.winTeam ? 1 : 2; });
      match.ended = true; match.running = false;
      match.alive.forEach(id => { if (match.local[id]) sendBoard(id, true); });
    } else {
      if (match.alive.size > (match.play === 'rank' ? 0 : 1)) return;
      match.ended = true; match.running = false;
      const winner = Array.from(match.alive)[0];
      if (winner) match.places[winner] = 1;
      if (winner && match.local[winner]) sendBoard(winner, true);  // 우승자의 최종 공격 수 공유
    }
    match.clock.stop();
    room.status = 'waiting';
    if (isHost()) { broadcastRoom(); advertise(); }
    saveResult();
    showResult();
  }

  // 랭킹 대전 기록: 점수 = 줄 지우기 점수(빠를수록 큼), 포인트 = 5,000점마다 +1P (최대 +5P), 승패는 남기지 않음
  async function saveRank(eng) {
    const r = RK(), m = match, score = Math.floor((m.rk && m.rk.score) || 0),   // v62 배율로 소수점이 생기면 버림
      delta = Math.min(r.maxPoints, Math.floor(score / r.pointsPer));
    const best = Hub.user ? await Hub.myBest('battle').catch(() => null) : null;   // myBest('battle') → 랭킹 대전 기록(rankId)
    m.saved = { status: Hub.user ? 'saving' : 'guest', score, delta, rank: true, newBest: best == null || score > best };
    if (match === m) showResult();
    if (!Hub.user) return;
    try {
      const res = await Hub.submitScore({ game_id: RANK_ID(), score, result: null, points_delta: delta, duration_sec: Math.max(m.clock.sec(), 3), extra: { play: 'rank', lines: eng.lines, level: eng.level, tetris: (m.rk && m.rk.tetris) || 0 } });
      m.saved = { ...m.saved, status: res.queued ? 'queued' : 'saved', gained: res.gained };
    } catch (e) { m.saved = { ...m.saved, status: 'error', msg: e.message }; }
    if (match === m) showResult();
  }
  async function saveResult() {
    const eng = myEng(); const place = match.places[Hub.clientId];
    if (!eng || !place) return;
    if (match.play === 'rank') return saveRank(eng);
    if (match.early) { match.saved = { status: 'void' }; return; }   // v68 무효 판: 저장 안 함
    const team = match.mode === 'team', win = team ? match.teamOf[Hub.clientId] === match.winTeam : place === 1;
    const res = { place, win, score: team ? (win ? 200 : 0) + eng.sent * 10 : battleScore(match.n, place, eng.sent), sent: eng.sent };
    // 포인트: settings.js — 상대가 모두 컴퓨터이거나 같은 기기(AI·오프라인)면 botsOnly 값 사용
    const humansAgainst = match.play === 'online' && match.roster.some(r => !r.bot && r.id !== Hub.clientId && (!team || r.team !== match.teamOf[Hub.clientId]));
    res.delta = window.GoSettings.pointsFor('battle', win, humansAgainst ? null : 'botsOnly').delta;
    match.saved = { status: Hub.user ? 'saving' : 'guest', ...res };
    if (!Hub.user) return;
    const m = match;
    try {
      const r = await Hub.submitScore({ game_id: 'battle', score: res.score, result: res.win ? 'win' : 'lose', points_delta: res.delta, duration_sec: Math.max(m.clock.sec(), 3), extra: { play: m.play, rule: m.rule, mode: m.mode, team: m.teamOf[Hub.clientId], win: res.win, place, players: m.n, sent: eng.sent, lines: eng.lines, bots: m.roster.filter(x => x.bot).length } });
      m.saved = { ...m.saved, status: r.queued ? 'queued' : 'saved', gained: r.gained };
    } catch (e) { m.saved = { ...m.saved, status: 'error', msg: e.message }; }
    if (match === m) showResult();
  }

  function renderMatch() {
    const team = match.mode === 'team', myTeam = match.teamOf[Hub.clientId];
    const mains = mainIds();
    // 팀전: 우리 팀을 먼저, 상대 팀을 뒤에
    const others = match.roster.filter(r => !mains.includes(r.id)).sort((a, b) => team ? (a.team === myTeam ? 0 : 1) - (b.team === myTeam ? 0 : 1) : 0);
    const half = Math.ceil(others.length / 2), sides = [others.slice(0, half), others.slice(half)];
    const itemMode = match.rule === 'item';
    const miniHTML = r => `<div class="mini ${team ? 'team-' + r.team : ''} ${itemMode ? 'pickable' : ''}" data-mini="${esc(r.id)}"><div class="mini-screen"><canvas aria-hidden="true"></canvas><div class="mini-ko" hidden></div></div><div class="mini-name"><span>${itemMode ? `<b class="slot-no">${slotOf(r.id)}</b>` : ''}${bust(r.avatar || AV.random(r.id), 1)}${team ? `<i class="dot t-${r.team}"></i>` : ''}${esc(r.nick)}</span>${team ? `<small>${r.team === myTeam ? '우리 팀' : '상대 팀'}</small>` : ''}${r.bot ? `<small>컴퓨터·${B.BOT_LEVELS[r.level].name}</small>` : ''}</div><div class="mini-stat num" data-stat>ATK 0</div></div>`;
    const nameOfMain = id => { const r = match.roster.find(x => x.id === id); return r ? r.nick : ''; };
    const title = (match.play === 'online' ? (team ? `팀전 · <span class="team-word t-${myTeam}">${TEAM_NAME[myTeam]} 팀</span>` : '블록 대전') : PLAY[match.play].name) + (itemMode ? ' · <span class="rule-word">아이템전</span>' : match.play === 'online' ? ' · 스피드전' : '');
    root.innerHTML = `
      <div class="match ${team ? 'team-' + myTeam : ''}">
        <div class="play-head">${match.play === 'online' ? `<span class="cat">방 ${esc(room.code)}</span>` : '<span class="cat">블록 대전</span>'}<h1>${title}</h1><span class="small" id="aliveTxt" style="margin:0">${aliveText()}</span></div>
        <div class="match-grid v2 ${mains.length > 1 ? 'two' : ''}">
          <div class="minis side-l" style="--n:${sides[0].length}">${sides[0].map(miniHTML).join('')}</div>
          <div class="stage-col">
            <div class="mains">
              ${mains.map((id, i) => `<div class="main-col">${mains.length > 1 ? `<div class="main-tag">${i ? '2P · 방향키' : '1P · WASD'} <b>${esc(nameOfMain(id))}</b></div>` : ''}${itemMode && !i ? `<div class="main-tag"><b class="slot-no">${slotOf(id)}</b> 내 번호 · 숫자 키 1~${match.n}로 그 사람에게 맨 앞 아이템 사용</div>` : ''}<div class="cabinet ${team ? 'cab-' + match.teamOf[id] : 'cab-neon'}" style="--cw:${W}px;--ar:${W / H}"><div class="screen"><canvas data-main="${esc(id)}" aria-label="${i ? '2P' : '내'} 게임 화면"></canvas></div></div>${itemMode && !i ? '<div class="item-bar" id="itemBar" aria-label="내 아이템 (왼쪽부터 순서대로 사용)"></div>' : ''}</div>`).join('')}
              <div class="overlay" id="btOv"></div>
            </div>
            <div class="pad pad6" id="pad"><button type="button" data-act="hold" aria-label="블록 저장">HOLD</button><button type="button" data-act="left" aria-label="왼쪽">◀</button><button type="button" data-act="rotate" aria-label="회전">${rotPref === 'cw' ? '⟳' : '⟲'}</button><button type="button" data-act="right" aria-label="오른쪽">▶</button><button type="button" data-act="down" aria-label="천천히 내리기">▼</button><button type="button" class="pad-a" data-act="drop" aria-label="한 번에 내리기">⤓</button>${itemMode ? '<button type="button" class="pad-it" data-act="itemself" aria-label="맨 앞 아이템을 나에게">나에게</button>' : ''}</div>
            ${itemMode ? '<ul class="item-log" id="itemLog" aria-live="polite"></ul><p class="small it-help">상대 판을 누르거나 숫자 키를 누르면 맨 앞 아이템이 날아가요. 공격 아이템(빨강)은 상대에게만, 방패는 나·같은 편에게만, 줄 빼기·모두 사라지기는 누구에게나!</p>' : ''}
          </div>
          <div class="minis side-r" style="--n:${sides[1].length}">${sides[1].map(miniHTML).join('')}</div>
        </div>
      </div>`;
    match.ctxs = {};
    mains.forEach(id => { match.ctxs[id] = P.setup(root.querySelector(`canvas[data-main="${CSS.escape(id)}"]`), W, H); });
    $$('.mini-screen canvas', root).forEach(c => P.setup(c, B.COLS * MINI, B.ROWS * MINI));
    AV.paintAll(root);
    others.forEach(r => drawMini(r.id));
    if (itemMode) {
      renderItemBar(); renderLog();
      $$('.mini.pickable', root).forEach(el => el.addEventListener('click', () => useItem(Hub.clientId, el.dataset.mini)));
    }
    // 터치 패드 (1P = 나)
    $$('#pad [data-act]', root).forEach(b => {
      let t1 = 0, t2 = 0;
      const stop = () => { clearTimeout(t1); clearInterval(t2); };
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); if (b.dataset.act === 'itemself') { useItem(Hub.clientId, Hub.clientId); return; } act(b.dataset.act);
        if (['left', 'right', 'down'].includes(b.dataset.act)) t1 = setTimeout(() => { t2 = setInterval(() => act(b.dataset.act), b.dataset.act === 'down' ? SOFT : ARR); }, b.dataset.act === 'down' ? 0 : DAS);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
    });
    P.swipe(root.querySelector(`canvas[data-main="${CSS.escape(Hub.clientId)}"]`), d => act(d === 'down' ? 'drop' : d === 'up' || d === 'tap' ? 'rotate' : d));
    const loop = t => {
      if (!match) return;
      match.raf = requestAnimationFrame(loop);
      const dt = Math.min(100, t - (match.last || t)); match.last = t;
      if (match.running && !match.ended) Object.entries(match.local).forEach(([id, L]) => {
        if (!match.alive.has(id)) return;
        if (L.bot) L.bot.update(dt); else L.eng.update(dt);
        if (match.rule === 'item' && !L.eng.over) {   // v96 쌓인 블록 한 칸이 가끔 아이템 칸(★)으로
          L.cellT += dt; if (L.cellT >= IT().cellEverySec * 1000) { L.cellT = 0; if (L.eng.addItemCell(IT().maxCells)) sendBoard(id); }
          if (L.bot) botItems(id, L, dt);
        }
      });
      mains.forEach(id => drawMain(id, dt));
      const at = $('#aliveTxt'); if (at) at.textContent = aliveText();
    };
    match.raf = requestAnimationFrame(loop);
  }

  function countdown() {
    const ov = $('#btOv'); let n = 3;
    const hint = () => match.play === 'offline'
      ? '1P: WASD · Space 한 번에 · 왼쪽 Shift 저장<br>2P: 방향키 · Enter 한 번에 · 오른쪽 Shift 저장'
      : match.play === 'rank' ? '랭킹 대전 · 1줄 1점 · 2줄 2점 · 3줄 6점 · 4줄 10점 (연속 20·30·40) · 20초마다 빨라지고 점수 ×1.2·×1.4…' : match.mode === 'team' ? `당신은 <b class="t-${match.teamOf[Hub.clientId]}">${TEAM_NAME[match.teamOf[Hub.clientId]]} 팀</b> · 공격은 상대 팀에게만 가요` : match.n + '명 개인전 · 3줄=1줄, 4줄=3줄 공격 · Ctrl 블록 저장';
    const hint2 = () => match.rule === 'item' ? '아이템전 · 3줄=1줄, 4줄=3줄 공격 + 3줄 = 약한 아이템 · 4줄 = 좋은 아이템 · ★칸이 든 줄을 지워도 아이템!<br>숫자 키 1~' + match.n + ' = 그 사람에게 맨 앞 아이템 사용 (내 번호 ' + slotOf(Hub.clientId) + ')' : hint();
    const step = () => {
      if (!match || !ov.isConnected) return;
      if (n > 0) { ov.hidden = false; ov.innerHTML = `<div class="ov-box"><div class="count num">${n}</div><p class="ov-hint">${hint2()}</p></div>`; n--; match.cdTimer = setTimeout(step, 1000); }
      else { ov.hidden = true; match.running = true; match.t0 = Date.now(); match.clock.start(); BGM.restart(); }
    };
    step();
  }

  function act(a, id) {
    id = id || Hub.clientId;
    const L = match && match.local[id], eng = L && L.eng;
    if (!match || !match.running || match.ended || !eng || eng.over || L.bot) return;
    if (a === 'left') eng.move(-1, 0);
    else if (a === 'right') eng.move(1, 0);
    else if (a === 'down') eng.soft();
    else if (a === 'rotate') eng.rotate(rotPref === 'cw' && !match.local[P2]);   // v112: ↑ 방향은 고른 대로 (오프라인 2인은 예전 그대로)
    else if (a === 'rotateL') eng.rotate(!(rotPref === 'cw' && !match.local[P2]));
    else if (a === 'drop') eng.hard();
    else if (a === 'hold') eng.holdSwap();
  }

  function drawMain(id, dt) {
    const ctx = match.ctxs[id], L = match.local[id], eng = L && L.eng; if (!ctx || !eng) return;
    // 왼쪽: 저장한 블록 (HOLD)
    ctx.fillStyle = P.PANEL; ctx.fillRect(0, 0, HOLDW, H);
    P.text(ctx, 'HOLD', 10, 18, 10, P.DIM);
    B.drawBox(ctx, eng.hold, 8, 36, HOLDW - 16, 52, 12, !eng.canHold);
    P.text(ctx, match.play === 'offline' ? (id === Hub.clientId ? 'L-SHIFT' : 'R-SHIFT') : 'CTRL', 10, 98, 7, '#8FD3FF');
    // 받을 공격 막대
    ctx.fillStyle = '#0B0F28'; ctx.fillRect(HOLDW, 0, METER, H);
    const pend = eng.pendingLines();
    if (pend) {
      const blink = Math.floor(performance.now() / 180) % 2;
      ctx.fillStyle = blink ? '#FF5A5F' : '#C9343A';
      ctx.fillRect(HOLDW + 2, H - Math.min(H, pend * C), METER - 4, Math.min(H, pend * C));
    }
    B.drawBoard(ctx, eng, BX, 0, C, { live: match.running && !eng.over });
    if (L.shieldUntil > Date.now()) {   // v96 방패
      const a = 0.35 + 0.15 * Math.sin(performance.now() / 90);
      ctx.strokeStyle = 'rgba(111,207,255,' + a + ')'; ctx.lineWidth = 6; ctx.strokeRect(BX + 3, 3, B.COLS * C - 6, H - 6);
      P.text(ctx, 'SHIELD', BX + B.COLS * C / 2, 46, 13, '#8FE3FF', 'center');
    }
    const fl = match.flash[id] || 0;
    if (fl > 0) { match.flash[id] = fl - dt; ctx.fillStyle = 'rgba(255,90,95,' + (0.25 * fl / 400) + ')'; ctx.fillRect(BX, 0, B.COLS * C, H); }
    // 오른쪽: 다음 블록 5개 + 정보
    const x0 = BX + B.COLS * C, cx = x0 + 18;
    ctx.fillStyle = P.PANEL; ctx.fillRect(x0, 0, SIDE, H);
    ctx.fillStyle = '#2A3366'; ctx.fillRect(x0, 0, 2, H);
    P.text(ctx, 'NEXT', cx, 14, 10, P.DIM);
    B.drawQueue(ctx, eng, cx, 30, 96, 5);
    if (match.play === 'rank') {   // v58: 다음 블록 5칸(아래 끝 y=272) 아래로 — 예전엔 SCORE 가 5번째 칸과 겹쳤음
      const rk = match.rk || {};
      P.text(ctx, 'SCORE', cx, 292, 9, P.DIM); P.text(ctx, A.fmt(Math.floor(rk.score || 0)), cx, 308, 15, P.PIECE.O);
      P.text(ctx, 'LINES', cx, 340, 9, P.DIM); P.text(ctx, eng.lines, cx, 354, 13, P.INK);
      P.text(ctx, 'STAGE', cx + 56, 340, 9, P.DIM); P.text(ctx, rankStep(eng) + ' ×' + rankMult(eng), cx + 56, 354, 11, P.PIECE.O);   // v62 단계 · 점수 배율
      if ((rk.chain || 0) > 0) { P.text(ctx, '4LINE', cx, 386, 9, P.DIM); P.text(ctx, rk.chain + ' COMBO', cx, 400, 11, P.PIECE.I); }
    } else if (match.rule === 'item') {
      P.text(ctx, 'ITEMS', cx, 290, 9, P.DIM); P.text(ctx, (L.items || []).length + '/' + IT().maxItems, cx, 304, 13, '#FFC83D');
      P.text(ctx, 'LINES', cx + 56, 290, 9, P.DIM); P.text(ctx, eng.lines, cx + 56, 304, 13, P.INK);
      P.text(ctx, 'SPEED', cx, 336, 9, P.DIM); P.text(ctx, eng.level, cx, 350, 13, P.PIECE.O);
    } else {
      P.text(ctx, 'ATTACK', cx, 290, 9, P.DIM); P.text(ctx, eng.sent, cx, 304, 13, '#FF5A5F');
      P.text(ctx, 'LINES', cx + 56, 290, 9, P.DIM); P.text(ctx, eng.lines, cx + 56, 304, 13, P.INK);
      P.text(ctx, 'SPEED', cx, 336, 9, P.DIM); P.text(ctx, eng.level, cx, 350, 13, P.PIECE.O);
    }
    if (match.play === 'rank') { /* 혼자: 생존 표시 없음 */ }
    else if (match.mode === 'team') {
      const c = { blue: 0, red: 0 }; match.alive.forEach(i => { c[match.teamOf[i]]++; });
      P.text(ctx, 'ALIVE', cx, 382, 9, P.DIM);
      P.text(ctx, 'B' + c.blue, cx, 396, 13, '#6F95FF'); P.text(ctx, 'R' + c.red, cx + 50, 396, 13, '#FF6B70');
    } else { P.text(ctx, 'ALIVE', cx, 382, 9, P.DIM); P.text(ctx, match.alive.size + '/' + match.n, cx, 396, 13, P.PIECE.S); }
    if (pend) { P.text(ctx, 'INCOMING', cx, 430, 9, '#FF5A5F'); P.text(ctx, pend, cx, 444, 13, '#FF5A5F'); }
    // 줄 지우기 알림
    const pops = (match.popups[id] || []).filter(p => (p.t += dt) < 1100); match.popups[id] = pops;
    pops.forEach(p => {   // v202 줄 지우기 글자: 통통 튀며 커지고 테두리 · 3줄 이상은 노랑→분홍 빛
      const q = p.t / 1100, pop = p.t < 160 ? 0.6 + 0.6 * (p.t / 160) : p.t < 260 ? 1.2 - 0.2 * ((p.t - 160) / 100) : 1, size = Math.round((p.hot ? 14 : 11) * pop), x = BX + B.COLS * C / 2, y = 200 - p.t / 30;
      ctx.save(); ctx.globalAlpha = Math.min(1, 1.6 * (1 - q)); ctx.font = size + 'px "Press Start 2P", "Courier New", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 4; ctx.strokeStyle = '#1D2340'; ctx.lineJoin = 'round'; ctx.strokeText(p.text, x, y);
      if (p.hot) { const gg = ctx.createLinearGradient(x - 60, y, x + 60, y + size); gg.addColorStop(0, '#FFE45C'); gg.addColorStop(1, '#FF8AD8'); ctx.fillStyle = gg; ctx.shadowColor = '#FFD23F'; ctx.shadowBlur = 10; } else ctx.fillStyle = P.INK;
      ctx.fillText(p.text, x, y); ctx.restore();
    });
    if (eng.over && !match.ended) {
      ctx.fillStyle = 'rgba(10,14,36,.7)'; ctx.fillRect(BX, 0, B.COLS * C, H);
      P.text(ctx, 'K.O.', BX + B.COLS * C / 2, 200, 22, '#FF5A5F', 'center');
      P.text(ctx, match.play === 'rank' ? 'GAME OVER' : match.mode === 'team' ? 'CHEER!' : (match.places[id] || '-') + '위', BX + B.COLS * C / 2, 236, 13, P.INK, 'center');
    }
  }

  function drawMini(id) {
    if (!match || mainIds().includes(id)) return;
    const box = root && root.querySelector(`[data-mini="${CSS.escape(id)}"]`); if (!box) return;
    const c = box.querySelector('.mini-screen canvas'), ctx = c.getContext('2d');
    const o = match.others[id] || {};
    const dpr = c.width / (B.COLS * MINI);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    B.drawRows(ctx, o.rows, 0, 0, MINI);
    box.querySelector('[data-stat]').textContent = 'ATK ' + (o.sent || 0) + ' · ' + (o.lines || 0) + '줄';
    const k = box.querySelector('.mini-ko');
    const won = match.ended && match.places[id] === 1;
    if (won && match.alive.has(id)) { k.hidden = false; k.textContent = 'WIN'; box.classList.add('win'); }
    else if (!match.alive.has(id) && match.places[id]) { k.hidden = false; k.textContent = won ? 'WIN' : match.mode === 'team' ? 'KO' : 'KO ' + match.places[id] + '위'; box.classList.toggle('win', won); }
    else k.hidden = true;
  }

  function showRankResult() {
    const ov = $('#btOv'), s = match.saved || {}, eng = myEng();
    let note = '';
    if (s.status === 'saving') note = '<p class="ov-note">기록 저장 중…</p>';
    else if (s.status === 'saved') note = `<p class="ov-note ${s.gained > 0 ? 'ok' : ''}">${A.pointText(s.gained, s.delta)} · 랭킹에 저장했어요</p>`;
    else if (s.status === 'queued') note = '<p class="ov-note">오프라인이라 연결되면 저장돼요.</p>';
    else if (s.status === 'error') note = `<p class="ov-note bad">${esc(s.msg)}</p>`;
    else if (s.status === 'void') note = '<p class="ov-note">시작 5초 안에 나간 사람이 있어서 무효 판이에요. 승패·포인트 없이 끝났어요.</p>';
    else if (s.status === 'guest') note = '<p class="ov-note">손님 플레이 · 로그인하면 랭킹에 올라가요</p>';
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-box result">
      <canvas class="ov-avatar" data-avatar="${AV.attr(myAvatar())}" data-scale="3" aria-hidden="true"></canvas>
      <div class="ov-title">${A.fmt(Math.floor((match.rk && match.rk.score) || 0))}점</div>${s.newBest && Hub.user ? '<span class="ov-best">NEW BEST</span>' : ''}
      <p class="ov-hint">지운 줄 ${eng ? eng.lines : 0} · 4줄 ${(match.rk && match.rk.tetris) || 0}번 · 최고 ${eng ? rankStep(eng) : 1}단계(×${eng ? rankMult(eng) : 1}) · ${A.dur(match.clock.sec())}</p>
      ${note}
      <div class="ov-btns"><button class="btn btn-sun" type="button" id="btAgain">한 판 더 ▶</button><button class="btn" type="button" id="btBack">대결 방식 고르기</button></div>
    </div>`;
    AV.paintAll(ov);
    $('#btAgain').addEventListener('click', () => { stopMatch(); startRank(); });
    $('#btBack').addEventListener('click', () => { stopMatch(); leaveRoom(true); renderHome(); });
  }
  function showResult() {
    const ov = $('#btOv'); if (!ov || !match) return;
    if (match.play === 'rank') return showRankResult();
    match.roster.forEach(r => drawMini(r.id));
    const order = match.roster.slice().sort((a, b) => (match.places[a.id] || 99) - (match.places[b.id] || 99));
    const myPlace = match.places[Hub.clientId], s = match.saved || {};
    const team = match.mode === 'team', myTeam = match.teamOf[Hub.clientId], won = team ? match.winTeam === myTeam : myPlace === 1;
    const sentOf = r => (match.local[r.id] ? match.local[r.id].eng.sent : (match.others[r.id] && match.others[r.id].sent) || 0);
    let note = '';
    if (s.status === 'saving') note = '<p class="ov-note">기록 저장 중…</p>';
    else if (s.status === 'saved') note = `<p class="ov-note ${s.gained > 0 ? 'ok' : ''}">${s.win ? '승리' : '패배'} ${A.pointText(s.gained, s.delta)} · 전적에 저장했어요</p>`;
    else if (s.status === 'queued') note = '<p class="ov-note">오프라인이라 연결되면 저장돼요.</p>';
    else if (s.status === 'error') note = `<p class="ov-note bad">${esc(s.msg)}</p>`;
    else if (s.status === 'void') note = '<p class="ov-note">시작 5초 안에 나간 사람이 있어서 무효 판이에요. 승패·포인트 없이 끝났어요.</p>';
    else if (s.status === 'guest') note = `<p class="ov-note">손님 플레이 · ${s.score}점 (로그인하면 기록이 남아요)</p>`;
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-box result">
      <canvas class="ov-avatar" data-avatar="${AV.attr(myAvatar())}" data-scale="3" aria-hidden="true"></canvas>
      ${match.early ? '<div class="ov-title">무효 판</div>' : team
        ? `<div class="ov-title"><span class="t-${match.winTeam}">${TEAM_NAME[match.winTeam] || ''} 팀</span> 승리!</div><span class="ov-best">${won ? 'VICTORY' : 'DEFEAT'}</span>`
        : `<div class="ov-title">${myPlace === 1 ? '우승!' : myPlace + '위'}</div>${myPlace === 1 ? '<span class="ov-best">WINNER</span>' : ''}`}
      <ol class="result-list">${order.map(r => `<li class="${r.id === Hub.clientId ? 'mine' : ''}"><span class="num">${team ? `<i class="dot t-${r.team}"></i>` : match.places[r.id] || '-'}</span><span class="rl-name">${bust(r.avatar || AV.random(r.id), 1)}${esc(r.nick)}</span><span class="num">${sentOf(r)}</span></li>`).join('')}</ol>
      <p class="ov-hint">오른쪽 숫자 = ${match.rule === 'item' ? '쓴 아이템 수' : '보낸 공격 줄'}</p>
      ${note}
      <div class="ov-btns">${isHost() ? '<button class="btn btn-sun" type="button" id="btAgain">한 판 더 ▶</button>' : ''}<button class="btn" type="button" id="btBack">${room && room.local ? '설정으로' : '대기실로'}</button></div>
      ${isHost() ? '' : '<p class="ov-hint">방장이 다음 판을 시작하면 바로 시작돼요.</p>'}
      ${match.play === 'offline' ? '<p class="ov-hint">기록은 1P(로그인한 사람)에게 저장돼요.</p>' : ''}
    </div>`;
    AV.paintAll(ov);
    const again = $('#btAgain');
    if (again) again.addEventListener('click', () => { stopMatch(); hostStart(); if (!match) renderRoom(); });
    $('#btBack').addEventListener('click', () => { stopMatch(); renderRoom(); });
  }

  /* ================= 키보드 ================= */
  function onKey(e) {
    if (!match || !match.running) {   // v112 시작 전: ↑(W·X) / Z 로 회전 방향 미리 보기
      if (e.type !== 'keydown' || !$('#rotPrev') || (match && match.running)) return;
      const tg = (e.target.tagName || '').toLowerCase(); if (tg === 'input' || tg === 'textarea') return;
      const k = KEYMAP[e.code]; if (k !== 'rotate' && k !== 'rotateL') return;
      e.preventDefault(); spinRotPrev(k === 'rotateL'); return;
    }
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    const dg = /^(Digit|Numpad)([1-6])$/.exec(e.code);   // v96 아이템전: 숫자 = 그 번호 사람에게 맨 앞 아이템
    if (dg && match.rule === 'item') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) { const r = match.roster[+dg[2] - 1]; if (r) useItem(Hub.clientId, r.id); } return; }
    let a, id = Hub.clientId;
    if (match.play === 'offline' && match.local[P2]) {
      if (KEY_1P[e.code]) a = KEY_1P[e.code];
      else if (KEY_2P[e.code]) { a = KEY_2P[e.code]; id = P2; }
    } else a = KEYMAP[e.code];
    if (!a) return;
    e.preventDefault();
    if (e.type === 'keyup') { stopHold(e.code); return; }
    if (e.repeat) return;   // 누르고 있기는 아래 자체 반복으로 (키보드 자동 반복은 처음이 0.5초쯤 느림)
    act(a, id);
    if (a === 'left' || a === 'right' || a === 'down') startHold(e.code, a, id);
  }
  // v56 누르고 있으면 빨리 움직이기 (DAS·ARR)
  const holds = {};
  function startHold(code, a, id) {
    stopHold(code);
    // 반대 방향을 누르면 먼저 누른 쪽은 멈춤
    Object.keys(holds).forEach(k => { const h = holds[k]; if (h.id === id && ((a === 'left' && h.a === 'right') || (a === 'right' && h.a === 'left'))) stopHold(k); });
    const h = holds[code] = { a, id, t1: 0, t2: 0 };
    h.t1 = setTimeout(() => { h.t2 = setInterval(() => { if (!match || !match.running) return stopHold(code); act(a, id); }, a === 'down' ? SOFT : ARR); }, a === 'down' ? SOFT : DAS);
  }
  function stopHold(code) { const h = holds[code]; if (!h) return; clearTimeout(h.t1); clearInterval(h.t2); delete holds[code]; }
  function stopAllHolds() { Object.keys(holds).forEach(stopHold); }
  const onBlur = () => stopAllHolds();

  /* ================= 진입점 ================= */
  window.GoBattle = {
    render(el, app) {
      A = app; root = el;
      BGM.load('battle');
      document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey); window.addEventListener('blur', onBlur);
      if (room) renderRoom(); else if (lobby) renderLobby(); else renderHome();
      window.GoLeaveAsk = () => !!(match && !match.ended);   // v428 판 도중에 나가면 물어봄
      return function cleanup() {
        document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur); stopAllHolds();
        leaveRoom(true); closeLobby(); root = null; BGM.stop();
      };
    },
    _debug: () => ({ room, match })
  };

  // 대전 카드 썸네일
  window.GoGames.battle = {
    id: 'battle',
    thumb(ctx, w, h) {
      ctx.fillStyle = P.PANEL; ctx.fillRect(0, 0, w, h);
      const s = 7, bw = B.COLS * s, bh = B.ROWS * s, y0 = (h - bh) / 2;
      const left = Array.from({ length: B.ROWS }, (_, r) => r < 13 ? '..........' : r < 17 ? 'TTJJ.LLSSO' : 'IIIIOOZ.LL');
      const right = Array.from({ length: B.ROWS }, (_, r) => r < 9 ? '..........' : r < 15 ? 'SZZ.JJLTTO' : 'GGGG.GGGGG');
      B.drawRows(ctx, left, 22, y0, s);
      B.drawRows(ctx, right, w - 22 - bw, y0, s);
      P.text(ctx, 'VS', w / 2, h / 2 - 9, 16, P.PIECE.O, 'center');
      // 공격 화살표
      ctx.fillStyle = P.PIECE.Z;
      for (let i = 0; i < 3; i++) ctx.fillRect(w / 2 - 14 + i * 10, h / 2 + 18, 6, 6);
    }
  };
})();
