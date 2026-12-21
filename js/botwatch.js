/*
 * gogo?gogo! — AI 자동 플레이 의심 신호 기록 (GoBotWatch) · 2026-12-21 선생님 요청
 *  - 선생님: "AI로 플레이하는 사람들을 찾기 위해서 … 의심이 되면 제재하기보다 나한테 카톡으로 어떤 상황인지 보내줘"
 *  - 이 파일은 **재기만 함** (막거나 벌주지 않음 · 화면에 아무것도 안 띄움). 점수 계산·카톡은 서버가 함
 *      서버: supabase/botwatch_kakao.sql (bot_report · bot_check 1분마다) + supabase/functions/kakao-alert (카톡)
 *  - 로그인한 학생만, 2분마다 한 번 bot_report(창 번호, 신호, 지금 게임) 를 보냄 (창 번호 = presence.js 의 GoPresence.id())
 *  - 재는 것 (사람 입력 = isTrusted 인 키·클릭만)
 *     wd   : 자동 조종 브라우저 표시 navigator.webdriver (1/0)
 *     hk   : 창이 숨겨졌거나(다른 탭) 다른 창을 보고 있는데(포커스 없음) 들어온 키 입력 수 — 사람 손으로는 거의 불가능
 *     cv   : 최근 입력 80번의 간격 흩어짐 (표준편차 ÷ 평균) — 사람은 보통 0.4 이상, 프로그램은 0.12 아래
 *            · 키를 꾹 눌러 생기는 자동 반복(e.repeat)은 뺌 · 3초 넘게 쉰 간격은 뺌
 *     cvn  : cv 를 잰 간격 수
 *     hcv  : 키를 누르고 있던 길이의 흩어짐 (최근 80번) · hcvn = 그 수
 *     tp   : 마우스를 움직이지 않았는데 다른 곳을 누른 클릭 수 (최근 60번 클릭 중 · 마우스만, 터치는 뺌) · tpn = 마우스 클릭 수
 *     st   : 쉬지 않고 한 시간(분) — 5분 넘게 입력이 없으면 새로 셈
 *  - 신호가 하나도 없고(st 도 60분 아래) 바뀐 것이 없으면 보내지 않음 → 서버 부담 적음
 */
(function () {
  'use strict';
  const Hub = window.GameHub;
  if (!Hub) return;
  const REPORT_MS = 120000, GAP_MS = 3000, BREAK_MS = 5 * 60000, KEEP = 80;

  const S = {
    wd: (() => { try { return navigator.webdriver === true ? 1 : 0; } catch (e) { return 0; } })(),
    hk: 0,
    gaps: [], lastIn: 0,          // 입력 사이 간격
    holds: [], down: {},          // 키 누른 길이
    clicks: [], lastMove: 0, lx: -1, ly: -1,   // 클릭: [순간이동이었나]
    streakStart: 0, lastAct: 0    // 쉬지 않고 한 시간
  };
  const push = (a, v) => { a.push(v); if (a.length > KEEP) a.shift(); };

  function onInput(now) {
    if (S.lastIn) { const g = now - S.lastIn; if (g > 15 && g < GAP_MS) push(S.gaps, g); }
    S.lastIn = now;
    if (!S.lastAct || now - S.lastAct > BREAK_MS) S.streakStart = now;
    S.lastAct = now;
  }
  function hiddenNow() {
    try { return document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus()); } catch (e) { return false; }
  }

  window.addEventListener('keydown', e => {
    if (!e.isTrusted || e.repeat) return;
    const now = performance.now();
    if (hiddenNow()) S.hk++;
    if (!(e.code in S.down)) S.down[e.code] = now;
    onInput(now);
  }, true);
  window.addEventListener('keyup', e => {
    if (!e.isTrusted) return;
    const t0 = S.down[e.code]; delete S.down[e.code];
    if (t0 != null) { const h = performance.now() - t0; if (h > 0 && h < 2000) push(S.holds, h); }
  }, true);
  window.addEventListener('pointermove', e => {
    if (!e.isTrusted || e.pointerType !== 'mouse') return;
    S.lastMove = performance.now(); S.lx = e.clientX; S.ly = e.clientY;
  }, { capture: true, passive: true });
  window.addEventListener('pointerdown', e => {
    if (!e.isTrusted) return;
    const now = performance.now();
    if (e.pointerType === 'mouse') {
      // 1초 안에 마우스 움직임이 없었는데 지난 위치에서 30px 넘게 떨어진 곳을 누름 = 순간이동 클릭
      const far = S.lx >= 0 && Math.hypot(e.clientX - S.lx, e.clientY - S.ly) > 30;
      push(S.clicks, (now - S.lastMove > 1000 && far) ? 1 : 0);
      S.lx = e.clientX; S.ly = e.clientY;
    }
    onInput(now);
  }, { capture: true, passive: true });

  function cvOf(a) {
    if (a.length < 20) return 0;
    const m = a.reduce((s, v) => s + v, 0) / a.length;
    if (m <= 0) return 0;
    const sd = Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length);
    return Math.round(sd / m * 1000) / 1000 || 0.001;   // 0 은 "잴 수 없음"과 헷갈리지 않게
  }
  function snapshot() {
    const now = performance.now();
    const st = S.lastAct && now - S.lastAct <= BREAK_MS ? Math.floor((now - S.streakStart) / 60000) : 0;
    return {
      wd: S.wd, hk: S.hk,
      cv: cvOf(S.gaps), cvn: S.gaps.length,
      hcv: cvOf(S.holds), hcvn: S.holds.length,
      tp: S.clicks.reduce((s, v) => s + v, 0), tpn: S.clicks.length,
      st
    };
  }
  // 서버가 점수를 줄 만한 것이 있나 (없으면 안 보냄)
  function notable(s) {
    return s.wd || s.hk >= 10 || (s.cv && s.cv < 0.15 && s.cvn >= 40) || (s.hcv && s.hcv < 0.12 && s.hcvn >= 40) ||
           (s.tpn >= 30 && s.tp >= 0.6 * s.tpn) || s.st >= 60;
  }

  let lastSent = '';
  function report() {
    if (!Hub.user || Hub.mode !== 'online' || !Hub._sb || !window.GoPresence) return;
    const s = snapshot();
    if (!notable(s)) { lastSent = ''; return; }
    const key = JSON.stringify(s);
    if (key === lastSent) return;
    lastSent = key;
    const g = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } })();
    Promise.resolve(Hub._sb.rpc('bot_report', { p_client: window.GoPresence.id(), p_sig: s, p_game: /^[a-z0-9_-]{2,30}$/.test(g) ? g : '' }))
      .catch(() => {});
  }
  setInterval(report, REPORT_MS);
  setTimeout(report, 15000);   // 자동 조종 브라우저 표시는 빨리 알 수 있게

  window.GoBotWatch = { snapshot, notable };   // 시험용 (콘솔에서 GoBotWatch.snapshot())
})();
