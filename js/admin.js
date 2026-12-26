/*
 * gogo?gogo! — 관리자 설정 (GoAdmin)
 *  - 관리자(role = 'admin')에게만 맨 위 메뉴에 보입니다.
 *  - 탭: 전적 종합 · 실시간 접속자(v35) · 회원 관리 · 댓글·피드백 · 채팅 기록 · 무단 이탈(v68) · 시즌 1위(v75) · 배너(v33, 로그인 팝업)
 *  - 실제 권한 확인은 서버(Supabase 함수·보안 규칙)가 합니다. 이 화면은 보기 좋게 보여 주는 역할만 해요.
 */
(function () {
  'use strict';
  const Hub = window.GameHub, F = window.GoFilter, AV = window.GoAvatar;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const TABS = [['stats', '전적 종합'], ['live', '실시간 접속자'], ['members', '회원 관리'], ['comments', '댓글·피드백'], ['chat', '채팅 기록'], ['quits', '무단 이탈'], ['season', '시즌 1위'], ['banner', '배너']];
  let tab = 'stats';

  function csv(name, head, rows) {
    const cell = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const text = '﻿' + [head].concat(rows).map(r => r.map(cell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '.csv'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const day = iso => { const d = new Date(iso); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(); };

  function render(root, ui) {
    let alive = true;
    if (!Hub.isAdmin()) {
      root.innerHTML = `<div class="panel gate"><h2>관리자만 들어올 수 있어요</h2><p>관리자 아이디로 로그인해 주세요.</p>
        <div class="row" style="justify-content:center">${Hub.user ? '<a class="btn" href="#home">홈으로</a>' : '<button class="btn btn-primary" type="button" data-auth="login">로그인</button>'}</div></div>`;
      return () => {};
    }
    root.innerHTML = `
      <div class="admin">
        <div class="page-head"><h1>관리자 설정</h1><p>회원, 전적, 댓글·피드백, 채팅, 로그인 팝업 배너를 한곳에서 관리해요. 바꾼 내용은 바로 사이트에 반영돼요.</p><p><a class="btn btn-sun" href="#mapadmin">🗺 Skillcom RPG 맵 관리</a></p></div>
        <div class="admin-tabs" role="tablist">${TABS.map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>
        <div id="adminBody" class="admin-body"><p class="empty">불러오는 중…</p></div>
      </div>`;
    const body = $('#adminBody');
    const fail = e => { if (alive) body.innerHTML = `<div class="panel"><p class="err">${ui.esc(e.message)}</p></div>`; };
    $$('[data-tab]', root).forEach(b => b.addEventListener('click', () => {
      tab = b.dataset.tab; $$('[data-tab]', root).forEach(x => x.setAttribute('aria-selected', String(x === b))); show();
    }));
    function show() { body.innerHTML = '<p class="empty">불러오는 중…</p>'; ({ stats, live, members, comments, chat, quits, season, banner })[tab]().catch(fail); }

    /* ---------- 전적 종합 ---------- */
    async function stats() {
      const o = await Hub.adminOverview(); if (!alive || tab !== 'stats') return;
      const per = {}; (o.per_game || []).forEach(g => { per[g.game_id] = g; });
      const games = ui.games.map(g => Object.assign({ game_id: g.id, name: g.name, plays: 0, plays_7d: 0, players: 0, wins: 0, losses: 0, avg_sec: 0, best: 0, rating: null, comments: 0 }, per[g.id] || {}, { name: g.name }));
      Object.keys(per).forEach(id => { if (!games.some(g => g.game_id === id)) games.push(Object.assign({ name: ui.nameOf(id) }, per[id])); });
      games.sort((a, b) => b.plays - a.plays);
      // 최근 14일 (빈 날은 0)
      const byDay = {}; (o.daily || []).forEach(d => { byDay[String(d.day).slice(0, 10)] = d; });
      const days = []; for (let i = 13; i >= 0; i--) { const t = new Date(Date.now() + 9 * 3600e3 - i * 864e5).toISOString().slice(0, 10); days.push(Object.assign({ day: t, plays: 0, players: 0 }, byDay[t] || {})); }
      const max = Math.max(1, ...days.map(d => d.plays));
      body.innerHTML = `
        <div class="tiles admin-tiles">
          <div class="tile"><span class="lbl">회원</span><b class="num">${ui.fmt(o.members)}명</b><span class="small">7일 신규 ${ui.fmt(o.members_7d)}명${o.banned ? ' · 정지 ' + o.banned + '명' : ''}</span></div>
          <div class="tile"><span class="lbl">오늘 플레이</span><b class="num">${ui.fmt(o.plays_today)}판</b><span class="small">전체 ${ui.fmt(o.plays)}판</span></div>
          <div class="tile"><span class="lbl">7일 활동 회원</span><b class="num">${ui.fmt(o.players_7d)}명</b></div>
          <div class="tile"><span class="lbl">총 플레이 시간</span><b class="num" style="font-size:15px">${ui.dur(o.total_sec || 0)}</b></div>
          <div class="tile"><span class="lbl">댓글 · 피드백</span><b class="num">${ui.fmt(o.comments)} · ${ui.fmt(o.feedback)}</b><span class="small">최근 2시간 채팅 ${ui.fmt(o.chats_7d)}개</span></div>
        </div>
        <div class="panel"><h3>최근 14일 플레이 <small>한국 시간 기준</small></h3>
          <div class="bars" role="img" aria-label="최근 14일 하루 플레이 수">${days.map(d => `<div class="bar" title="${d.day} · ${d.plays}판 · ${d.players}명"><span class="bar-v">${d.plays || ''}</span><i style="height:${Math.round(d.plays / max * 100)}%"></i><span class="bar-d">${+d.day.slice(8)}</span></div>`).join('')}</div>
        </div>
        <div class="panel"><h3>게임별 집계 <small>게임 이름을 누르면 회원별 상세</small> <button class="btn btn-sm" type="button" id="csvGames">CSV 내려받기</button></h3>
          <div class="tbl-wrap"><table><thead><tr><th>게임</th><th class="n">전체 판</th><th class="n">7일 판</th><th class="n">플레이 회원</th><th class="n">승</th><th class="n">패</th><th class="n">평균 시간</th><th class="n">최고 점수</th><th class="n">별점</th><th class="n">댓글</th></tr></thead>
          <tbody id="gRows">${games.map(g => `<tr class="g-row" data-game="${ui.esc(g.game_id)}"><td><button class="link g-open" type="button" aria-expanded="false">${ui.esc(g.name)} ▸</button></td><td class="n">${ui.fmt(g.plays)}</td><td class="n">${ui.fmt(g.plays_7d)}</td><td class="n">${ui.fmt(g.players)}</td><td class="n plus">${ui.fmt(g.wins)}</td><td class="n minus">${ui.fmt(g.losses)}</td><td class="n">${g.plays ? ui.dur(g.avg_sec || 0) : '-'}</td><td class="n">${g.plays ? ui.fmt(g.best) : '-'}</td><td class="n">${g.rating ? '★ ' + g.rating : '-'}</td><td class="n">${ui.fmt(g.comments)}</td></tr>`).join('')}</tbody></table></div>
        </div>`;
      $('#gRows').addEventListener('click', e => {
        const btn = e.target.closest('.g-open'); if (!btn) return;
        const tr = btn.closest('tr'), next = tr.nextElementSibling, open = next && next.classList.contains('g-detail');
        $$('.g-detail', body).forEach(r => r.remove()); $$('.g-open', body).forEach(b => { b.setAttribute('aria-expanded', 'false'); b.textContent = b.textContent.replace('▾', '▸'); });
        if (open) return;
        btn.setAttribute('aria-expanded', 'true'); btn.textContent = btn.textContent.replace('▸', '▾');
        tr.insertAdjacentHTML('afterend', '<tr class="g-detail"><td colspan="10"><p class="empty">불러오는 중…</p></td></tr>');
        gameDetail(tr.dataset.game, tr.nextElementSibling.firstElementChild).catch(err => { const c = $('.g-detail td', body); if (c) c.innerHTML = `<p class="err">${ui.esc(err.message)}</p>`; });
      });
      $('#csvGames').addEventListener('click', () => csv('게임별집계', ['게임', '전체 판', '7일 판', '플레이 회원', '승', '패', '평균 시간(초)', '최고 점수', '별점', '댓글'], games.map(g => [g.name, g.plays, g.plays_7d, g.players, g.wins, g.losses, g.avg_sec, g.best, g.rating, g.comments])));
    }

    // 게임 하나: 회원별 판수·승·패·무
    async function gameDetail(game, cell) {
      const rows = await Hub.adminGameRecords(game); if (!alive || !cell.isConnected) return;
      const per = {};
      rows.forEach(r => {
        const x = per[r.user_id] || (per[r.user_id] = { nickname: r.nickname, username: r.username, avatar: r.avatar, plays: 0, win: 0, lose: 0, draw: 0, local: 0, best: 0, sec: 0, last: null });
        const ex = r.extra || {}, draw = ex.winner === -1 && r.result == null;
        x.plays++; x.sec += r.duration_sec || 0; x.best = Math.max(x.best, r.score || 0);
        if (r.result === 'win') x.win++; else if (r.result === 'lose') x.lose++; else if (draw) x.draw++; else if (ex.mode === 'local') x.local++;
        if (!x.last || r.played_at > x.last) x.last = r.played_at;
      });
      const list = Object.values(per).sort((a, b) => b.plays - a.plays);
      const name = ui.nameOf(game), rate = x => (x.win + x.lose + x.draw ? Math.round(x.win / (x.win + x.lose + x.draw) * 100) + '%' : '-');
      cell.innerHTML = list.length ? `<div class="g-detail-in">
        <div class="g-detail-head"><b>${ui.esc(name)}</b> · 회원 ${list.length}명 · ${ui.fmt(rows.length)}판<button class="btn btn-sm" type="button" data-csv>CSV</button></div>
        <div class="tbl-wrap"><table class="admin-tbl"><thead><tr><th>회원</th><th class="n">판수</th><th class="n">승</th><th class="n">패</th><th class="n">무</th><th class="n">승률</th><th class="n">친구 대전</th><th class="n">최고 점수</th><th class="n">총 시간</th><th>마지막</th></tr></thead>
        <tbody>${list.map(x => `<tr><td><span class="nm">${ui.avCanvas(x.avatar, 1, 'bust', 'rk-av')}<b>${ui.esc(x.nickname || '?')}</b> <span class="small">@${ui.esc(x.username || '')}</span></span></td><td class="n">${ui.fmt(x.plays)}</td><td class="n plus">${x.win}</td><td class="n minus">${x.lose}</td><td class="n">${x.draw}</td><td class="n">${rate(x)}</td><td class="n">${x.local || '-'}</td><td class="n">${ui.fmt(x.best)}</td><td class="n">${ui.dur(x.sec)}</td><td>${ui.ago(x.last)}</td></tr>`).join('')}</tbody></table></div>
        <p class="small">무 = 무승부로 끝난 판 · 친구 대전 = 한 기기로 친구와 둔 판(승패·포인트 없이 기록만)</p></div>` : '<p class="empty">아직 이 게임 기록이 없어요.</p>';
      AV.paintAll(cell);
      const b = cell.querySelector('[data-csv]');
      if (b) b.addEventListener('click', () => csv(name + '_회원별', ['닉네임', '아이디', '판수', '승', '패', '무', '승률', '친구 대전', '최고 점수', '총 시간(초)', '마지막 플레이'], list.map(x => [x.nickname, x.username, x.plays, x.win, x.lose, x.draw, rate(x), x.local, x.best, x.sec, x.last || ''])));
    }

    /* ---------- 회원 관리 ---------- */
    let mq = '', mf = 'all';
    async function members() {
      let list = await Hub.adminMembers(); if (!alive || tab !== 'members') return;
      list = list.filter(m => !m.sample);
      body.innerHTML = `
        <div class="panel">
          <div class="admin-tools">
            <label class="sr-only" for="mSearch">회원 찾기</label><input id="mSearch" type="search" placeholder="닉네임·아이디로 찾기" value="${ui.esc(mq)}">
            <div class="mini-tabs">${[['all', '전체'], ['banned', '정지'], ['maker', '메이커'], ['admin', '관리자']].map(([k, n]) => `<button type="button" data-mf="${k}" aria-pressed="${mf === k}">${n}</button>`).join('')}</div>
            <span class="small" id="mCount"></span>
            <button class="btn btn-sm" type="button" id="csvMembers">CSV 내려받기</button>
          </div>
          <div class="tbl-wrap"><table class="admin-tbl"><thead><tr><th>회원</th><th>아이디</th><th class="n">Lv</th><th class="n">포인트</th><th class="n">판수</th><th class="n">댓글</th><th>최근 플레이</th><th>가입일</th><th>상태</th><th></th></tr></thead><tbody id="mRows"></tbody></table></div>
        </div>`;
      const rowsEl = $('#mRows');
      function draw() {
        const q = mq.trim().toLowerCase();
        const shown = list.filter(m => (!q || (m.nickname || '').toLowerCase().includes(q) || (m.username || '').includes(q)) && (mf === 'all' || (mf === 'banned' ? m.banned : m.role === mf)));
        $('#mCount').textContent = shown.length + '명';
        rowsEl.innerHTML = shown.map(m => `<tr data-uid="${m.id}" class="${m.banned ? 'is-banned' : ''}">
          <td><span class="nm">${ui.avCanvas(m.avatar, 1, 'bust', 'rk-av')}<b>${ui.esc(m.nickname)}</b></span>${F.has(m.nickname) ? ' <span class="cm-tag hid">비속어</span>' : ''}</td>
          <td>@${ui.esc(m.username)}</td><td class="n">${Hub.levelInfo(m.earned).level}</td><td class="n">${ui.fmt(m.points)}P</td><td class="n">${ui.fmt(m.plays)}</td><td class="n">${ui.fmt(m.comments)}</td>
          <td>${ui.ago(m.last_played)}</td><td>${m.created_at ? day(m.created_at) : '-'}</td>
          <td>${m.role === 'admin' ? '<span class="cm-tag fb">관리자</span>' : m.role === 'maker' ? '<span class="cm-tag mk">메이커</span>' : ''}${m.banned ? '<span class="cm-tag hid">정지</span>' : m.role === 'user' || !m.role ? '회원' : ''}</td>
          <td><button class="btn btn-sm" type="button" data-manage>관리</button></td></tr>`).join('') || '<tr><td colspan="10" class="empty">해당하는 회원이 없어요.</td></tr>';
        AV.paintAll(rowsEl);
      }
      draw();
      $('#mSearch').addEventListener('input', e => { mq = e.target.value; draw(); });
      $$('[data-mf]', body).forEach(b => b.addEventListener('click', () => { mf = b.dataset.mf; $$('[data-mf]', body).forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
      $('#csvMembers').addEventListener('click', () => csv('회원목록', ['닉네임', '아이디', '레벨', '포인트', '누적 포인트', '판수', '댓글', '최근 플레이', '가입일', '등급', '정지'], list.map(m => [m.nickname, m.username, Hub.levelInfo(m.earned).level, m.points, m.earned, m.plays, m.comments, m.last_played || '', m.created_at || '', m.role === 'admin' ? '관리자' : m.role === 'maker' ? '메이커' : '회원', m.banned ? 'O' : ''])));
      rowsEl.addEventListener('click', e => {
        const b = e.target.closest('[data-manage]'); if (!b) return;
        const tr = b.closest('tr'), m = list.find(x => x.id === tr.dataset.uid);
        const open = tr.nextElementSibling && tr.nextElementSibling.classList.contains('manage-row');
        $$('.manage-row', rowsEl).forEach(r => r.remove());
        if (open) return;
        const me = Hub.user && m.id === Hub.user.id;
        tr.insertAdjacentHTML('afterend', `<tr class="manage-row"><td colspan="10"><div class="manage">
          <form class="mg" data-act="points"><label>포인트 주기/빼기 <input type="number" step="1" min="-999" max="999" placeholder="예: 5 또는 -3" required></label><button class="btn btn-sm" type="submit">적용</button></form>
          <form class="mg" data-act="nickname"><label>닉네임 바꾸기 <input maxlength="10" value="${ui.esc(m.nickname)}" required></label><button class="btn btn-sm" type="submit">바꾸기</button></form>
          <div class="mg">${m.banned ? '<button class="btn btn-sm" type="button" data-do="unban">정지 풀기</button>' : `<button class="btn btn-sm btn-danger" type="button" data-do="ban" ${me ? 'disabled' : ''}>이용 정지</button>`}
            <button class="btn btn-sm" type="button" data-do="reset_records">전적 모두 지우기</button>
            ${m.role === 'admin' ? `<button class="btn btn-sm" type="button" data-do="remove_admin" ${me ? 'disabled' : ''}>관리자 해제</button>` : '<button class="btn btn-sm" type="button" data-do="make_admin">관리자로 지정</button>'}
            ${m.role === 'maker' ? '<button class="btn btn-sm" type="button" data-do="remove_maker">메이커 해제</button>' : m.role === 'admin' ? '' : '<button class="btn btn-sm btn-sky" type="button" data-do="make_maker">🛠 메이커로 지정</button>'}</div>
          <p class="small">등급: 관리자 · 메이커 · 회원. 메이커는 아바타 작업실(주소 끝에 #avstudio)을 쓸 수 있어요. 이용 정지: 게임 기록 저장·댓글·채팅이 막혀요(게임은 할 수 있음). 비밀번호 초기화·계정 삭제는 Supabase 대시보드 Authentication에서 할 수 있어요.</p>
        </div></td></tr>`);
        const box = tr.nextElementSibling;
        const run = async (act, val, label) => {
          try { await Hub.adminMember(m.id, act, val); ui.toast(m.nickname + ' · ' + label); members(); }
          catch (err) { ui.toast(err.message); }
        };
        $$('form.mg', box).forEach(f => f.addEventListener('submit', ev => {
          ev.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return;
          if (f.dataset.act === 'points') run('points', parseInt(v, 10), '포인트 ' + (v > 0 ? '+' : '') + v + 'P');
          else run('nickname', v, '닉네임 변경');
        }));
        $$('[data-do]', box).forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.do, label = btn.textContent;
          if (['ban', 'reset_records', 'make_admin', 'remove_admin', 'make_maker', 'remove_maker'].includes(act) && btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = '한 번 더 누르면 ' + label; return; }
          run(act, null, label.replace('한 번 더 누르면 ', ''));
        }));
      });
    }

    /* ---------- v32: 반영여부 체크 (댓글·피드백·채팅) ----------
     * 학생 의견을 고쳐서 사이트에 반영했으면 체크. 서버 표의 resolved 열 (supabase/feedback_v32.sql) */
    function resBox(c, bare) {
      const box = `<input type="checkbox" data-res ${c.resolved ? 'checked' : ''} ${Hub.noResolved ? 'disabled' : ''} aria-label="반영여부">`;
      return bare ? `<label class="res-chk only">${box}</label>` : `<label class="res-chk" title="고쳐서 반영했으면 체크">${box} 반영여부</label>`;
    }
    const resNote = () => (Hub.noResolved ? '<p class="res-note">반영여부 체크를 쓰려면 Supabase SQL Editor 에서 <b>supabase/feedback_v32.sql</b> 을 한 번 실행해 주세요.</p>' : '');
    async function resToggle(e, kind, rowSel) {
      const box = e.target.closest('[data-res]'); if (!box) return;
      const row = box.closest(rowSel), id = isNaN(+row.dataset.id) ? row.dataset.id : +row.dataset.id;
      box.disabled = true;
      try { await Hub.setResolved(kind, id, box.checked); row.classList.toggle('is-resolved', box.checked); const cnt = $(kind.startsWith('chat') ? '#tCount' : '#cCount'); if (cnt) cnt.textContent = cnt.textContent.replace(/(반영|처리) \d+개/, '$1 ' + $$('[data-res]:checked', body).length + '개'); ui.toast(kind === 'chatbad' ? (box.checked ? '처리함으로 표시했어요.' : '처리 표시를 지웠어요.') : box.checked ? '반영됨으로 표시했어요.' : '반영 표시를 지웠어요.'); }
      catch (err) { box.checked = !box.checked; ui.toast(err.message); }
      box.disabled = false;
    }

    /* ---------- 댓글 · 피드백 ---------- */
    let cg = '', ck = '', cbad = false, copen = false;   // copen: 반영 안 된 것만 (v32)
    const gameOpts = sel => '<option value="">모든 게임</option>' + ui.games.map(g => `<option value="${g.id}" ${sel === g.id ? 'selected' : ''}>${ui.esc(g.name)}</option>`).join('');
    async function comments() {
      body.innerHTML = `
        <div class="panel">
          <div class="admin-tools">
            <label class="sr-only" for="cGame">게임</label><select id="cGame">${gameOpts(cg)}</select>
            <div class="mini-tabs">${[['', '전체'], ['comment', '댓글'], ['feedback', '피드백']].map(([k, n]) => `<button type="button" data-ck="${k}" aria-pressed="${ck === k}">${n}</button>`).join('')}</div>
            <label class="chk"><input type="checkbox" id="cBad" ${cbad ? 'checked' : ''}> 비속어 포함만</label>
            <label class="chk"><input type="checkbox" id="cOpen" ${copen ? 'checked' : ''}> 반영 안 된 것만</label>
            <span class="small" id="cCount"></span><button class="btn btn-sm" type="button" id="csvComments">CSV 내려받기</button>
          </div>
          <div id="cSummary"></div>
          <ul class="cm-list admin-cm" id="cRows"><li class="cm-empty">불러오는 중…</li></ul>
        </div>`;
      $('#cGame').addEventListener('change', e => { cg = e.target.value; comments(); });
      $$('[data-ck]', body).forEach(b => b.addEventListener('click', () => { ck = b.dataset.ck; comments(); }));
      $('#cBad').addEventListener('change', e => { cbad = e.target.checked; comments(); });
      $('#cOpen').addEventListener('change', e => { copen = e.target.checked; comments(); });
      let rows = await Hub.adminComments({ game: cg || null, kind: ck || null, limit: 500 }); if (!alive || tab !== 'comments') return;
      if (cbad) rows = rows.filter(c => F.has(c.body));
      if (copen) rows = rows.filter(c => !c.resolved);
      $('#cCount').textContent = rows.length + '개' + (Hub.noResolved ? '' : ` · 반영 ${rows.filter(c => c.resolved).length}개`);
      // 피드백 별점 요약
      const fb = rows.filter(c => c.kind === 'feedback'), rated = {};
      fb.filter(c => c.rating).forEach(c => { const r = rated[c.game_id] || (rated[c.game_id] = { n: 0, s: 0 }); r.n++; r.s += c.rating; });
      $('#cSummary').innerHTML = resNote() + (Object.keys(rated).length ? `<div class="rate-sum">${Object.entries(rated).map(([g, r]) => `<span><b>${ui.esc(ui.nameOf(g))}</b> ★ ${(r.s / r.n).toFixed(1)} <small>(${r.n}명)</small></span>`).join('')}</div>` : '');
      const el = $('#cRows');
      el.innerHTML = rows.map(c => `<li class="cm-item ${c.kind === 'feedback' ? 'is-fb' : ''} ${c.hidden ? 'is-hidden' : ''} ${c.resolved ? 'is-resolved' : ''}" data-id="${c.id}">
        ${ui.avCanvas(c.avatar, 2, 'bust', 'cm-av')}
        <div class="cm-main"><div class="cm-meta"><span class="cm-game">${ui.esc(ui.nameOf(c.game_id))}</span><b>${ui.esc(c.nickname)}</b><span class="small">@${ui.esc(c.username || '')}</span>${resBox(c)}
          ${c.kind === 'feedback' ? '<span class="cm-tag fb">피드백</span>' : ''}${c.hidden ? '<span class="cm-tag hid">숨김</span>' : ''}${c.rating ? `<span class="cm-stars">${'★'.repeat(c.rating)}${'☆'.repeat(5 - c.rating)}</span>` : ''}<time>${ui.ago(c.created_at)}</time></div>
          <p class="cm-body">${F.html(c.body, true)}</p></div>
        <div class="cm-act">${c.kind === 'comment' ? `<button class="link" type="button" data-hide="${c.hidden ? 0 : 1}">${c.hidden ? '보이기' : '숨기기'}</button>` : ''}<button class="link" type="button" data-del>지우기</button></div></li>`).join('') || '<li class="cm-empty">해당하는 글이 없어요.</li>';
      AV.paintAll(el);
      $('#csvComments').addEventListener('click', () => csv('댓글피드백', ['게임', '종류', '별점', '닉네임', '아이디', '반영여부', '내용', '숨김', '작성 시각'], rows.map(c => [ui.nameOf(c.game_id), c.kind === 'feedback' ? '피드백' : '댓글', c.rating || '', c.nickname, c.username, c.resolved ? 'O' : '', c.body, c.hidden ? 'O' : '', c.created_at])));
      el.addEventListener('change', e => resToggle(e, 'comments', 'li'));
      el.addEventListener('click', async e => {
        const li = e.target.closest('[data-id]'); if (!li) return;
        const id = isNaN(+li.dataset.id) ? li.dataset.id : +li.dataset.id, del = e.target.closest('[data-del]'), hide = e.target.closest('[data-hide]');
        try {
          if (del) { if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = '정말 지울까요?'; return; } await Hub.deleteComment(id); li.remove(); ui.toast('지웠어요.'); }
          else if (hide) { await Hub.setCommentHidden(id, hide.dataset.hide === '1'); comments(); }
        } catch (err) { ui.toast(err.message); }
      });
    }

    /* ---------- v35: 실시간 접속자 ----------
     * 위: 지금 접속한 사람 수(회원·손님), 게임 중인 사람 수, 게임별 인원
     * 아래: 지금 게임 화면에 있는 사람 중 사이트에 오래 접속해 있는 순서로 30명
     * 자료: 창마다 1분에 한 번 서버에 기록(js/presence.js → online_ping), 여기서는 15초마다 admin_online() 으로 다시 읽음 · 시간은 1초마다 갱신
     *       (실시간 연결을 쓰지 않아 무료 요금제 동시 연결 200개 제한과 상관없음. 대신 숫자가 최대 1~2분 늦을 수 있음) */
    let liveStop = null;
    const durTxt = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return h ? `${h}시간 ${m}분` : m ? `${m}분 ${String(ss).padStart(2, '0')}초` : `${ss}초`; };
    async function live() {
      if (liveStop) liveStop();
      body.innerHTML = `
        <div class="tiles admin-tiles live-tiles">
          <div class="tile"><span class="lbl">지금 접속</span><b class="num" id="lvNow">-</b><span class="small" id="lvSplit"></span></div>
          <div class="tile"><span class="lbl">게임 중</span><b class="num" id="lvPlay">-</b><span class="small" id="lvDev"></span></div>
          <div class="tile"><span class="lbl">열린 창</span><b class="num" id="lvTabs">-</b><span class="small">한 사람이 여러 창을 열면 1명으로 셈</span></div>
        </div>
        <div class="panel">
          <div class="live-head"><h3>지금 플레이 중 <small>접속 시간이 긴 사람부터 30명</small></h3><span class="small" id="lvAt"></span><button class="btn btn-sm" type="button" id="lvRefresh">새로고침</button></div>
          <div id="lvNote"></div>
          <div class="live-games" id="lvGames"></div>
          <div class="tbl-wrap"><table class="admin-tbl live-tbl"><thead><tr><th class="c">순위</th><th>닉네임</th><th>게임</th><th class="n">접속 시간</th><th class="n">이 게임에서</th><th class="c">기기</th></tr></thead><tbody id="lvRows"><tr><td colspan="6" class="empty">불러오는 중…</td></tr></tbody></table></div>
          <p class="small live-note">사이트를 연 창(손님 포함)이 1분마다 자동으로 알려 주고, 이 화면은 15초마다 새로 읽어요. 최근 2분 안에 소식이 있는 창만 세므로 숫자가 1~2분 늦을 수 있어요. 창을 닫으면 바로(늦어도 2분 안에) 빠져요.${Hub.mode === 'demo' ? ' (체험 모드: 이 브라우저의 다른 탭만 보여요)' : ''}</p>
        </div>`;
      let people = [], skew = 0, fetchedAt = 0, timer = 0;
      const group = rows => {
        const by = new Map();
        rows.forEach(x => {
          const st = Date.parse(x.started_at), gt = Date.parse(x.game_at);
          const k = x.user_id ? 'u:' + x.user_id : 'c:' + x.client_id, p = by.get(k) || { k, n: x.nickname, u: x.user_id, tabs: 0, t0: st, g: '', gt: 0, m: x.mobile, me: false };
          p.tabs++; p.t0 = Math.min(p.t0, st); p.me = p.me || (window.GoPresence && x.client_id === window.GoPresence.id());
          if (x.game && gt >= p.gt) { p.g = x.game; p.gt = gt; p.m = x.mobile; }
          by.set(k, p);
        });
        return [...by.values()];
      };
      const paint = () => {
        if (!alive || tab !== 'live' || !$('#lvRows')) return stop();
        const now = Date.now() + skew, members = people.filter(p => p.u).length, play = people.filter(p => p.g);
        $('#lvNow').textContent = people.length + '명';
        $('#lvSplit').textContent = `회원 ${members} · 손님 ${people.length - members}`;
        $('#lvPlay').textContent = play.length + '명';
        $('#lvDev').textContent = `PC ${play.filter(p => !p.m).length} · 휴대폰 ${play.filter(p => p.m).length}`;
        $('#lvTabs').textContent = people.reduce((a, p) => a + p.tabs, 0) + '개';
        if (fetchedAt) $('#lvAt').textContent = Math.round((Date.now() - fetchedAt) / 1000) + '초 전에 읽음';
        const per = {}; play.forEach(p => { per[p.g] = (per[p.g] || 0) + 1; });
        $('#lvGames').innerHTML = Object.entries(per).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<span class="lv-chip">${ui.esc(ui.nameOf(g))} <b>${n}</b></span>`).join('');
        const top = play.slice().sort((a, b) => a.t0 - b.t0).slice(0, 30);
        $('#lvRows').innerHTML = top.map((p, i) => `<tr class="${p.me ? 'is-me' : ''}"><td class="c">${i + 1}</td><td><b>${ui.esc(p.n || '?')}</b>${p.u ? '' : ' <span class="small">(손님)</span>'}${p.me ? ' <span class="small">(나)</span>' : ''}${p.tabs > 1 ? ` <span class="small">· 창 ${p.tabs}개</span>` : ''}</td><td><a href="#${ui.esc(p.g)}">${ui.esc(ui.nameOf(p.g))}</a></td><td class="n">${durTxt(now - p.t0)}</td><td class="n">${durTxt(now - p.gt)}</td><td class="c">${p.m ? '휴대폰' : 'PC'}</td></tr>`).join('')
          || '<tr><td colspan="6" class="empty">지금 게임 화면에 있는 사람이 없어요.</td></tr>';
      };
      async function load() {
        try {
          if (window.GoPresence) window.GoPresence.ping();   // 관리자 자신도 바로 기록
          const rows = await Hub.adminOnline(); if (!alive || tab !== 'live') return;
          fetchedAt = Date.now(); skew = rows.length && rows[0].server_now ? Date.parse(rows[0].server_now) - fetchedAt : 0;
          people = group(rows); $('#lvNote').innerHTML = ''; paint();
        } catch (e) { if ($('#lvNote')) $('#lvNote').innerHTML = `<p class="res-note">${ui.esc(e.message)}</p>`; }
      }
      const iv = setInterval(paint, 1000);
      timer = setInterval(load, 15000);
      function stop() { clearInterval(iv); clearInterval(timer); if (liveStop === stop) liveStop = null; }
      liveStop = stop;
      $('#lvRefresh').addEventListener('click', load);
      await load();
    }

    /* ---------- v33: 배너 (로그인하면 뜨는 작은 팝업, 한 개) ---------- */
    async function banner() {
      let b = null;
      try { b = await Hub.getBanner(); } catch (e) { /* 아래에서 안내 */ }
      if (!alive || tab !== 'banner') return;
      const cur = Object.assign({ enabled: false, title: '', body: '', image: null, link: '' }, b || {});
      body.innerHTML = `
        <div class="panel bn-admin">
          <h3>로그인 팝업 배너 <small>로그인하면 화면 위쪽에 작게 떠요 · 링크는 새 탭으로 열려요</small></h3>
          ${Hub.mode !== 'demo' && !b ? '<p class="res-note">아직 저장된 배너가 없어요. 처음 저장이 안 되면 Supabase SQL Editor 에서 <b>supabase/banner_v33.sql</b> 을 한 번 실행해 주세요.</p>' : ''}
          <div class="bn-form">
            <label class="chk bn-on"><input type="checkbox" id="bnOn" ${cur.enabled ? 'checked' : ''}> <b>배너 켜기</b> <span class="small">(끄면 아무에게도 안 보여요)</span></label>
            <label>제목 <span class="small">(40자)</span><input id="bnTitle" maxlength="40" value="${ui.esc(cur.title)}" placeholder="예) 11월 게임 대회 안내"></label>
            <label>내용 <span class="small">(200자, 줄바꿈 가능)</span><textarea id="bnBody" maxlength="200" rows="3" placeholder="예) 11월 15일까지 퍼즐512 랭킹 대전 1등에게 상품!">${ui.esc(cur.body)}</textarea></label>
            <label>링크 주소 <span class="small">(누르면 새 탭으로 열림 · 비워 두면 링크 없음)</span><input id="bnLink" maxlength="500" value="${ui.esc(cur.link || '')}" placeholder="https://..."></label>
            <div class="bn-imgrow">
              <span>그림 <span class="small">(선택 · 큰 그림은 가로 600 크기로 자동으로 줄여요)</span></span>
              <div class="row"><input type="file" id="bnFile" accept="image/png,image/jpeg,image/webp,image/gif"><button class="btn btn-sm" type="button" id="bnImgDel" ${cur.image ? '' : 'hidden'}>그림 빼기</button></div>
              <img id="bnImgPrev" class="bn-imgprev" alt="" ${cur.image ? `src="${ui.esc(cur.image)}"` : 'hidden'}>
            </div>
            <div class="row bn-btns"><button class="btn" type="button" id="bnPreview">팝업 미리보기</button><button class="btn btn-primary" type="button" id="bnSave">저장</button><span class="small" id="bnState">${b && b.updated_at ? '마지막 저장: ' + day(b.updated_at) + ' ' + new Date(b.updated_at).toTimeString().slice(0, 5) : ''}</span></div>
          </div>
          <ul class="ult-rules small">
            <li>회원이 <b>로그인하면 한 번</b> 떠요. 같은 창에서는 다시 안 뜨고, 로그아웃 후 다시 로그인하면 또 떠요.</li>
            <li>'오늘 하루 보지 않기'를 누른 사람은 그날 안 떠요. 배너를 <b>저장하면(내용을 바꾸면) 다시 떠요.</b></li>
            <li>그림은 이 사이트 서버(Supabase)에 함께 저장돼요. 학생 얼굴·실명이 나온 그림은 넣지 마세요.</li>
          </ul>
        </div>`;
      let img = cur.image || null;
      const prev = $('#bnImgPrev'), del = $('#bnImgDel');
      const form = () => ({ enabled: $('#bnOn').checked, title: $('#bnTitle').value, body: $('#bnBody').value, link: $('#bnLink').value.trim(), image: img });
      $('#bnFile').addEventListener('change', async e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        try { img = await shrink(f); prev.src = img; prev.hidden = false; del.hidden = false; ui.toast('그림을 넣었어요. 저장을 눌러야 반영돼요.'); }
        catch (err) { ui.toast(err.message); }
        e.target.value = '';
      });
      del.addEventListener('click', () => { img = null; prev.hidden = true; prev.removeAttribute('src'); del.hidden = true; });
      $('#bnPreview').addEventListener('click', () => window.GoBanner.show(Object.assign(form(), { updated_at: 'preview' }), { preview: true }));
      $('#bnSave').addEventListener('click', async e => {
        const btn = e.currentTarget; btn.disabled = true;
        try { const saved = await Hub.saveBanner(form()); $('#bnState').textContent = '저장했어요 · ' + (saved.enabled ? '켜짐 (다음 로그인부터 떠요)' : '꺼짐'); ui.toast('배너를 저장했어요.'); }
        catch (err) { ui.toast(err.message); }
        btn.disabled = false;
      });
    }
    // 그림을 가로 600 이하 JPEG(투명 PNG 는 PNG)로 줄여 data URL 로
    function shrink(file) {
      return new Promise((ok, bad) => {
        if (!/^image\//.test(file.type)) return bad(new Error('그림 파일만 넣을 수 있어요.'));
        const r = new FileReader();
        r.onerror = () => bad(new Error('그림을 읽지 못했어요.'));
        r.onload = () => {
          const im = new Image();
          im.onerror = () => bad(new Error('그림을 열지 못했어요.'));
          im.onload = () => {
            const k = Math.min(1, 600 / im.width, 600 / im.height), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d'); g.fillStyle = '#fff'; if (file.type !== 'image/png') g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
            let out = file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
            if (out.length > Hub.BANNER_IMG_MAX) out = c.toDataURL('image/jpeg', 0.7);
            if (out.length > Hub.BANNER_IMG_MAX) return bad(new Error('그림이 너무 커요. 더 작은 그림을 넣어 주세요.'));
            ok(out);
          };
          im.src = r.result;
        };
        r.readAsDataURL(file);
      });
    }

    /* ---------- 채팅 기록 ----------
     * v293 선생님 12/6: 채팅은 2시간 뒤 서버에서 지워짐. 비속어가 들어간 채팅은 보낸 순간 '비속어 보관함'(chat_flagged)에 복사돼 계속 남음 */
    let tg = '', tbad = false, tmode = 'recent';
    async function chat() {
      const kept = tmode === 'kept', kind = kept ? 'chatbad' : 'chat';
      body.innerHTML = `
        <div class="panel">
          <div class="admin-tools">
            <label class="sr-only" for="tMode">보기</label><select id="tMode"><option value="recent" ${kept ? '' : 'selected'}>최근 2시간 대화</option><option value="kept" ${kept ? 'selected' : ''}>비속어 보관함 (지워지지 않음)</option></select>
            <label class="sr-only" for="tGame">게임</label><select id="tGame">${gameOpts(tg)}</select>
            ${kept ? '' : `<label class="chk"><input type="checkbox" id="tBad" ${tbad ? 'checked' : ''}> 비속어 포함만</label>`}
            <span class="small" id="tCount"></span><span class="small">${kept ? '욕·비속어가 들어간 채팅은 보낸 순간 여기에 따로 남아요. 관리자만 볼 수 있어요.' : '채팅은 2시간이 지나면 자동으로 지워져요. 비속어 채팅은 \'비속어 보관함\'에 남아요.'}</span>
          </div>
          <div id="tNote"></div>
          <div class="tbl-wrap"><table class="admin-tbl"><thead><tr><th>시각</th><th>게임</th><th>보낸 사람</th><th class="c">${kept ? '처리함' : '반영여부'}</th><th>내용 (원문)</th><th></th></tr></thead><tbody id="tRows"><tr><td colspan="6" class="empty">불러오는 중…</td></tr></tbody></table></div>
        </div>`;
      $('#tMode').addEventListener('change', e => { tmode = e.target.value; chat(); });
      $('#tGame').addEventListener('change', e => { tg = e.target.value; chat(); });
      if (!kept) $('#tBad').addEventListener('change', e => { tbad = e.target.checked; chat(); });
      let rows;
      try { rows = kept ? await Hub.adminChatFlagged({ game: tg || null, limit: 500 }) : await Hub.adminChat({ game: tg || null, limit: 500 }); }
      catch (err) { if (alive && tab === 'chat') $('#tRows').innerHTML = `<tr><td colspan="6" class="empty">${ui.esc(err.message)}</td></tr>`; return; }
      if (!alive || tab !== 'chat') return;
      if (tbad && !kept) rows = rows.filter(m => F.has(m.body));
      const noRes = kept ? false : Hub.noResolved;
      $('#tCount').textContent = rows.length + '개' + (noRes ? '' : ` · ${kept ? '처리' : '반영'} ${rows.filter(m => m.resolved).length}개`);
      const tn = $('#tNote'); if (tn) tn.innerHTML = kept ? '' : resNote();
      const box = m => kept ? `<label class="res-chk only"><input type="checkbox" data-res ${m.resolved ? 'checked' : ''} aria-label="처리함"></label>` : resBox(m, true);
      const el = $('#tRows');
      el.innerHTML = rows.map(m => `<tr data-id="${m.id}" class="${m.resolved ? 'is-resolved' : ''}"><td>${day(m.created_at)} ${new Date(m.created_at).toTimeString().slice(0, 5)}</td><td>${ui.esc(ui.nameOf(m.game_id))}</td><td><b>${ui.esc(m.nickname || '(지워진 계정)')}</b> <span class="small">@${ui.esc(m.username || '')}</span></td><td class="c">${box(m)}</td><td>${F.html(m.body, true)}</td><td><button class="link" type="button" data-del>지우기</button></td></tr>`).join('') || `<tr><td colspan="6" class="empty">${kept ? '보관된 비속어 채팅이 없어요.' : '최근 2시간 동안 대화가 없어요.'}</td></tr>`;
      el.addEventListener('change', e => resToggle(e, kind, 'tr'));
      el.addEventListener('click', async e => {
        const del = e.target.closest('[data-del]'); if (!del) return;
        const tr = del.closest('tr'), id = isNaN(+tr.dataset.id) ? tr.dataset.id : +tr.dataset.id;
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = '정말 지울까요?'; return; }
        try { await (kept ? Hub.adminDeleteFlagged(id) : Hub.adminDeleteChat(id)); tr.remove(); } catch (err) { ui.toast(err.message); }
      });
    }

    /* v75 시즌 1위: 시즌(매월 1일 0시, 한국 시간)마다 게임별 1위. 지난 시즌 = 서버가 정산한 기록(+50P·쪽지), 이번 시즌 = 지금 1위(진행 중)
     * RPG·Ultimate 는 빠짐(선생님이 따로 정함). 관리자·정지 계정은 지급에서 빠짐 */
    let sk = '';
    async function season() {
      const S = window.GoSettings, list = Hub.seasonList(), cur = list[list.length - 1];
      if (!sk) sk = list.length > 1 ? list[list.length - 2].key : cur.key;
      const games = S.list().filter(g => !Hub.SEASON_SKIP.includes(g.rankId || g.id));
      const sText = (g, v) => g.seasonWins ? v + '승' : g.scoreText ? g.scoreText(v) : ui.fmt(v);
      const sel = list.slice().reverse().map(s => `<option value="${s.key}"${s.key === sk ? ' selected' : ''}>${s.year}년 ${s.month}월${s.current ? ' (진행 중)' : ''}</option>`).join('');
      body.innerHTML = `
        <div class="panel">
          <h2>시즌 1위</h2>
          <p class="small">시즌은 <b>매월 1일 0시(한국 시간)</b>에 새로 시작해요. 시즌이 끝나면 게임마다 <b>1위에게 +${Hub.SEASON_POINTS}P</b>를 주고, 그 학생이 들어오면 <b>쪽지</b>가 떠요. (누군가 로그인하면 자동 정산 · 두 번 주지 않음)<br>
          빠지는 게임: <b>skillcom RPG · 퍼즐512 랭킹 대전</b> (따로 정하기). 관리자·정지 계정은 1위에서 빠져요. Skillcom Fight 는 <b>그 달 승리 수</b>, 같은 기록이면 <b>먼저 낸 사람</b>이 1위예요.</p>
          <div class="admin-tools">
            <label class="sr-only" for="sSeason">시즌</label><select id="sSeason">${sel}</select>
            <span class="small" id="sInfo"></span><button class="btn btn-sm" type="button" id="csvSeason">CSV 내려받기</button>
          </div>
          <div class="tbl-wrap"><table class="admin-tbl"><thead><tr><th>게임</th><th>1위</th><th class="n">기록</th><th class="c">포인트</th><th class="c">쪽지</th></tr></thead><tbody id="sRows"><tr><td colspan="5" class="empty">불러오는 중…</td></tr></tbody></table></div>
        </div>`;
      $('#sSeason').addEventListener('change', e => { sk = e.target.value; season(); });
      const s = list.find(x => x.key === sk) || cur;
      let rows;
      if (s.current) {
        const tops = await Promise.all(games.map(g => Hub.seasonTop(g.id).catch(() => null)));
        if (!alive || tab !== 'season') return;
        rows = games.map((g, i) => ({ g, w: tops[i] ? { nickname: tops[i].nickname, username: '', score: tops[i].score } : null }));
        $('#sInfo').innerHTML = `<span class="res quit">진행 중</span> 지금 1위예요. ${s.month}월이 끝나면 정산돼요.`;
      } else {
        await Hub.seasonSettle().catch(() => 0);
        const [aw, at] = await Promise.all([Hub.adminSeasonAwards(s.key), Hub.seasonSettledAt(s.key).catch(() => null)]);
        if (!alive || tab !== 'season') return;
        rows = games.map(g => { const a = aw.find(x => x.game_id === (g.rankId || g.id)); return { g, w: a || null }; });
        $('#sInfo').innerHTML = at ? `<span class="res win">정산 완료</span> ${day(at)} · ${aw.length}개 게임 1위에게 +${Hub.SEASON_POINTS}P씩` : '<span class="res lose">아직 정산 안 됨</span>';
      }
      const won = rows.filter(r => r.w).length;
      $('#sRows').innerHTML = rows.map(({ g, w }) => `<tr><td>${ui.esc(g.name)}</td><td>${w ? `<b>${ui.esc(w.nickname)}</b>${w.username ? ` <span class="small">@${ui.esc(w.username)}</span>` : ''}` : '<span class="sn-none">기록 없음</span>'}</td><td class="n">${w ? ui.esc(sText(g, w.score)) : '-'}</td><td class="c">${!w ? '-' : s.current ? '<span class="small">정산 전</span>' : `<span class="res win">+${w.points}P</span>`}</td><td class="c">${!w || s.current ? '-' : w.notified ? '<span class="res win">읽음</span>' : '<span class="res quit">안 읽음</span>'}</td></tr>`).join('') + (won ? '' : '');
      $('#csvSeason').addEventListener('click', () => csv('시즌1위_' + s.key, ['시즌', '게임', '1위', '아이디', '기록', '포인트', '쪽지'], rows.map(({ g, w }) => [s.key, g.name, w ? w.nickname : '', w ? w.username : '', w ? sText(g, w.score) : '', w && !s.current ? w.points : '', w && !s.current ? (w.notified ? '읽음' : '안 읽음') : ''])));
    }

    /* v68 무단 이탈: 온라인 대결 시작 5초 안에 나가거나 기권한 기록 (판은 무효 처리됨). 플레이어에게는 안 보이고 관리자만 봄 */
    let qg = '';
    async function quits() {
      body.innerHTML = `
        <div class="panel">
          <h2>무단 이탈 기록</h2>
          <p class="small">온라인 대결에서 <b>시작 ${Hub.QUIT_SEC || 5}초 안에</b> 나가거나 기권한 기록이에요. 그 판은 <b>무효</b>(승리·패배·무승부·포인트 없음)로 끝나요. 플레이어에게는 보이지 않고 관리자만 볼 수 있어요.</p>
          <div class="admin-tools">
            <label class="sr-only" for="qGame">게임</label><select id="qGame">${gameOpts(qg)}</select>
            <span class="small" id="qCount"></span><button class="btn btn-sm" type="button" id="csvQuits">CSV 내려받기</button>
          </div>
          <div id="qTop"></div>
          <div class="tbl-wrap"><table class="admin-tbl"><thead><tr><th>시각</th><th>게임</th><th>나간 사람</th><th class="c">방법</th><th class="n">시작 후</th><th>남긴 사람</th><th></th></tr></thead><tbody id="qRows"><tr><td colspan="7" class="empty">불러오는 중…</td></tr></tbody></table></div>
        </div>`;
      $('#qGame').addEventListener('change', e => { qg = e.target.value; quits(); });
      const rows = await Hub.adminQuits({ game: qg || null, limit: 500 }); if (!alive || tab !== 'quits') return;
      $('#qCount').textContent = rows.length + '건';
      // 많이 나간 사람 (회원 아이디 기준, 손님은 닉네임)
      const per = {}; rows.forEach(r => { const k = r.quitter || 'g:' + r.q_nick; (per[k] || (per[k] = { n: 0, nick: r.q_nick, user: r.q_user, member: !!r.quitter })).n++; });
      const top = Object.values(per).sort((a, b) => b.n - a.n).slice(0, 10);
      $('#qTop').innerHTML = top.length ? `<div class="rate-sum">${top.map(p => `<span><b>${ui.esc(p.nick)}</b>${p.user ? ` <small>@${ui.esc(p.user)}</small>` : p.member ? '' : ' <small>(손님)</small>'} · <b class="quit-n">${p.n}회</b></span>`).join('')}</div>` : '';
      const el = $('#qRows');
      el.innerHTML = rows.map(r => `<tr data-id="${r.id}"><td>${day(r.created_at)} ${new Date(r.created_at).toTimeString().slice(0, 5)}</td><td>${ui.esc(ui.nameOf(r.game_id))}</td><td><b>${ui.esc(r.q_nick)}</b> ${r.q_user ? `<span class="small">@${ui.esc(r.q_user)}</span>` : r.quitter ? '' : '<span class="small">(손님)</span>'}</td><td class="c">${r.kind === 'resign' ? '<span class="res lose">기권</span>' : '<span class="res quit">나감</span>'}</td><td class="n">${(+r.sec).toFixed(1)}초</td><td>${ui.esc(r.r_nick)} <span class="small">@${ui.esc(r.r_user || '')}</span></td><td><button class="link" type="button" data-del>지우기</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">무단 이탈 기록이 없어요.</td></tr>';
      el.addEventListener('click', async e => {
        const del = e.target.closest('[data-del]'); if (!del) return;
        const tr = del.closest('tr'), id = isNaN(+tr.dataset.id) ? tr.dataset.id : +tr.dataset.id;
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = '정말 지울까요?'; return; }
        try { await Hub.adminDeleteQuit(id); tr.remove(); } catch (err) { ui.toast(err.message); }
      });
      $('#csvQuits').addEventListener('click', () => csv('무단이탈', ['시각', '게임', '나간 사람', '아이디', '방법', '시작 후(초)', '남긴 사람', '남긴 사람 아이디'], rows.map(r => [r.created_at, ui.nameOf(r.game_id), r.q_nick, r.q_user, r.kind === 'resign' ? '기권' : '나감', r.sec, r.r_nick, r.r_user])));
    }

    show();
    return () => { alive = false; if (liveStop) liveStop(); };
  }

  window.GoAdmin = { render };
})();
