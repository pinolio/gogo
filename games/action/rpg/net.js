/*
 * gogo?gogo! — skillcom RPG · 온라인 (v42)
 *   서버 10개 × 최대 30명 (settings.js 의 online). 로그인한 사람만 (손님은 혼자 하기)
 *
 *   1) 서버 인원·자리: DB 함수 (supabase/rpg_online_v42.sql)
 *        rpg_servers() 10개 서버 인원 · rpg_join(서버, 지도, 레벨) 들어가기 + 15초마다 다시 불러 자리 유지 · rpg_leave()
 *   2) 같은 지도에 있는 사람끼리만 실시간 연결: Hub.channel('rpg-<서버>-<지도>')
 *        presence(누가 있나: 닉네임·레벨·아바타·장비) + broadcast(움직임 'p' · 마법 'c')
 *   ※ 무료 요금제 한도(동시 연결 200 · 초당 메시지 100)를 아끼려고
 *      · 같은 지도에 아무도 없으면 아무것도 안 보냄 · 가만히 있으면 안 보냄
 *      · 움직일 때도 사람이 많을수록 덜 자주 보냄 (0.3초 ~ 1.2초), 대신 받는 쪽이 속도로 앞질러 그려서 부드럽게
 *   몬스터·전리품은 각자 따로 (같은 지도라도 내 몬스터는 나만 봄). 저장은 계정(game_saves) 하나라서 어느 서버에서나 이어서
 *   체험 모드(Supabase 없음)에서는 같은 브라우저의 다른 탭끼리 연결됨 (시험용)
 */
