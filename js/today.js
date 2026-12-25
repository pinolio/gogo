/*
 * GoToday — 첫 화면 「오늘 할 일」 칸 (v429, 선생님 2026-12-25 카드 「하루 3번 도전으로 만들기」)
 *  - 오늘의 닷지 · 오늘의 타자: 한국 날짜로 정한 순서로 총알·낱말이 나와 그날은 모두 같음. 하루 3번, 가장 좋은 기록으로 순위.
 *      기록은 보통 판처럼 play_records 에 남고 extra 에 { daily: '2026-12-25', try: 1~3, dv: 견주는 값(닷지 = 버틴 시간×100 · 타자 = 점수) } 를 더함.
 *  - 이번 주 도장: 아무 게임이나 한 판 하면 그날 도장. 월~일 가운데 3일이면 10포인트 (서버 stamp_week(), supabase/weekly_stamp_v429.sql)
 *  - 도전은 「도전하기」로 들어왔을 때만 켜짐(on). 게임 목록에서 들어오면 늘 하던 보통 판(연습).
 */
(function () {
  'use strict';
  const TRY = 3, KEY = 'gogo.today', SITE = 'https://pinolio.github.io/gogo/';
  const GAME = {
    dodge: { name: '오늘의 닷지', info: '모두 같은 총알이 나와요.', unit: v => (v / 100).toFixed(2) + '초' },
    typing: { name: '오늘의 타자', info: '모두 같은 낱말이 나와요.', unit: v => Number(v).toLocaleString('ko-KR') + '점' }
  };
  const WD = ['월', '화', '수', '목', '금', '토', '일'];
  const Hub = () => window.GameHub, uid = () => (Hub() && Hub().user ? Hub().user.id : 'guest');
  const kst = t => new Date((t == null ? Date.now() : t) + 9 * 3600e3);
  const day = () => kst().toISOString().slice(0, 10);
  const label = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
  const monday = d => { const t = Date.parse(d + 'T00:00:00Z'), w = (new Date(t).getUTCDay() + 6) % 7; return t - w * 86400e3; };
  const weekDays = d => WD.map((_, i) => new Date(monday(d) + i * 86400e3).toISOString().slice(0, 10));

  /* 날짜 + 게임 + 몇 번째 → 늘 같은 무작위 수 */
  function rng(s) {
    let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* 이 기기에 적어 두는 것: 오늘 몇 번 시작했는지(중간에 나가도 한 번) · 가장 좋은 기록 */
  let mem = null;
  function local() {
    const d = day();
    try { mem = JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) { /* 저장을 못 쓰는 기기 = 이 화면에서만 기억 */ }
    if (!mem || mem.d !== d || !mem.u) mem = { d, u: {} };
    const u = mem.u[uid()] = mem.u[uid()] || {};
    return g => (u[g] = u[g] || { n: 0, best: 0 });
  }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* noop */ } };

  const srv = {};   // 서버의 오늘 기록: srv.dodge = { d, per: { 회원: { n, best } } }
  async function load(g) {
    const d = day(), rows = await Hub().dailyRows(g, d), per = {};
    rows.forEach(r => { const p = per[r.user_id] = per[r.user_id] || { n: 0, best: 0 }; if (++p.n <= TRY) p.best = Math.max(p.best, +r.dv || 0); });
    srv[g] = { d, per };
  }
  const mine = g => { const s = srv[g]; return (s && s.d === day() && s.per[uid()]) || { n: 0, best: 0 }; };
  const used = g => Math.min(TRY, Math.max(local()(g).n, mine(g).n));
  const best = g => Math.max(local()(g).best, mine(g).best);
  function rank(g) {   // 로그인한 학생끼리만
    const s = srv[g], b = mine(g).best; if (!s || s.d !== day() || !b) return null;
    const all = Object.values(s.per).filter(p => p.best > 0);
    return { pos: all.filter(p => p.best > b).length + 1, of: all.length };
  }

  const T = {
    TRY, on: null, run: null,
    left: g => TRY - used(g),
    route(h) { if (T.on && T.on !== h) { T.on = null; T.run = null; } },
    /* 게임이 시작할 때 부름. null = 보통 판 · false = 오늘 도전을 다 씀 */
    begin(g) {
      T.run = null;
      if (T.on !== g) return null;
      if (T.left(g) <= 0) return false;
      const d = day(), n = used(g) + 1; local()(g).n = n; keep();
      return (T.run = { g, day: d, n, dv: 0, rng: i => rng(d + '|' + g + '|' + i), extra(v) { this.dv = Math.max(0, Math.round(v)); if (d === day()) { const m = local()(g); m.best = Math.max(m.best, this.dv); keep(); } return { daily: d, try: n, dv: this.dv }; } });
    },
    async saved(g) { try { await load(g); } catch (e) { /* 순위만 못 보여 줌 */ } },

    readyHTML(g, at) {
      const G = GAME[g], b = best(g), n = T.left(g);
      return `<div class="ov-box td-ov"><div class="td-ov-h">${label(day())} ${G.name}</div><div class="td-ov-b">
        <p>${G.info}<br>하루 ${TRY}번 도전하고, 가장 좋은 기록으로 순위를 정해요.</p>
        ${tries(g)}${b ? `<p>오늘 내 기록 <b class="td-red">${G.unit(b)}</b></p>` : ''}
        ${n > 0 ? `<button class="td-btn" type="button" ${at}>도전하기</button>` : '<p><b>오늘 도전을 다 했어요. 내일 또 만나요!</b></p>'}
        <a class="td-btn td-w2" href="#home">첫 화면</a>
        ${Hub().user ? '' : '<p class="td-small">로그인하면 순위에 올라가요</p>'}</div></div>`;
    },
    /* save = { status } (app.js 의 저장 상태와 같은 말) · saveAt = 손님이 로그인하고 저장하는 버튼의 속성 */
    overHTML(g, save, againAt, saveAt) {
      const G = GAME[g], r = T.run || { day: day(), dv: 0 }, s = (save || {}).status, n = T.left(g), k = rank(g), top = r.dv > 0 && r.dv >= best(g);
      const rk = s === 'guest' ? '로그인 필요' : k ? `${k.of}명 중 ${k.pos}위` : s === 'saving' ? '세는 중' : '아직 없음';
      return `<div class="ov-box td-ov"><div class="td-ov-h">${label(r.day)} ${G.name}</div><div class="td-ov-b">
        <div class="td-big">${G.unit(r.dv)}</div>
        <p>${top ? '오늘 가장 좋은 기록이에요!' : best(g) ? `오늘 내 최고 기록 <b>${G.unit(best(g))}</b>` : '아직 점수가 없어요. 천천히 다시 해 봐요!'}</p>
        <div class="td-two"><div>오늘 순위<b>${rk}</b></div><div>남은 도전<b>${n}번</b></div></div>
        ${s === 'error' ? `<p class="td-red">${esc(save.msg)}</p>` : s === 'queued' || (save && save.queued) ? '<p>지금은 오프라인이에요. 연결되면 저장돼요.</p>' : ''}
        <div class="td-two">${s === 'guest' ? `<button class="td-btn" type="button" ${saveAt}>로그인하기</button>` : n > 0 ? `<button class="td-btn" type="button" ${againAt}>한 번 더</button>` : '<a class="td-btn" href="#home">첫 화면</a>'}
        <button class="td-btn td-w2" type="button" data-td-copy="${g}">결과 복사</button></div>
        ${s === 'guest' && n > 0 ? `<button class="td-btn td-w2" type="button" ${againAt}>저장하지 않고 한 번 더</button>` : ''}
        ${n > 0 ? '<a class="td-link" href="#home">첫 화면으로</a>' : '<p class="td-small">내일 새로운 도전이 나와요</p>'}</div></div>`;
    },

    /* 첫 화면 칸 */
    homeHTML() { return `<section class="td" id="todayBox" aria-labelledby="todayT">${inner()}</section>`; },
    async mount(ui) {
      toast = (ui && ui.toast) || toast;
      paint();
      const who = uid();
      await Promise.all([load('dodge').catch(() => {}), load('typing').catch(() => {}), T.stamp().catch(() => {})]);
      if (who === uid()) paint();
    },
    /* 도장 확인: 오늘 한 판이라도 했으면 서버가 찍고, 3일이 되면 10포인트를 한 번 줌 */
    async stamp() {
      if (!Hub().user) { week = null; return; }
      const who = uid(), r = await Hub().stampWeek(weekDays(day()));
      if (who !== uid()) return;
      week = Object.assign({ who, d: day() }, r);
      if (r.paid > 0) toast(`도장 3개 완성! ${r.paid}포인트를 받았어요.`);
      paint();
    }
  };
  let toast = () => {}, week = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const tries = g => { const u = used(g); return `<div class="td-t" role="img" aria-label="${TRY}번 가운데 ${u}번 도전했어요">${Array.from({ length: TRY }, (_, i) => `<i class="${i < u ? 'on' : ''}"></i>`).join('')}<span>${u < TRY ? `${TRY - u}번 남았어요` : '오늘 도전 끝'}</span></div>`; };

  function card(g) {
    const G = GAME[g], b = best(g), k = rank(g);
    return `<div class="td-c"><div class="td-p" style="background-image:url('img/thumbs/${g}.jpg?v=206')"></div><div class="td-b"><h3>${G.name}</h3>
      <p>${G.info}<br>${b ? `내 기록 <b>${G.unit(b)}</b>${k ? ` · ${k.of}명 중 ${k.pos}위` : ''}` : used(g) ? '아직 남은 기록이 없어요.' : '아직 도전하지 않았어요.'}</p>${tries(g)}
      ${T.left(g) > 0 ? `<a class="td-btn" href="#${g}" data-td-go="${g}">도전하기</a>` : `<span class="td-btn td-done">내일 또 만나요</span>`}</div></div>`;
  }
  function stampCard() {
    const d = day(), w = week && week.who === uid() && week.d === d ? week : null, days = w ? w.days : [], n = days.length, today = days.includes(d);
    const msg = !Hub().user ? '로그인하면 도장을 모을 수 있어요' : !w ? '도장을 불러오는 중이에요' : n >= 3 ? (w.done ? '도장 완성! 10포인트를 받았어요' : '도장 3개 완성!') : `도장 ${n}개 · ${3 - n === 1 ? '하루만' : 3 - n + '일'} 더 오면 10포인트`;
    return `<div class="td-c td-s"><div class="td-b"><h3>이번 주 도장</h3><p>아무 게임이나 한 판 하면 찍혀요. 일주일에 3일이면 완성!</p>
      <div class="td-wk">${weekDays(d).map((x, i) => `<div class="${x === d ? 'now' : ''}">${WD[i]}<i class="${days.includes(x) ? 'on' : ''}" role="img" aria-label="${days.includes(x) ? '도장 있음' : '도장 없음'}">${days.includes(x) ? '✓' : ''}</i></div>`).join('')}</div>
      <div class="td-m">${msg}</div>
      ${today ? '<span class="td-btn td-done">오늘 도장을 찍었어요</span>' : '<button class="td-btn" type="button" data-td-games>한 판 하고 도장 받기</button>'}</div></div>`;
  }
  const inner = () => { const d = day(); return `<div class="td-h"><h2 id="todayT">오늘 할 일</h2><span>${label(d)} ${WD[(kst().getUTCDay() + 6) % 7]}요일 · 밤 12시에 새로 바뀌어요</span></div><div class="td-g">${card('dodge')}${card('typing')}${stampCard()}</div>`; };
  let shown = '';
  function paint() { const el = document.getElementById('todayBox'); if (!el) return; const h = inner(); if (h === shown && el.childElementCount) return; shown = h; el.innerHTML = h; }

  document.addEventListener('click', async e => {
    const go = e.target.closest('[data-td-go]'); if (go) { T.on = go.dataset.tdGo; return; }   // 이어서 주소가 바뀌며 게임 화면으로
    if (e.target.closest('[data-td-games]')) { const g = document.getElementById('gamesTitle'); if (g) g.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
    const c = e.target.closest('[data-td-copy]'); if (!c || !T.run) return;
    const g = c.dataset.tdCopy, k = rank(g), txt = `${label(T.run.day)} ${GAME[g].name} ${GAME[g].unit(best(g))}${k ? ` · ${k.of}명 중 ${k.pos}위` : ''}\n${SITE}`;
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (er) {   // 클립보드를 막은 기기
      const t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } t.remove(); c.focus();
    }
    toast(ok ? '결과를 복사했어요. 친구에게 붙여넣어 보세요!' : '이 기기에서는 복사할 수 없어요.');
  });
  // 날짜가 바뀌면 새로 그림 · RPG 처럼 오래 하는 게임은 4분마다 오늘 도장을 확인
  let was = day();
  setInterval(() => {
    if (was !== day()) { was = day(); if (document.getElementById('todayBox')) T.mount(); return; }
  }, 30e3);
  setInterval(() => { if (document.hidden || !Hub() || !Hub().user) return; if (week && week.who === uid() && week.d === day() && week.days.includes(day())) return; T.stamp().catch(() => {}); }, 240e3);
  window.GoToday = T;
})();