(function () {
  'use strict';
  const Hub = window.GameHub;
  const CFG = window.GoSettings.get('rpg'), OPT = Object.assign({ servers: 1, cap: 60, chCap: 5, pingSec: 15, names: ['조선-한양'] }, CFG.online || {});

  function create(h) {   // h: { me() → {nick, lv, av, eq, hide}, onPeers(), onFx(msg), onKick(reason) }
    const net = { name: n => (OPT.names && OPT.names[n - 1]) || n + '서버', server: 0, room: '', ch: null, peers: new Map(), sendT: 0, lastKey: '', moving: false, pingT: 0, retrackT: 0, joined: false };
    const live = () => Hub.mode === 'online' && Hub._sb && Hub.user;
    net.enabled = () => !!Hub.user;
    net.opt = OPT;

    net.list = async () => {
      if (!live()) return { demo: true, rows: Array.from({ length: OPT.servers }, (_, i) => ({ server: i + 1, players: null })) };
      const { data, error } = await Hub._sb.rpc('rpg_servers');
      if (error) return { error: /rpg_servers|schema cache|does not exist/i.test(error.message) ? 'sql' : error.message, rows: [] };
      return { rows: (data || []).map(r => ({ server: r.server, players: r.players })) };
    };
    async function ask(srv, room, lv) {
      if (!live()) return { ok: true, players: null };
      const { data, error } = await Hub._sb.rpc('rpg_join', { p_server: srv, p_map: room, p_lv: lv });
      if (error) return { ok: false, reason: /rpg_join|schema cache|does not exist/i.test(error.message) ? 'sql' : 'error' };
      return data || { ok: false, reason: 'error' };
    }
    net.join = async (srv, room, lv) => {
      const r = await ask(srv, room, lv);
      if (!r.ok) return r;
      if (net.server && net.server !== srv) net.leaveRoom();
      net.server = srv; net.joined = true; net.pingT = 0;
      try { localStorage.setItem('gogogogo.rpg.server', String(srv)); } catch (e) { /* noop */ }
      net.setRoom(room, true);
      return r;
    };
    net.leave = () => {
      net.leaveRoom(); net.server = 0; net.joined = false;
      if (live()) Hub._sb.rpc('rpg_leave').then(() => {}, () => {});
    };
    net.leaveRoom = () => { if (net.ch) { try { net.ch.leave(); } catch (e) { /* noop */ } } net.ch = null; net.room = ''; net.peers.forEach((p, k) => h.onLeave && h.onLeave(k)); net.peers.clear(); h.onPeers && h.onPeers(); };
    // 지도(또는 건물 안)를 바꿀 때마다: 그 지도 채널로 옮김
    // v103 지도 하나를 '채널'로 나눔: 채널마다 OPT.chCap(5)명까지만 서로 보임. 빈자리가 있는 가장 앞 채널을 서버가 골라 줌 (rpg_room)
    net.chNo = 0; net.seq = 0;
    async function pickCh(room) {
      if (!live()) return 1;
      try { const { data, error } = await Hub._sb.rpc('rpg_room', { p_map: room }); if (error) return 1; return Math.max(1, +data || 1); } catch (e) { return 1; }
    }
    function connect(room, no, seq, full) {
      if (seq !== net.seq || !net.joined) return;   // 그사이 다른 지도로 옮겼으면 버림
      if (net.ch) { try { net.ch.leave(); } catch (e) { /* noop */ } net.ch = null; net.peers.forEach((p, k) => h.onLeave && h.onLeave(k)); net.peers.clear(); }
      net.chNo = no;
      net.ch = Hub.channel(full || ('rpg-' + net.server + '-' + room + '-' + no), { onMsg, onPeers, onError() { /* 연결이 끊기면 다음 지도 이동 때 다시 */ } });
      net.ch.track(stateNow());
      net.lastKey = ''; net.sendT = 9; h.onPeers && h.onPeers();
    }
    net.setRoom = (room, force) => {
      if (!net.joined) return;
      if (room === net.room && !force) return;
      net.leaveRoom(); net.room = room; net.chNo = 0; const seq = ++net.seq;
      if (/^duel-r/.test(room)) { connect(room, 1, seq, 'rpg-rank-' + room); return; }   // v245 계급 대전 결투장 = 서버와 상관없는 두 사람만의 채널
      pickCh(room).then(no => connect(room, no, seq));
    };
    // v104 채널 이동 창: 이 지도의 채널 목록(사람 있는 채널 + 빈 채널 하나) · 고른 채널로 옮기기
    net.channels = async () => {
      const cap = OPT.chCap || 5;
      if (!net.joined) return { rows: [] };
      if (!live()) { const me = net.chNo || 1, rows = [{ ch: me, players: net.peers.size + 1 }]; rows.push({ ch: me + 1, players: 0 }); return { demo: true, cap, rows }; }
      const { data, error } = await Hub._sb.rpc('rpg_channels', { p_map: net.room });
      if (error) return { error: /rpg_channels|schema cache|does not exist/i.test(error.message) ? 'sql' : error.message, cap, rows: [] };
      const rows = (data || []).map(r => ({ ch: +r.ch, players: +r.players })).filter(r => r.players > 0);
      if (net.chNo && !rows.some(r => r.ch === net.chNo)) rows.push({ ch: net.chNo, players: 1 });
      rows.sort((a, b) => a.ch - b.ch);
      let empty = 1; while (rows.some(r => r.ch === empty)) empty++;
      rows.push({ ch: empty, players: 0 }); rows.sort((a, b) => a.ch - b.ch);   // 새 채널 하나는 늘 고를 수 있게
      return { cap, rows };
    };
    net.moveCh = async no => {
      if (!net.joined || !net.room || no === net.chNo) return { ok: false, reason: 'same' };
      if (live()) {
        const { data, error } = await Hub._sb.rpc('rpg_room_to', { p_map: net.room, p_ch: no });
        if (error) return { ok: false, reason: /rpg_room_to|schema cache|does not exist/i.test(error.message) ? 'sql' : 'error' };
        if (!data || !data.ok) return data || { ok: false, reason: 'error' };
      }
      connect(net.room, no, net.seq);
      return { ok: true, ch: no };
    };
    function stateNow() { const m = h.me(); return { cid: Hub.clientId, uid: Hub.user ? Hub.user.id : '', nick: m.nick, title: String(m.title || '').slice(0, 12), lv: m.lv, av: m.av, eq: m.eq, wen: Math.max(0, Math.min(20, +m.wen || 0)), wg: Math.max(0, Math.min(4, m.wg | 0)), rk: Math.max(-1, Math.min(8, +m.rk || 0)), sd: Math.max(-1, Math.min(63, Math.floor(m.sd == null ? -1 : +m.sd || 0))), hide: !!m.hide, pet: String(m.pet || '').slice(0, 8), x: Math.round(m.x), y: Math.round(m.y) }; }
    net.retrack = () => { net.retrackT = 1.5; };   // 레벨·장비가 바뀌면 1.5초 뒤 한 번만 알림

    function onPeers(list) {
      const seen = new Set(); let fresh = false;
      (list || []).forEach(st => {
        if (!st || !/^c[a-z0-9]{1,12}$/.test(String(st.cid)) || st.cid === Hub.clientId) return;   // v397 이상한 번호(글자·꺾쇠)는 무시
        if (Hub.user && st.uid === Hub.user.id) return;            // 같은 계정의 다른 창은 안 보임
        seen.add(st.cid);
        let p = net.peers.get(st.cid);
        if (!p) { p = { cid: st.cid, x: +st.x || 0, y: +st.y || 0, tx: +st.x || 0, ty: +st.y || 0, vx: 0, vy: 0, face: 1, at: performance.now(), walk: 0 }; net.peers.set(st.cid, p); fresh = true; }
        Object.assign(p, { title: String(st.title || '').slice(0, 12), nick: String(st.nick || '').replace(/[<>&"]/g, '').slice(0, 12), lv: +st.lv || 1, av: st.av, eq: st.eq || {}, wen: Math.max(0, Math.min(20, Math.floor(+st.wen || 0))), wg: Math.max(0, Math.min(4, st.wg | 0)), rk: Math.max(-1, Math.min(8, Math.floor(+st.rk || 0))), sd: st.sd == null ? -1 : Math.max(-1, Math.min(63, Math.floor(+st.sd || 0))), hide: !!st.hide, pet: String(st.pet || '').slice(0, 8), uid: String(st.uid || '') });   // v149 pet = 데리고 다니는 펫 id   // v143 uid = 결투 기록용
      });
      net.peers.forEach((p, k) => { if (!seen.has(k)) { net.peers.delete(k); h.onLeave && h.onLeave(k); } });
      if (fresh) { net.lastKey = ''; net.sendT = 9; net.forceOnce = true; }   // 새로 온 사람에게 내 자리를 바로 알려 줌
      h.onPeers && h.onPeers();
    }
    function onMsg(m) {
      if (!m || !m.cid) return;
      const p = net.peers.get(m.cid); if (!p) return;
      if (m.t === 'p') { if (!isFinite(m.x) || !isFinite(m.y)) return; m.x = +m.x; m.y = +m.y; p.tx = m.x; p.ty = m.y; p.vx = +m.vx || 0; p.vy = +m.vy || 0; p.face = m.f || p.face; p.at = performance.now(); if (Math.hypot(p.x - m.x, p.y - m.y) > 200) { p.x = m.x; p.y = m.y; } }
      else if (m.t === 'c') { h.onFx && h.onFx(m, p); }
      else if (m.t === 'tr' && m.to === Hub.clientId) { h.onTrade && h.onTrade(m, p); }   // v44 1:1 거래 (나에게 온 것만)
    }

    // 매 틱: 내 움직임 보내기(필요할 때만) · 다른 사람 부드럽게 움직이기 · 15초마다 자리 유지
    net.tick = (dt, me) => {
      if (!net.joined) return;
      net.pingT += dt;
      if (net.pingT >= OPT.pingSec) {
        net.pingT = 0;
        ask(net.server, net.room, me.lv).then(r => { if (r && !r.ok && r.reason !== 'error') { const why = r.reason; net.leave(); h.onKick && h.onKick(why); } });
      }
      if (net.retrackT > 0 && (net.retrackT -= dt) <= 0 && net.ch) net.ch.track(stateNow());
      const now = performance.now();
      net.peers.forEach(p => {
        const age = Math.min(2, (now - p.at) / 1000), px = p.tx + p.vx * age, py = p.ty + p.vy * age, k = Math.min(1, dt * 10);
        const ox = p.x, oy = p.y; p.x += (px - p.x) * k; p.y += (py - p.y) * k;
        const sp = Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, 0.001); p.moving = sp > 20; if (p.moving) p.walk += dt;
        if (Math.abs(p.x - ox) > 0.5) p.face = p.x < ox ? -1 : 1;
      });
      if (!net.ch || !net.peers.size) return;                          // 같은 지도에 아무도 없으면 안 보냄
      net.sendT += dt;
      const moving = Math.hypot(me.vx, me.vy) > 1;
      const key = moving ? [Math.round(me.vx / 40), Math.round(me.vy / 40)].join(',') : 'stop';   // v103 방향이 크게 바뀔 때만
      const every = net.fast ? 0.15 : 1.5;   // v103 움직이는 동안 1.5초마다 (예전 0.3~1.2초) — 무료 요금제 메시지 아끼기 (받는 쪽은 속도로 이어 그림) · v143 결투장은 두 사람뿐이라 0.15초마다
      const changed = key !== net.lastKey;
      if ((moving && (net.sendT >= every || (changed && net.sendT >= (net.fast ? 0.05 : 0.25)))) || (!moving && changed && net.sendT >= 0.1) || net.forceOnce) {
        net.sendT = 0; net.lastKey = key; net.forceOnce = false;
        net.ch.send({ t: 'p', cid: Hub.clientId, x: Math.round(me.x), y: Math.round(me.y), vx: moving ? Math.round(me.vx) : 0, vy: moving ? Math.round(me.vy) : 0, f: me.face });
      }
    };
    /* v372 파티 (선생님 12/15·12/16): 파티원끼리만 쓰는 채널 'rpg-party-<서버>-<파티번호>'
     *  지도·채널과 상관없이 두 사람이 늘 이어져 있음 → 왼쪽 파티 창(이름·체력·마나·어디 있는지) · 같이 출구 넘기 · 추방·탈퇴
     *  presence = 내 상태(0.6초에 한 번까지만, 바뀔 때만) · broadcast = 추방·탈퇴·넘어가기 같은 한 번짜리 알림 */
    net.party = null;
    net.pJoin = (pid, ph) => {
      net.pLeave();
      const P = { id: pid, ch: null, h: ph };
      P.ch = Hub.channel('rpg-party-' + (net.server || 0) + '-' + pid, { onMsg: m => { if (m && m.cid !== Hub.clientId) ph.onMsg && ph.onMsg(m); }, onPeers: list => ph.onPeers && ph.onPeers(list || []) });
      net.party = P; return P;
    };
    net.pTrack = st => { if (net.party) net.party.ch.track(st); };
    net.pSend = msg => { if (net.party) net.party.ch.send(Object.assign({ cid: Hub.clientId }, msg)); };
    net.pLeave = () => { if (!net.party) return; try { net.party.ch.leave(); } catch (e) { /* noop */ } net.party = null; };
    // 파티 찾기: 같은 서버에서 '파티원 모집 중'인 방장만 이 채널에 자기 파티를 알림 (창을 연 동안만 듣기)
    net.fJoin = fh => { net.fLeave(); net.find = Hub.channel('rpg-pfind-' + (net.server || 0), { onMsg: m => { if (m && m.to === Hub.clientId) fh.onMsg && fh.onMsg(m); }, onPeers: list => fh.onPeers && fh.onPeers((list || []).filter(s => s && s.cid !== Hub.clientId && s.pid)) }); return net.find; };
    net.fTrack = st => { if (net.find) { if (st) net.find.track(st); else if (net.find.untrack) net.find.untrack(); } };
    net.fSend = msg => { if (net.find) net.find.send(Object.assign({ cid: Hub.clientId }, msg)); };
    net.fLeave = () => { if (!net.find) return; try { net.find.leave(); } catch (e) { /* noop */ } net.find = null; };
    net.trade = msg => { if (net.ch) net.ch.send(Object.assign({ t: 'tr', cid: Hub.clientId }, msg)); };
    net.cast = msg => { if (net.ch && net.peers.size) net.ch.send(Object.assign({ t: 'c', cid: Hub.clientId }, msg)); };
    return net;
  }
  // 시즌 2: 선생님이 서버를 닫아 두었는지 (supabase/rpg_season2.sql 의 rpg_open · 못 읽으면 열린 것으로 봄 · 관리자는 늘 열림)
  window.GoRPGOpen = async () => { if (!(Hub.mode === 'online' && Hub._sb)) return true; try { const { data, error } = await Hub._sb.rpc('rpg_open'); return error ? true : data !== false; } catch (e) { return true; } };
  window.GoRPGNet = { create, OPT };
})();
