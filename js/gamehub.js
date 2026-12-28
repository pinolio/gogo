/*
 * gogo?gogo! — GameHub: 로그인 · 전적 · 포인트 · 아바타 · 상점을 담당하는 공통 모듈
 * 모든 게임은 끝날 때 GameHub.submitScore({ game_id, score, duration_sec, extra, result, points_delta }) 하나만 호출합니다.
 *  - result       : 'win' | 'lose'
 *  - points_delta : 이번 판 포인트 변화 (각 게임 폴더 settings.js 의 points 값)
 *  - 보유 포인트는 0P 아래로 내려가지 않습니다. 서버는 한 판에 ±10P 까지만 인정합니다.
 * - config.js 에 Supabase 정보가 있으면 온라인 모드 (어느 기기에서든 유지)
 * - 없으면 체험 모드 (localStorage, 이 브라우저에만 저장)
 */
(function () {
  'use strict';
  const cfg = window.GOGO_CONFIG || {};
  const ID_RE = /^[a-z0-9_]{4,16}$/;
  const MAX_DELTA = 10;                 // 한 판 포인트 변화 한도 (schema.sql 과 같게)
  const AV = window.GoAvatar;

  const Hub = { mode: 'demo', user: null };
  const subs = new Set();
  Hub.onChange = fn => { subs.add(fn); return () => subs.delete(fn); };
  function setUser(u) {
    if (u) { u.avatar = AV.normalize(u.avatar); u.owned = u.owned || []; u.points = u.points || 0; u.earned = u.earned || 0; u.role = u.role || 'user'; u.banned = !!u.banned; }
    Hub.user = u;
    subs.forEach(fn => { try { fn(u); } catch (e) { console.error(e); } });
  }
  const COMMENT_MAX = 300, CHAT_MAX = 120;
  // v293 선생님 12/6: 채팅은 2시간 뒤 사라짐 (서버는 pg_cron 5분마다 삭제 · supabase/chat_2h_v293.sql). 비속어 채팅은 chat_flagged 에 관리자용 보관
  const CHAT_TTL = 2 * 3600 * 1000, chatSince = () => new Date(Date.now() - CHAT_TTL).toISOString();
  const isBad = t => !!(window.GoFilter && window.GoFilter.has(t));
  function cleanText(body, max) {
    body = String(body || '').replace(/\s+/g, ' ').trim();
    if (!body) throw new Error('내용을 입력해 주세요.');
    if (body.length > max) throw new Error(max + '자까지 쓸 수 있어요.');
    return body;
  }
  Hub.isAdmin = () => !!(Hub.user && Hub.user.role === 'admin');
  Hub.isMaker = () => !!(Hub.user && (Hub.user.role === 'maker' || Hub.user.role === 'admin'));   // v304 메이커 등급 (관리자도 포함)
  const clampDelta = d => Math.max(-MAX_DELTA, Math.min(MAX_DELTA, Math.round(d || 0)));
  /* v68 무단 이탈: 온라인 대결 시작 QUIT_SEC 초 안에 상대가 나가거나 기권하면 그 판은 무효 (승패·무승부·포인트 없음)
   *  + 관리자만 보는 기록 한 줄 (Hub.logQuit). 숫자를 바꾸려면 여기 QUIT_SEC 만 고치면 됨 */
  Hub.QUIT_SEC = 5;
  Hub.GENDER_PRICE = 100;   // v112 상점 '성별 변환권' 가격 (supabase/gender_v112.sql 의 v_price 와 같게)
  Hub.NICK_PRICE = 100;   // v98 상점 '닉네임 변경권' 가격 (서버 supabase/nick_v98.sql 의 v_price 와 같게)
  let quitOff = false;
  const quitRow = r => ({ game_id: String(r.game_id || '').slice(0, 30), quitter: r.quitter || null, quitter_nick: String(r.quitter_nick || '').slice(0, 30) || null,
    kind: r.kind === 'resign' ? 'resign' : 'left', sec: Math.max(0, Math.min(60, Math.round((+r.sec || 0) * 10) / 10)), extra: r.extra || null });

  // 레벨: 지금까지 '얻은' 포인트(earned) 기준. 상점에서 써도 레벨은 내려가지 않음.
  // Lv2 = 4P, Lv3 = 16P, Lv4 = 36P, Lv5 = 64P ... (Lv = √(earned/4) + 1)  ※ 밸런스 조정 예정
  Hub.levelInfo = function (earned) {
    earned = earned || 0;
    const level = Math.floor(Math.sqrt(earned / 4)) + 1;
    const cur = 4 * (level - 1) ** 2, next = 4 * level ** 2;
    return { level, cur, next, toNext: next - earned, progress: (earned - cur) / (next - cur) };
  };
  const itemOf = id => AV.byId[id] || (window.GoFurn && window.GoFurn.byId[id]) || null;   // v88 옷 + 내 방 가구
  Hub.owns = id => { const it = itemOf(id); return !!it && (Hub.price(id) === 0 || (Hub.user && Hub.user.owned.includes(id))); };
  // 상점 가격: 온라인이면 서버(shop_items) 가격, 아니면 avatar.js 가격
  let serverPrices = null;
  Hub.price = id => (serverPrices && id in serverPrices ? serverPrices[id] : (itemOf(id) ? itemOf(id).price : 0));
  /* v88 내 방: 배치 정보 정리 { wp, fl, wd, wdAt:[i,j,r], items:[[id,i,j,r]…], walls:[[id,'L'|'R',t]…] } (가진 것만 · 칸 안만 · 최대 40개) */
  const ROOM_N = 10, GUEST_MAX = 120;   // v154 방 10×10칸
  function normRoom(r) {
    const F = window.GoFurn; r = r && typeof r === 'object' ? r : {};
    const D0 = F ? F.DEFAULT_ROOM : { wp: 'wp_basic', fl: 'fl_wood', wd: 'wd_basic', wdAt: [0, 2, 1], items: [], walls: [] };
    if (!r.wp && !r.items) r = JSON.parse(JSON.stringify(D0));
    const ok = (id, slot) => F && F.byId[id] && F.byId[id].slot === slot;
    const n = v => Math.max(0, Math.min(ROOM_N - 1, Math.round(+v || 0)));
    const out = { wp: ok(r.wp, 'wallpaper') ? r.wp : 'wp_basic', fl: ok(r.fl, 'floor') ? r.fl : 'fl_wood', wd: ok(r.wd, 'wardrobe') ? r.wd : 'wd_basic',
      wdAt: Array.isArray(r.wdAt) ? [n(r.wdAt[0]), n(r.wdAt[1]), r.wdAt[2] ? 1 : 0] : D0.wdAt.slice(), items: [], walls: [],
      bio: String(r.bio || '').replace(/[\u0000-\u0009\u000B-\u001F]/g, '').slice(0, 100), bgm: ok(r.bgm, 'music') ? r.bgm : null };   // v91 자기소개(100자) · 방 음악
    const seen = {};
    (Array.isArray(r.items) ? r.items : []).slice(0, 40).forEach(x => { if (Array.isArray(x) && F && F.byId[x[0]] && /^(furn|rug)$/.test(F.byId[x[0]].slot) && !seen[x[0]]) { seen[x[0]] = 1; out.items.push([x[0], n(x[1]), n(x[2]), x[3] ? 1 : 0]); } });
    (Array.isArray(r.walls) ? r.walls : []).slice(0, 12).forEach(x => { if (Array.isArray(x) && ok(x[0], 'wall') && !seen[x[0]]) { seen[x[0]] = 1; out.walls.push([x[0], x[1] === 'L' ? 'L' : 'R', n(x[2])]); } });
    return out;
  }
  Hub.normRoom = normRoom;

  // v284 닉네임: 보이지 않는 글자(폭 0 공백·한글 채움 문자 등)는 지우고, 여러 칸 띄어쓰기는 한 칸으로
  const cleanNick = n => String(n || '').replace(/[\u0000-\u001F\u007F\u00AD\u034F\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g, '').replace(/\s+/g, ' ').trim();
  Hub.cleanNick = cleanNick;
  // v285 닉네임 글자 검사만 (길이·금지어) → 고친 닉네임 돌려줌
  function nickRule(n) {
    const nickname = cleanNick(n);
    if (nickname.length < 2 || nickname.length > 10) throw new Error('닉네임은 2~10자로 정해 주세요.');
    if (window.GoFilter && window.GoFilter.has(nickname)) throw new Error('닉네임에 쓸 수 없는 말이 들어 있어요.');
    return nickname;
  }
  function check({ username, password, nickname, signup }) {
    username = String(username || '').trim().toLowerCase();
    if (!ID_RE.test(username)) throw new Error('아이디는 영문 소문자·숫자·밑줄(_)로 4~16자여야 해요.');
    if (!password || password.length < 6) throw new Error('비밀번호는 6자 이상이어야 해요.');
    if (signup) {
      nickname = cleanNick(nickname);
      if (nickname.length < 2 || nickname.length > 10) throw new Error('닉네임은 2~10자로 정해 주세요.');
      if (window.GoFilter && window.GoFilter.has(nickname)) throw new Error('닉네임에 쓸 수 없는 말이 들어 있어요.');
    }
    return { username, password, nickname };
  }
  // v33 배너: 글자 길이·링크 주소·그림 크기 검사 (서버 표의 검사와 같게)
  const BANNER_IMG_MAX = 400000;   // 그림(data URL) 최대 글자 수 ≈ 300KB
  function cleanBanner(b) {
    b = b || {};
    const title = String(b.title || '').trim().slice(0, 40), body = String(b.body || '').trim().slice(0, 200);
    let link = String(b.link || '').trim();
    if (link && !/^https?:\/\/[^\s<>"']+$/i.test(link)) throw new Error('링크 주소는 http:// 또는 https:// 로 시작해야 해요.');
    const image = b.image ? String(b.image) : null;
    if (image && (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(image) || image.length > BANNER_IMG_MAX)) throw new Error('그림이 너무 크거나 형식이 맞지 않아요.');
    if (b.enabled && !title && !body && !image) throw new Error('제목·내용·그림 중 하나는 넣어 주세요.');
    return { enabled: !!b.enabled, title, body, image, link: link.slice(0, 500) };
  }
  Hub.BANNER_IMG_MAX = BANNER_IMG_MAX;
  function validateAvatar(av) {
    av = AV.normalize(av);
    for (const [slot] of AV.SLOTS) {
      const id = av[slot];
      if (id && !Hub.owns(id)) throw new Error(AV.byId[id].name + '은(는) 아직 구입하지 않았어요.');
    }
    return av;
  }

  // 코디 3칸: [아바타 또는 null] × 3
  const OUTFITS = 3;
  function normOutfits(list) {
    list = Array.isArray(list) ? list : [];
    return Array.from({ length: OUTFITS }, (_, i) => (list[i] && typeof list[i] === 'object' ? AV.normalize(list[i]) : null));
  }

  function summarize(records) {
    const per = {};
    window.GoSettings.ids().forEach(g => { per[g] = { plays: 0, best: 0, totalSec: 0, last: null, wins: 0, losses: 0 }; });
    records.forEach(r => {
      const p = per[r.game_id]; if (!p) return;
      p.plays++; p.best = Math.max(p.best, r.score); p.totalSec += r.duration_sec;
      if (r.result === 'win') p.wins++; else if (r.result === 'lose') p.losses++;
      if (!p.last || r.played_at > p.last) p.last = r.played_at;
    });
    const recent = records.slice().sort((a, b) => (a.played_at < b.played_at ? 1 : -1)).slice(0, 10);
    return {
      per, recent,
      total: {
        plays: records.length, totalSec: records.reduce((s, r) => s + r.duration_sec, 0),
        wins: records.filter(r => r.result === 'win').length, losses: records.filter(r => r.result === 'lose').length
      }
    };
  }

  const kstDay = iso => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  function overviewFrom(users, records, comments, chat) {
    const now = Date.now(), week = now - 7 * 864e5, today = kstDay(new Date().toISOString());
    const per = {};
    records.forEach(r => {
      const g = per[r.game_id] || (per[r.game_id] = { game_id: r.game_id, plays: 0, users: new Set(), wins: 0, losses: 0, sec: 0, best: 0, plays_7d: 0 });
      g.plays++; g.users.add(r.user_id); g.sec += r.duration_sec; g.best = Math.max(g.best, r.score);
      if (r.result === 'win') g.wins++; else if (r.result === 'lose') g.losses++;
      if (new Date(r.played_at).getTime() > week) g.plays_7d++;
    });
    const daily = {};
    records.filter(r => new Date(r.played_at).getTime() > now - 14 * 864e5).forEach(r => {
      const k = kstDay(r.played_at), x = daily[k] || (daily[k] = { day: k, plays: 0, u: new Set() }); x.plays++; x.u.add(r.user_id);
    });
    const rating = gid => { const rs = comments.filter(c => c.game_id === gid && c.rating); return rs.length ? Math.round(rs.reduce((s, c) => s + c.rating, 0) / rs.length * 10) / 10 : null; };
    return {
      members: users.length, members_7d: users.filter(u => u.created_at && new Date(u.created_at).getTime() > week).length, banned: users.filter(u => u.banned).length,
      plays: records.length, plays_today: records.filter(r => kstDay(r.played_at) === today).length,
      players_7d: new Set(records.filter(r => new Date(r.played_at).getTime() > week).map(r => r.user_id)).size,
      total_sec: records.reduce((s, r) => s + r.duration_sec, 0),
      comments: comments.filter(c => c.kind === 'comment').length, feedback: comments.filter(c => c.kind === 'feedback').length,
      chats_7d: chat.filter(m => new Date(m.created_at).getTime() > week).length,
      per_game: Object.values(per).sort((a, b) => b.plays - a.plays).map(g => ({ game_id: g.game_id, plays: g.plays, players: g.users.size, wins: g.wins, losses: g.losses, avg_sec: Math.round(g.sec / g.plays), best: g.best, plays_7d: g.plays_7d, rating: rating(g.game_id), comments: comments.filter(c => c.game_id === g.game_id).length })),
      daily: Object.values(daily).sort((a, b) => (a.day < b.day ? -1 : 1)).map(x => ({ day: x.day, plays: x.plays, players: x.u.size }))
    };
  }

  /* ---------------- 체험 모드 (localStorage) ---------------- */
  function Demo() {
    const KEY = 'gogogogo.demo.v2', SKEY = 'gogogogo.demo.session';
    const rkDb = () => { let r = null; try { r = JSON.parse(localStorage.getItem('gogogogo.demo.rank')); } catch (e) { r = null; } r = r || {}; r.rank = r.rank || {}; r.q = r.q || {}; r.m = r.m || {}; return r; };   // v296 체험 모드 계급전
    const rkSave = r => { try { localStorage.setItem('gogogogo.demo.rank', JSON.stringify(r)); } catch (e) { /* noop */ } };
    const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } };
    const draftsDb = () => { try { return JSON.parse(read('gogo_map_drafts') || '{}') || {}; } catch (e) { return {}; } };   // v125
    const mapsDb = () => { try { return JSON.parse(read('gogo_rpg_maps') || '{}') || {}; } catch (e) { return {}; } };   // v124
    let mem = null;

    // 랭킹이 비어 보이지 않도록 넣어 둔 예시 플레이어 (로그인 불가, 화면에 '예시'로 표시)
    const SAMPLE = [
      ['블록장인', 46, [['blocks', 18400], ['2048', 6280], ['battle', 1]]],
      ['합쳐라', 31, [['2048', 12640], ['snake', 180], ['battle', 0]]],
      ['고고왕', 24, [['blocks', 9800], ['snake', 260], ['2048', 3920], ['battle', 1]]],
      ['뱀뱀이', 12, [['snake', 420], ['blocks', 5300]]],
      ['새내기', 3, [['snake', 90], ['2048', 1480]]]
    ];
    function seed() {
      const now = Date.now(), day = 864e5, users = {}, records = [];
      SAMPLE.forEach(([nickname, earned, scores], i) => {
        const id = 'sample' + i;
        users[id] = { id, username: id, nickname, pw: null, points: Math.round(earned / 3), earned, avatar: AV.random(nickname), owned: [], sample: true };
        scores.forEach(([game_id, score], j) => {
          records.push({ user_id: id, game_id, score, result: j % 2 ? 'lose' : 'win', duration_sec: 90 + (score * 7) % 500, extra: {}, played_at: new Date(now - (i + j + 1) * day * 0.7).toISOString() });
        });
      });
      return { users, records };
    }
    function db() {
      if (mem) return mem;
      try { mem = JSON.parse(read(KEY) || 'null'); } catch (e) { mem = null; }
      if (!mem || !mem.users) mem = seed();
      return mem;
    }
    const persist = () => write(KEY, JSON.stringify(mem));
    async function hash(s) {
      try {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gogo:' + s));
        return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        let h = 0; for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return 'f' + h;
      }
    }
    // 체험 모드 관리자: 아이디가 config.js 의 demoAdmin(기본 'gogoadmin')인 계정
    const DEMO_ADMIN = cfg.demoAdmin || 'gogoadmin';
    const pub = u => ({ id: u.id, username: u.username, nickname: u.nickname, points: u.points, earned: u.earned || 0, avatar: u.avatar, owned: (u.owned || []).slice(), role: u.username === DEMO_ADMIN ? 'admin' : (u.role || 'user'), banned: !!u.banned, created_at: u.created_at });
    const me = () => { const u = Hub.user && db().users[Hub.user.id]; if (!u) throw new Error('로그인이 필요해요.'); return u; };

    return {
      async init() { const id = read(SKEY); const u = id && db().users[id]; setUser(u ? pub(u) : null); },
      async signUp(a) {
        const { username, password, nickname } = check({ ...a, signup: true });
        const d = db();
        if (Object.values(d.users).some(u => u.username === username)) throw new Error('이미 사용 중인 아이디예요.');
        if (Object.values(d.users).some(u => String(u.nickname).toLowerCase() === nickname.toLowerCase())) throw new Error('이미 다른 사람이 쓰는 닉네임이에요.');   // v284
        const id = 'u' + Date.now().toString(36);
        d.users[id] = { id, username, nickname, pw: await hash(password), points: 0, earned: 0, avatar: AV.normalize({}), owned: [], created_at: new Date().toISOString() };
        persist(); write(SKEY, id); setUser(pub(d.users[id]));
      },
      async signIn(a) {
        const { username, password } = check(a);
        const u = Object.values(db().users).find(x => x.username === username && !x.sample);
        if (!u || u.pw !== await hash(password)) throw new Error('아이디 또는 비밀번호가 맞지 않아요.');
        write(SKEY, u.id); setUser(pub(u));
      },
      async signOut() { write(SKEY, null); setUser(null); },
      async nickTaken(nickname) { return Object.values(db().users).some(u => String(u.nickname).toLowerCase() === String(nickname).toLowerCase()); },   // v285
      async submitScore(rec) {
        const d = db(), u = me();
        if (u.banned) throw new Error('이용이 정지된 계정이에요.');
        const prevBest = d.records.filter(r => r.user_id === u.id && r.game_id === rec.game_id).reduce((m, r) => Math.max(m, r.score), 0);
        const delta = clampDelta(rec.points_delta), before = u.points;
        d.records.push({ user_id: u.id, game_id: rec.game_id, score: rec.score, result: rec.result || null, points_delta: delta, duration_sec: rec.duration_sec, extra: rec.extra || {}, played_at: new Date().toISOString() });
        u.points = Math.max(0, u.points + delta); u.earned = (u.earned || 0) + Math.max(0, delta);
        persist(); setUser(pub(u));
        return { gained: u.points - before, delta, best: Math.max(prevBest, rec.score), newBest: rec.score > prevBest };
      },
      // v145 skillcom RPG 골드 ↔ 포인트 (체험 모드: 골드는 게임이 넘겨줌 · 하루 방향마다 100P)
      async rpgExchangeToday() {
        const u = me(), day = new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }), x = (db().rpgx || {})[u.id];
        return x && x.day === day ? { g2p_today: x.g2p || 0, p2g_today: x.p2g || 0 } : { g2p_today: 0, p2g_today: 0 };
      },
      async rpgExchange(dir, pts, gold) {
        const d = db(), u = me(), day = new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });
        if (u.banned) throw new Error('이용이 정지된 계정이에요.');
        pts = Math.floor(+pts || 0); if (!['g2p', 'p2g'].includes(dir) || pts < 1 || pts > 100) throw new Error('한 번에 1~100 포인트까지 바꿀 수 있어요');
        d.rpgx = d.rpgx || {}; let x = d.rpgx[u.id]; if (!x || x.day !== day) x = d.rpgx[u.id] = { day, g2p: 0, p2g: 0 };
        if (x[dir] + pts > 100) throw new Error(`오늘은 ${Math.max(0, 100 - x[dir])} 포인트만 더 바꿀 수 있어요 (하루 100P)`);
        let g = Math.max(0, Math.floor(+gold || 0));
        if (dir === 'g2p') { if (g < pts * 100) throw new Error(`골드가 모자라요 (필요 ${pts * 100}G · 가진 ${g}G)`); g -= pts * 100; u.points += pts; }
        else { if (u.points < pts) throw new Error(`포인트가 모자라요 (필요 ${pts}P · 가진 ${u.points}P)`); g += pts * 100; u.points -= pts; }
        x[dir] += pts; persist(); setUser(pub(u));
        return { gold: g, points: u.points, g2p_today: x.g2p, p2g_today: x.p2g };
      },
      // v134 기록의 extra 안 숫자(예: RPG 환생 횟수 reb) 1위 — 같은 값이면 먼저 낸 사람
      async extraTop(game, key) {
        let best = null;
        db().records.forEach(r => { const v = +(r.extra && r.extra[key]) || 0; if (r.game_id !== game || v <= 0) return; if (!best || v > best.value || (v === best.value && r.played_at < best.at)) best = { user_id: r.user_id, value: v, at: r.played_at }; });
        if (!best) return null;
        const u = db().users[best.user_id];
        return { user_id: best.user_id, nickname: u ? u.nickname : '?', value: best.value };
      },
      // v296 계급전 (체험 모드: 이 브라우저 localStorage 'gogogogo.demo.rank' 로 서버 흉내 — 탭 두 개로 시험용. 진짜 규칙은 supabase/game_rank_v296.sql)
      async gameRankCard(game) {
        const R = rkDb(), rows = Object.values(R.rank).filter(r => r.game_id === game && r.w + r.l + r.d > 0).sort((a, b) => b.pts - a.pts);
        const me = Hub.user ? rows.find(r => r.user_id === Hub.user.id) || null : null;
        return { top: rows.slice(0, 2), me, mePos: me ? rows.filter(r => r.pts > me.pts).length + 1 : 0 };
      },
      async gameRankMe() {
        if (!Hub.user) return {}; const R = rkDb(), o = {};
        Object.values(R.rank).filter(r => r.user_id === Hub.user.id).forEach(r => { o[r.game_id] = { pts: r.pts, w: r.w, l: r.l, d: r.d, best: r.pts, pos: 0, ok: true }; });
        return o;
      },
      async gameRankFind(game, size, nick, dev) {
        me(); const R = rkDb(), now = Date.now(), uid = Hub.user.id;
        Object.keys(R.q).forEach(k => { if (now - R.q[k].seen > (R.q[k].match ? 60000 : 8000)) delete R.q[k]; });
        const mine = R.q[uid];
        if (mine && mine.match) { delete R.q[uid]; rkSave(R); return { match: mine.match }; }
        R.q[uid] = { game, nick, dev, since: mine && mine.game === game ? mine.since : now, seen: now, match: null };
        const opp = Object.entries(R.q).find(([k, q]) => k !== uid && !q.match && q.game === game && q.dev !== dev && now - q.seen < 6000);
        if (!opp) { rkSave(R); return { wait: true, waited: Math.round((now - R.q[uid].since) / 1000), range: 50, n: Object.values(R.q).filter(q => q.game === game && !q.match).length }; }
        const id = 'd' + now.toString(36) + Math.random().toString(36).slice(2, 6), pts = u => ((R.rank[u + ':' + game] || {}).pts || 0);
        R.m[id] = { game, at: now, seats: { [uid]: { team: 0, nick, pts: pts(uid) }, [opp[0]]: { team: 1, nick: opp[1].nick, pts: pts(opp[0]) } }, done: false };
        opp[1].match = id; delete R.q[uid]; rkSave(R);
        return { match: id };
      },
      async gameRankCancel() { if (!Hub.user) return { ok: true }; const R = rkDb(); delete R.q[Hub.user.id]; rkSave(R); return { ok: true }; },
      async gameRankStart(match) { const R = rkDb(), m = R.m[match]; if (!m || !m.seats[Hub.user.id]) throw new Error('이 판의 선수가 아니에요'); m.seats[Hub.user.id].joined = true; rkSave(R); return { ok: true }; },
      async gameRankReport(match, result) {
        const R = rkDb(), m = R.m[match], uid = Hub.user.id, me1 = m && m.seats[uid]; if (!me1) throw new Error('이 판의 선수가 아니에요');
        const RK = 'gogogogo.demo.rank.rep.' + match + '.';   // 탭끼리 덮어쓰지 않게 결과는 사람마다 따로
        try { if (!localStorage.getItem(RK + uid)) localStorage.setItem(RK + uid, result); } catch (e) { /* noop */ }
        Object.keys(m.seats).forEach(u => { let v = null; try { v = localStorage.getItem(RK + u); } catch (e) { /* noop */ } if (v) m.seats[u].rep = v; });
        const seats = Object.entries(m.seats);
        if (!m.done && seats.every(([, x]) => x.rep)) {
          const wt = x => x.rep === 'draw' ? -1 : (x.rep === 'win') === (x.team === 0) ? 0 : 1;
          const ws = seats.map(([, x]) => wt(x));
          m.done = true;
          if (ws.some(w => w !== ws[0])) { m.void = true; m.reason = 'mismatch'; }
          else seats.forEach(([u, x]) => {
            const o = seats.find(([k]) => k !== u)[1], e = 1 / (1 + Math.pow(10, (o.pts - x.pts) / 400));
            const raw = ws[0] === -1 ? 40 * (0.5 - e) : ws[0] === x.team ? Math.max(2, 40 * (1 - e)) : -Math.max(2, 40 * e);
            const k = u + ':' + m.game, r = R.rank[k] || (R.rank[k] = { user_id: u, game_id: m.game, nick: x.nick, pts: 0, w: 0, l: 0, d: 0 });
            x.delta = Math.max(Math.round(raw), -r.pts); r.pts += x.delta; r.nick = x.nick;
            if (ws[0] === -1) r.d++; else if (ws[0] === x.team) r.w++; else r.l++;
          });
        }
        rkSave(R);
        const r = R.rank[uid + ':' + m.game] || { pts: 0 };
        return { done: m.done, void: !!m.void, reason: m.reason || '', delta: me1.delta || 0, mul: 1, note: '', pts: r.pts };
      },
      async gameRankAi(game, level, result, sec) {
        if (!Hub.user || level !== 'l10' && level !== 'hard') return { delta: 0, why: 'level' };
        const R = rkDb(), k = Hub.user.id + ':' + game, r = R.rank[k] || (R.rank[k] = { user_id: Hub.user.id, game_id: game, nick: Hub.user.nickname, pts: 0, w: 0, l: 0, d: 0 });
        const d = result === 'win' ? Math.min(8, Math.max(0, 450 - r.pts)) : 0; r.pts += d; if (result === 'win') r.w++; else if (result === 'lose') r.l++; else r.d++;
        rkSave(R); return { delta: d, why: r.pts >= 450 ? 'cap450' : '', pts: r.pts, ai_left: 22 };
      },
      // v246 RPG 계급 대전 순위 (데모: RPG 가 쓰는 localStorage gogo.rpgRankDemo)
      async rankTop(n) {
        let d = {}; try { d = JSON.parse(localStorage.getItem('gogo.rpgRankDemo')) || {}; } catch (e) { d = {}; }
        return Object.entries(d.rank || {}).filter(([k, r]) => r.w + r.l > 0).map(([k, r]) => ({ user_id: k, nick: r.nick || '?', pts: +r.pts || 0, w: +r.w || 0, l: +r.l || 0 })).sort((a, b) => b.pts - a.pts).slice(0, n || 3);
      },
      // v176 extra 숫자 상위 n명 (한 사람 한 번 · 사람마다 가장 큰 값) — RPG '광개토대왕 먼저 이긴 사람 10명'
      async extraTopN(game, key, n) {
        const best = {};
        db().records.forEach(r => { const v = +(r.extra && r.extra[key]) || 0; if (r.game_id !== game || v <= 0) return; const b = best[r.user_id]; if (!b || v > b.value) best[r.user_id] = { user_id: r.user_id, value: v, at: r.played_at }; });
        return Object.values(best).sort((a, b) => b.value - a.value || (a.at < b.at ? -1 : 1)).slice(0, n || 10).map(x => { const u = db().users[x.user_id]; return { user_id: x.user_id, nickname: u ? u.nickname : '?', value: x.value }; });
      },
      async myBest(game) {
        if (!Hub.user) return null;
        return db().records.filter(r => r.user_id === Hub.user.id && r.game_id === game).reduce((m, r) => Math.max(m, r.score), 0);
      },
      async myStats() { return Hub.user ? summarize(db().records.filter(r => r.user_id === Hub.user.id)) : null; },
      // 한 게임의 내 전적만 지움 (포인트·레벨·아이템은 유지)
      async resetStats(game) {
        me();
        const d = db(), before = d.records.length;
        d.records = d.records.filter(r => !(r.user_id === Hub.user.id && r.game_id === game));
        persist(); return before - d.records.length;
      },
      async leaderboard(game, limit) {
        const d = db(), best = {};
        d.records.forEach(r => {
          if (r.game_id !== game) return;
          const x = best[r.user_id] || (best[r.user_id] = { user_id: r.user_id, best_score: -Infinity, plays: 0, best_at: null });
          if (r.score > x.best_score || (r.score === x.best_score && r.played_at < x.best_at)) { x.best_score = r.score; x.best_at = r.played_at; }
          x.plays++;
        });
        return Object.values(best)
          .map(x => { const u = d.users[x.user_id] || {}; return { ...x, nickname: u.nickname || '?', avatar: u.avatar, sample: !!u.sample }; })
          .sort((a, b) => b.best_score - a.best_score || (a.best_at < b.best_at ? -1 : a.best_at > b.best_at ? 1 : 0)).slice(0, limit || 10);
      },
      // v75: 이번 시즌(since 이후) 기록 — wins 면 승리 기록만
      async seasonRows(game, since, wins) {
        const d = db(), t = new Date(since).getTime();
        return d.records.filter(r => r.game_id === game && new Date(r.played_at).getTime() >= t && (!wins || r.result === 'win'))
          .map(r => ({ user_id: r.user_id, score: r.score, played_at: r.played_at, nickname: (d.users[r.user_id] || {}).nickname || '?' }))
          .sort((a, b) => b.score - a.score || (a.played_at < b.played_at ? -1 : 1)).slice(0, wins ? 5000 : 1);
      },
      async pointRanking(limit) {
        return Object.values(db().users).map(u => ({ user_id: u.id, nickname: u.nickname, earned: u.earned || 0, avatar: u.avatar, sample: !!u.sample }))
          .sort((a, b) => b.earned - a.earned).slice(0, limit || 10);
      },
      async loadPrices() { return null; },
      // v98 닉네임 변경권 (100P)
      async changeNickname(n) {
        const u = me(); if (!u) throw new Error('로그인이 필요해요.');
        const nickname = cleanNick(n);
        if (nickname.length < 2 || nickname.length > 10) throw new Error('닉네임은 2~10자로 정해 주세요.');
        if (window.GoFilter && window.GoFilter.has(nickname)) throw new Error('닉네임에 쓸 수 없는 말이 들어 있어요.');
        if (nickname === u.nickname) throw new Error('지금 닉네임과 같아요.');
        if (Object.values(db().users).some(x => x.id !== u.id && String(x.nickname).toLowerCase() === nickname.toLowerCase())) throw new Error('이미 다른 사람이 쓰는 닉네임이에요.');
        if (u.points < Hub.NICK_PRICE) throw new Error('포인트가 ' + (Hub.NICK_PRICE - u.points) + 'P 부족해요.');
        u.points -= Hub.NICK_PRICE; u.nickname = nickname; persist(); setUser(pub(u));
      },
      async buyItem(id) {
        const u = me(), it = itemOf(id);
        if (!it) throw new Error('없는 아이템이에요.');
        if (Hub.owns(id)) throw new Error('이미 가지고 있는 아이템이에요.');
        const price = Hub.price(id);
        if (u.points < price) throw new Error('포인트가 ' + (price - u.points) + 'P 부족해요.');
        u.points -= price; u.owned = (u.owned || []).concat(id);
        persist(); setUser(pub(u));
      },
      async setAvatar(av) {
        const u = me(), g = u.avatar && u.avatar.g; u.avatar = validateAvatar(av); delete u.avatar.g; if (g) u.avatar.g = g; persist(); setUser(pub(u));   // v112 성별은 옷 입기로 못 바꿈
      },
      // v112 기본 몸 성별: 처음 한 번 무료로 고르기 · 그 뒤엔 성별 변환권(100P)
      async chooseGender(g) {
        const u = me(); if (g !== 'm' && g !== 'f') throw new Error('남자 또는 여자를 골라 주세요.');
        if (u.avatar && u.avatar.g) throw new Error('이미 골랐어요. 바꾸려면 상점의 성별 변환권을 써 주세요.');
        u.avatar = Object.assign(AV.normalize(u.avatar), { g }); persist(); setUser(pub(u));
      },
      async changeGender() {
        const u = me(), g = u.avatar && u.avatar.g; if (!g) throw new Error('먼저 기본 아바타(남자·여자)를 골라 주세요.');
        if (u.points < Hub.GENDER_PRICE) throw new Error('포인트가 ' + (Hub.GENDER_PRICE - u.points) + 'P 부족해요.');
        u.points -= Hub.GENDER_PRICE; u.avatar = Object.assign(AV.normalize(u.avatar), { g: g === 'm' ? 'f' : 'm' }); persist(); setUser(pub(u));
      },
      /* ---- 옷장: 코디 3칸 ---- */
      /* ---- v88 내 방 · 방명록 · 방문 수 · 프로필 (체험 모드: 이 브라우저) ---- */
      async profileOf(key) {
        const d = db(), u = Object.values(d.users).find(x => x.id === key || x.username === String(key || '').toLowerCase());
        if (!u) return null;
        return { id: u.id, username: u.username, nickname: u.nickname, avatar: AV.normalize(u.avatar), earned: u.earned || 0, room: normRoom(u.room), owned: (u.owned || []).slice(), sample: !!u.sample };
      },
      async userStats(uid) { return summarize(db().records.filter(r => r.user_id === uid)); },
      async saveRoom(room) {
        const u = me(), r = normRoom(room), F = window.GoFurn;
        const ids = [r.wp, r.fl, r.wd].concat(r.items.map(x => x[0]), r.walls.map(x => x[0]), r.bgm ? [r.bgm] : []);
        const bad = ids.find(id => !(F.byId[id].price === 0 || (u.owned || []).includes(id)));
        if (bad) throw new Error('아직 사지 않은 가구가 있어요: ' + F.byId[bad].name);
        u.room = r; persist(); return r;
      },
      async roomVisit(owner) {
        const d = db(), day = kstDay(new Date().toISOString()); d.visits = d.visits || [];
        if (Hub.user && Hub.user.id !== owner && !d.visits.some(v => v.owner === owner && v.visitor === Hub.user.id && v.day === day)) { d.visits.push({ owner, visitor: Hub.user.id, day }); persist(); }
        const mine = d.visits.filter(v => v.owner === owner);
        return { today: mine.filter(v => v.day === day).length, total: mine.length };
      },
      async guestList(owner) {
        const d = db();
        return (d.guest || []).filter(g => g.owner === owner && (Hub.isAdmin() || (Hub.user && (g.user_id === Hub.user.id || owner === Hub.user.id))))   // v89 글은 방 주인 · 글쓴이(· 관리자)만
          .map(g => withUser(d, g)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 100);
      },
      async guestAdd(owner, body) {
        const u = me(); if (u.banned) throw new Error('이용이 정지된 계정이에요.');
        body = cleanText(body, GUEST_MAX); const d = db(); d.guest = d.guest || [];
        const last = d.guest.filter(g => g.user_id === u.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
        if (last && Date.now() - new Date(last.created_at).getTime() < 10000) throw new Error('방명록은 10초에 한 번 쓸 수 있어요.');
        const row = { id: Date.now(), owner, user_id: u.id, body, hidden: false, created_at: new Date().toISOString() };
        d.guest.push(row); persist(); return withUser(d, row);
      },
      async guestDelete(id) {
        const d = db(), g = (d.guest || []).find(x => x.id === id); if (!g) return;
        if (!(Hub.isAdmin() || (Hub.user && (g.user_id === Hub.user.id || g.owner === Hub.user.id)))) throw new Error('지울 수 없어요.');
        d.guest = d.guest.filter(x => x.id !== id); persist();
      },
      async guestHide(id, v) { if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.'); const g = (db().guest || []).find(x => x.id === id); if (g) { g.hidden = !!v; persist(); } },
      async getOutfits() { const u = me(); return normOutfits(u.outfits); },
      async saveOutfits(list) { const u = me(); u.outfits = normOutfits(list); persist(); return u.outfits; },
      /* ---- 댓글 · 피드백 ---- */
      async listComments(game) {
        const d = db(), uid = Hub.user && Hub.user.id, admin = Hub.isAdmin();
        return (d.comments || []).filter(c => c.game_id === game && ((c.kind === 'comment' && !c.hidden) || c.user_id === uid || admin))
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 50).map(c => withUser(d, c));
      },
      async addComment(c) {
        const d = db(), u = me();
        if (u.banned) throw new Error('이용이 정지된 계정이에요.');
        const body = cleanText(c.body, COMMENT_MAX), list = d.comments || (d.comments = []);
        const last = list.filter(x => x.user_id === u.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
        if (last && Date.now() - new Date(last.created_at).getTime() < 10000) throw new Error('댓글은 10초에 한 번만 쓸 수 있어요');
        const row = { id: Date.now(), game_id: c.game_id, user_id: u.id, kind: c.kind === 'feedback' ? 'feedback' : 'comment', body, rating: c.kind === 'feedback' && c.rating ? Math.max(1, Math.min(5, c.rating | 0)) : null, hidden: false, created_at: new Date().toISOString() };
        list.push(row); persist(); return withUser(d, row);
      },
      async deleteComment(id) {
        const d = db(), u = me(), c = (d.comments || []).find(x => x.id === id);
        if (!c) return; if (c.user_id !== u.id && !Hub.isAdmin()) throw new Error('지울 수 없어요.');
        d.comments = d.comments.filter(x => x.id !== id); persist();
      },
      async setCommentHidden(id, hidden) {
        if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.');
        const c = (db().comments || []).find(x => x.id === id); if (c) { c.hidden = !!hidden; persist(); }
      },
      // v32: 관리자 '반영여부' 체크 (kind: 'comments' 댓글·피드백 | 'chat' 채팅)
      async setResolved(kind, id, v) {
        if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.');
        const d = db(), list = kind === 'chat' ? (d.chat || []) : kind === 'chatbad' ? (d.chatBad || []) : (d.comments || []), c = list.find(x => x.id === id);
        if (c) { c.resolved = !!v; persist(); }
      },
      async adminComments(f) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        f = f || {}; const d = db();
        return (d.comments || []).filter(c => (!f.game || c.game_id === f.game) && (!f.kind || c.kind === f.kind))
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, f.limit || 300).map(c => withUser(d, c));
      },
      /* ---- 채팅 ---- */
      async chatHistory(game, limit) {
        const d = db();
        const since = chatSince();
        return (d.chat || []).filter(m => m.game_id === game && m.created_at >= since).slice(-(limit || 40)).map(m => withUser(d, m));
      },
      async chatSend(game, body) {
        const d = db(), u = me();
        if (u.banned) throw new Error('이용이 정지된 계정이에요.');
        body = cleanText(body, CHAT_MAX);
        const list = d.chat || (d.chat = []), recent = list.filter(m => m.user_id === u.id && Date.now() - new Date(m.created_at).getTime() < 10000);
        if (recent.length >= 5) throw new Error('채팅을 너무 빨리 보내고 있어요. 잠시 뒤에 보내 주세요');
        const row = { id: Date.now(), game_id: game, user_id: u.id, body, created_at: new Date().toISOString() };
        const since = chatSince();
        list.push(row); d.chat = list.filter(m => m.created_at >= since).slice(-500);
        if (isBad(body)) { const w = withUser(d, row); (d.chatBad || (d.chatBad = [])).push({ ...row, nickname: w.nickname, username: w.username, resolved: false }); }
        persist(); return withUser(d, row);
      },
      async adminChat(f) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        f = f || {}; const d = db();
        const since = chatSince();
        return (d.chat || []).filter(m => (!f.game || m.game_id === f.game) && m.created_at >= since).slice().reverse().slice(0, f.limit || 300).map(m => withUser(d, m));
      },
      async adminChatFlagged(f) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        f = f || {};
        return (db().chatBad || []).filter(m => !f.game || m.game_id === f.game).slice().reverse().slice(0, f.limit || 500);
      },
      async adminDeleteFlagged(id) { if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.'); const d = db(); d.chatBad = (d.chatBad || []).filter(m => m.id !== id); persist(); },
      async adminDeleteChat(id) { if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.'); const d = db(); d.chat = (d.chat || []).filter(m => m.id !== id); persist(); },
      /* ---- 관리자 ---- */
      async adminMembers() {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        const d = db();
        return Object.values(d.users).map(u => {
          const rs = d.records.filter(r => r.user_id === u.id);
          return Object.assign(pub(u), { sample: !!u.sample, plays: rs.length, last_played: rs.reduce((m, r) => (r.played_at > (m || '') ? r.played_at : m), null), comments: (d.comments || []).filter(c => c.user_id === u.id).length });
        });
      },
      async adminMember(uid, action, value) {
        if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.');
        const d = db(), u = d.users[uid]; if (!u) throw new Error('없는 회원이에요.');
        if (action === 'ban') { if (uid === Hub.user.id) throw new Error('자기 자신은 정지할 수 없어요'); u.banned = true; }
        else if (action === 'unban') u.banned = false;
        else if (action === 'points') { const v = parseInt(value, 10) || 0; u.points = Math.max(0, u.points + v); u.earned = (u.earned || 0) + Math.max(0, v); }
        else if (action === 'nickname') { const n = cleanNick(value); if (n.length < 2 || n.length > 10) throw new Error('닉네임은 2~10자'); u.nickname = n; }
        else if (action === 'reset_records') d.records = d.records.filter(r => r.user_id !== uid);
        else if (action === 'make_admin') u.role = 'admin';
        else if (action === 'remove_admin') { if (uid === Hub.user.id) throw new Error('자기 자신의 관리자 권한은 뺄 수 없어요'); u.role = 'user'; }
        else if (action === 'make_maker') { if (uid === Hub.user.id) throw new Error('자기 자신은 메이커로 바꿀 수 없어요'); if (u.role !== 'admin') u.role = 'maker'; }   // v304
        else if (action === 'remove_maker') { if (u.role === 'maker') u.role = 'user'; }
        persist(); if (uid === Hub.user.id) setUser(pub(u));
      },
      async adminGameRecords(game) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        const d = db();
        return d.records.filter(r => r.game_id === game).map(r => withUser(d, r));
      },
      /* ---- v304 아바타 작업실 (체험 모드: 이 브라우저에만) ---- */
      async studioGet() { if (!Hub.user) return null; const all = JSON.parse(read('gogo_avstudio') || '{}'); return all[Hub.user.id] || null; },
      async studioSave(base, moves) {
        if (!Hub.isMaker()) throw new Error('메이커만 저장할 수 있어요.');
        const all = JSON.parse(read('gogo_avstudio') || '{}'); all[Hub.user.id] = { owner: Hub.user.id, base, moves, updated_at: new Date().toISOString() }; write('gogo_avstudio', JSON.stringify(all));
      },
      async studioList() {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        const d = db(), all = JSON.parse(read('gogo_avstudio') || '{}');
        return Object.values(all).map(r => Object.assign({}, r, { profiles: d.users[r.owner] ? { nickname: d.users[r.owner].nickname, username: d.users[r.owner].username } : null })).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      },
      async studioApply(row) {
        if (!Hub.isAdmin()) throw new Error('관리자만 반영할 수 있어요.');
        const list = JSON.parse(read('gogo_avapplied') || '[]'); list.push({ id: list.length + 1, base: row.base, moves: row.moves, from_owner: row.owner, from_nick: row.profiles ? row.profiles.nickname : '', applied_by: Hub.user.id, applied_at: new Date().toISOString() }); write('gogo_avapplied', JSON.stringify(list));
      },
      async avatarApplied() { const list = JSON.parse(read('gogo_avapplied') || '[]'); return list.slice(-10).reverse(); },
      /* ---- v125 메이커: 플레이어 지도 (체험 모드: 이 브라우저에만) ---- */
      async myMaps() { if (!Hub.user) return []; return Object.values(draftsDb()).filter(d => d.owner === Hub.user.id).sort((a, b) => b.id - a.id).map(({ data, ...r }) => r); },
      async draftGet(id) { const d = draftsDb()[id]; return d && (d.owner === (Hub.user && Hub.user.id) || Hub.isAdmin()) ? d : null; },
      async draftSave(id, title, data) {
        if (!Hub.user) throw new Error('로그인하면 저장할 수 있어요.');
        const all = draftsDb(), now = new Date().toISOString();
        if (id && all[id]) { const d = all[id]; if (d.owner !== Hub.user.id) throw new Error('내 지도만 고칠 수 있어요.'); if (!['draft', 'returned'].includes(d.status)) throw new Error('제출한 지도는 고칠 수 없어요.'); Object.assign(d, { title, data, status: 'draft', updated_at: now }); }
        else { if (Object.values(all).filter(d => d.owner === Hub.user.id).length >= 20) throw new Error('지도는 20개까지 저장할 수 있어요.'); id = Math.max(0, ...Object.keys(all).map(Number)) + 1; all[id] = { id, owner: Hub.user.id, title, data, status: 'draft', admin_note: '', official_id: null, created_at: now, updated_at: now, submitted_at: null, profiles: { nickname: Hub.user.nickname } }; }
        write('gogo_map_drafts', JSON.stringify(all)); return id;
      },
      async draftDelete(id) { const all = draftsDb(); delete all[id]; write('gogo_map_drafts', JSON.stringify(all)); },
      async draftWithdraw(id) { const all = draftsDb(), d = all[id]; if (!d || d.status !== 'submitted') throw new Error('제출한 지도만 회수할 수 있어요.'); d.status = 'draft'; d.submitted_at = null; write('gogo_map_drafts', JSON.stringify(all)); },   // v126
      async draftSubmit(id) { const all = draftsDb(), d = all[id]; if (!d) throw new Error('지도를 찾지 못했어요.'); d.status = 'submitted'; d.submitted_at = new Date().toISOString(); write('gogo_map_drafts', JSON.stringify(all)); },
      async adminDrafts(status) { if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.'); return Object.values(draftsDb()).filter(d => !status || d.status === status).sort((a, b) => (b.submitted_at || b.updated_at).localeCompare(a.submitted_at || a.updated_at)).map(({ data, ...r }) => r); },
      async adminDraftSet(id, patch) { if (!Hub.isAdmin()) throw new Error('관리자만 바꿀 수 있어요.'); const all = draftsDb(); if (all[id]) Object.assign(all[id], patch, { updated_at: new Date().toISOString() }); write('gogo_map_drafts', JSON.stringify(all)); },
      /* ---- v124 RPG 맵 만들기 (체험 모드: 이 브라우저에만) ---- */
      async mapList() { const m = mapsDb(); return Object.values(m).map(x => ({ id: x.id, name: x.name, updated_at: x.updated_at })); },
      async mapGet(id) { const m = mapsDb(); return m[id] || null; },
      async mapAll() { return Object.values(mapsDb()).map(x => ({ id: x.id, name: x.name, data: x.data })); },   // v134 게임이 시작할 때 공식 맵 전부
      async mapSave(id, name, data) { if (!Hub.isAdmin()) throw new Error('관리자만 저장할 수 있어요.'); const m = mapsDb(); m[id] = { id, name, data, updated_at: new Date().toISOString() }; write('gogo_rpg_maps', JSON.stringify(m)); },
      async mapDelete(id) { if (!Hub.isAdmin()) throw new Error('관리자만 지울 수 있어요.'); const m = mapsDb(); delete m[id]; write('gogo_rpg_maps', JSON.stringify(m)); },
      async adminOverview() {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        return overviewFrom(Object.values(db().users), db().records, db().comments || [], db().chat || []);
      },
      /* ---- v35 실시간 접속자 (체험: 이 브라우저 안 저장소 'gogogogo.demo.online' — 탭끼리 같이 보도록 매번 새로 읽음) ---- */
      async onlinePing(c, game, mobile) {
        const OK = 'gogogogo.demo.online'; let o = {}; try { o = JSON.parse(localStorage.getItem(OK) || '{}') || {}; } catch (e) { o = {}; }
        const now = Date.now(), r = o[c], g = /^[a-z0-9_-]{2,30}$/.test(game || '') ? game : '';
        if (!r || now - r.last_seen > 600000) o[c] = { client_id: c, user_id: Hub.user ? Hub.user.id : null, game: g, mobile: !!mobile, started_at: now, game_at: now, last_seen: now };
        else Object.assign(r, { user_id: Hub.user ? Hub.user.id : null, mobile: !!mobile, game_at: r.game !== g ? now : r.game_at, game: g, last_seen: now });
        Object.keys(o).forEach(k => { if (now - o[k].last_seen > 600000) delete o[k]; });
        try { localStorage.setItem(OK, JSON.stringify(o)); } catch (e) { /* noop */ }
      },
      async onlineLeave(c) { const OK = 'gogogogo.demo.online'; try { const o = JSON.parse(localStorage.getItem(OK) || '{}') || {}; delete o[c]; localStorage.setItem(OK, JSON.stringify(o)); } catch (e) { /* noop */ } },
      async adminOnline() {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        let o = {}; try { o = JSON.parse(localStorage.getItem('gogogogo.demo.online') || '{}') || {}; } catch (e) { o = {}; }
        const d = db(), now = Date.now(), iso = t => new Date(t).toISOString();
        let users = d.users; try { users = (JSON.parse(localStorage.getItem('gogogogo.demo.v2')) || d).users || d.users; } catch (e) { /* noop */ }
        return Object.values(o).filter(r => now - r.last_seen < 120000).sort((a, b) => a.started_at - b.started_at)
          .map(r => ({ client_id: r.client_id, user_id: r.user_id, nickname: r.user_id && users[r.user_id] ? users[r.user_id].nickname : '손님', game: r.game, mobile: r.mobile, started_at: iso(r.started_at), game_at: iso(r.game_at), last_seen: iso(r.last_seen), server_now: iso(now) }));
      },
      /* ---- v68 무단 이탈 기록 (관리자만 봄) ---- */
      async logQuit(r) {
        if (!Hub.user) return; const d = db(); d.quits = d.quits || [];
        d.quits.push(Object.assign(quitRow(r), { id: Date.now() + Math.random(), user_id: Hub.user.id, created_at: new Date().toISOString() }));
        if (d.quits.length > 500) d.quits = d.quits.slice(-500); persist();
      },
      async adminQuits(f) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        f = f || {}; const d = db();
        return (d.quits || []).filter(q => !f.game || q.game_id === f.game).slice().reverse().slice(0, f.limit || 500)
          .map(q => { const a = d.users[q.quitter] || {}, b = d.users[q.user_id] || {}; return Object.assign({}, q, { q_nick: a.nickname || q.quitter_nick || '손님', q_user: a.username || '', r_nick: b.nickname || '?', r_user: b.username || '' }); });
      },
      async adminDeleteQuit(id) { if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.'); const d = db(); d.quits = (d.quits || []).filter(q => q.id !== id); persist(); },
      /* ---- v33 로그인 팝업 배너 (한 개) ---- */
      /* ---- v75 시즌 1위 보상 (체험 모드: 이 브라우저 안에서 같은 규칙으로 계산) ---- */
      async seasonSettle() {
        if (!Hub.user) return 0;
        const d = db(); d.awards = d.awards || []; d.settled = d.settled || {};
        let n = 0;
        for (const s of Hub.seasonList()) {
          if (s.current || d.settled[s.key]) continue;
          const t0 = Date.parse(s.start), t1 = Date.parse(s.end), ok = r => { const t = Date.parse(r.played_at), u = d.users[r.user_id]; return t >= t0 && t < t1 && u && !u.banned && u.username !== DEMO_ADMIN && u.role !== 'admin'; };
          const recs = d.records.filter(ok), win = {};
          recs.filter(r => !Hub.SEASON_SKIP.includes(r.game_id) && r.game_id !== 'scfight' && r.score > 0).forEach(r => {
            const w = win[r.game_id]; if (!w || r.score > w.score || (r.score === w.score && r.played_at < w.at)) win[r.game_id] = { user_id: r.user_id, score: r.score, at: r.played_at };
          });
          const fw = {}; recs.filter(r => r.game_id === 'scfight' && r.result === 'win').sort((a, b) => (a.played_at < b.played_at ? -1 : 1)).forEach(r => { const x = fw[r.user_id] || (fw[r.user_id] = { n: 0, at: '' }); x.n++; x.at = r.played_at; });
          const fb = Object.keys(fw).sort((a, b) => fw[b].n - fw[a].n || (fw[a].at < fw[b].at ? -1 : 1))[0];
          if (fb) win.scfight = { user_id: fb, score: fw[fb].n };
          Object.keys(win).forEach(g => {
            const w = win[g], u = d.users[w.user_id];
            d.awards.push({ id: Date.now() + Math.random(), season: s.key, game_id: g, user_id: w.user_id, score: w.score, points: Hub.SEASON_POINTS, notified: false, created_at: new Date().toISOString() });
            u.points += Hub.SEASON_POINTS; u.earned = (u.earned || 0) + Hub.SEASON_POINTS; n++;
          });
          if (s.key === '2026-11') Hub._guguTopOf(recs).filter(x => x.rank > 1).forEach(x => {   // v211 구구단 이벤트 2등 150P · 3등 100P
            const pts = x.rank === 2 ? 150 : 100, u = d.users[x.user_id];
            d.awards.push({ id: Date.now() + Math.random(), season: s.key, game_id: 'gugu#' + x.rank, user_id: x.user_id, score: x.score, points: pts, notified: false, created_at: new Date().toISOString() });
            u.points += pts; u.earned = (u.earned || 0) + pts; n++;
          });
          d.settled[s.key] = new Date().toISOString();
        }
        persist(); if (n) setUser(pub(d.users[Hub.user.id]));
        return n;
      },
      async dailyRows(game, day) {   // v429 오늘의 도전 (js/today.js): 그날 도전 기록을 낸 순서대로
        return db().records.filter(r => r.game_id === game && r.extra && r.extra.daily === day).map(r => ({ user_id: r.user_id, dv: r.extra.dv }));
      },
      async stampWeek(days) {   // v429 이번 주 도장: { days: 도장 찍힌 날, done, paid: 방금 받은 포인트 }
        const d = db(), u = me(), got = [...new Set(d.records.filter(r => r.user_id === u.id).map(r => new Date(Date.parse(r.played_at) + 9 * 3600e3).toISOString().slice(0, 10)))].filter(x => days.includes(x)).sort();
        const k = u.id + '|' + days[0]; d.stampPaid = d.stampPaid || {}; let paid = 0;
        if (got.length >= 3 && !d.stampPaid[k]) { d.stampPaid[k] = 1; paid = 10; u.points += 10; u.earned = (u.earned || 0) + 10; persist(); setUser(pub(u)); }
        return { days: got, done: !!d.stampPaid[k], paid };
      },
      async topSince(game, since, n, until) {   // v211 12월 이벤트 랭킹: since 이후 기록만, 사람마다 최고 n명
        const d = db(), t = Date.parse(since);
        const rows = Hub._topPer(d.records.filter(r => r.game_id === game && r.score > 0 && Date.parse(r.played_at) >= t && (!until || Date.parse(r.played_at) < Date.parse(until)) && d.users[r.user_id] && !d.users[r.user_id].banned), n || 5);
        return rows.map(x => { const u = d.users[x.user_id] || {}; return Object.assign(x, { nickname: u.nickname || '?', avatar: u.avatar }); });
      },
      async myBestSince(game, since, until) {
        if (!Hub.user) return null; const t = Date.parse(since);
        const s = db().records.filter(r => r.game_id === game && r.user_id === Hub.user.id && Date.parse(r.played_at) >= t && (!until || Date.parse(r.played_at) < Date.parse(until))).map(r => r.score);
        return s.length ? Math.max(...s) : null;
      },
      async guguTop() {   // v211: 11월 신호등 구구단 이벤트 1~3등 [{rank, nickname, score}]
        const d = db(), t0 = Date.parse('2026-11-01T00:00:00+09:00'), t1 = Date.parse('2026-12-01T00:00:00+09:00');
        const recs = d.records.filter(r => { const t = Date.parse(r.played_at), u = d.users[r.user_id]; return t >= t0 && t < t1 && u && !u.banned && u.username !== DEMO_ADMIN && u.role !== 'admin'; });
        return Hub._guguTopOf(recs).map(x => ({ rank: x.rank, nickname: (d.users[x.user_id] || {}).nickname || '?', score: x.score }));
      },
      async seasonInbox() { if (!Hub.user) return []; return (db().awards || []).filter(a => a.user_id === Hub.user.id && !a.notified); },
      async noteInbox() { return []; },   // v119 쪽지 (체험 모드엔 없음)
      async noteAck() {},
      async seasonAck(ids) { const d = db(); (d.awards || []).forEach(a => { if (Hub.user && a.user_id === Hub.user.id && ids.includes(a.id)) a.notified = true; }); persist(); },
      async adminSeasonAwards(season) {
        if (!Hub.isAdmin()) throw new Error('관리자만 볼 수 있어요.');
        const d = db();
        return (d.awards || []).filter(a => a.season === season).map(a => { const u = d.users[a.user_id] || {}; return Object.assign({}, a, { nickname: u.nickname || '?', username: u.username || '' }); });
      },
      async seasonSettledAt(season) { return (db().settled || {})[season] || null; },
      /* ---- v33 ---- */
      async getBanner() { return db().banner || null; },
      async saveBanner(b) {
        if (!Hub.isAdmin()) throw new Error('관리자만 할 수 있어요.');
        const d = db(); d.banner = Object.assign(cleanBanner(b), { updated_at: new Date().toISOString() }); persist(); return d.banner;
      }
    };
    function withUser(d, x) { const u = d.users[x.user_id] || {}; return Object.assign({}, x, { nickname: u.nickname || '?', avatar: u.avatar, username: u.username }); }
  }

  /* ---------------- 온라인 모드 (Supabase) ---------------- */
  function Online() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    let seasonOff = false;   // v75 시즌 표가 없으면 다시 묻지 않음
    let lbAt = true;         // v76 leaderboard.best_at 있음
    Hub._sb = sb;
    const email = id => id + '@' + (cfg.idDomain || 'gogogogo.game');
    const PKEY = 'gogogogo.profile', QKEY = 'gogogogo.pending';
    const COLS = 'id,username,nickname,points,earned,avatar,owned', COLS2 = COLS + ',role,banned';
    let newCols = true;   // DB가 아직 옛 버전이면 role·banned 없이 읽음
    const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
    const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* noop */ } };
    const isNet = err => !navigator.onLine || /fetch|network|load failed|timeout/i.test((err && err.message) || '');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const CCOLS = 'id,game_id,user_id,kind,body,rating,hidden,created_at,profiles(nickname,avatar)';
    const MCOLS = 'id,game_id,user_id,body,created_at,profiles(nickname,avatar)';
    const flat = x => { const p = x.profiles || {}; const o = Object.assign({}, x, { nickname: p.nickname || '?', avatar: p.avatar, username: p.username }); delete o.profiles; return o; };
    // v529 관리자 화면의 아이디(@): 공개 표 대신 관리자 전용 함수(admin_members)에서 받아 채움
    let idMap = null, idAt = 0;
    async function fillIds(rows, key) {
      if (!Hub.user || Hub.user.role !== 'admin' || !rows.length) return rows;
      if (!idMap || Date.now() - idAt > 60000) { const { data } = await sb.rpc('admin_members'); if (data) { idMap = {}; data.forEach(m => { idMap[m.id] = m.username; }); idAt = Date.now(); } }
      rows.forEach(r => { r.username = (idMap && idMap[r[key || 'user_id']]) || ''; }); return rows;
    }
    const row = rec => ({ game_id: rec.game_id, score: rec.score, duration_sec: rec.duration_sec, extra: rec.extra || {}, result: rec.result || null, points_delta: clampDelta(rec.points_delta) });
    const friendly = (err, fallback) => {
      const m = (err && err.message) || '';
      if (/column .* does not exist|function .* does not exist|schema cache|relation .* does not exist|Could not find/i.test(m)) return 'DB가 최신이 아니에요. Supabase SQL Editor에서 schema.sql을 다시 실행해 주세요.';
      if (/row-level security/i.test(m)) return '이용이 정지된 계정이거나 권한이 없어요.';
      if (/[가-힣]/.test(m) && !/[a-z]{6,}/i.test(m)) return m;     // 서버가 보낸 한글 안내 그대로
      return isNet(err) ? '인터넷 연결 후 다시 시도해 주세요.' : fallback + (m ? ': ' + m : '');
    };

    async function loadProfile(uid) {
      if (!uid) { lsSet(PKEY, null); return setUser(null); }
      let { data, error } = await sb.rpc('my_profile');   // v529 아이디·역할·포인트는 본인 것만 서버 함수로 받음 (남에게는 안 보임 · supabase/privacy_v529.sql)
      if (error && /my_profile|PGRST202/.test((error.code || '') + (error.message || ''))) ({ data, error } = await sb.from('profiles').select(newCols ? COLS2 : COLS).eq('id', uid).single());   // 서버에 함수가 아직 없으면 예전처럼
      else if (!error && !(data && data.id === uid)) error = { message: '프로필 없음' };
      if (error && newCols && /column/i.test(error.message || '')) { newCols = false; ({ data, error } = await sb.from('profiles').select(COLS).eq('id', uid).single()); }
      if (error) {
        const cached = lsGet(PKEY, null);
        if (isNet(error) && cached && cached.id === uid) return setUser(cached);   // 오프라인이면 마지막 프로필 유지
        console.error(error);
        if (/column/i.test(error.message || '')) Hub.lastError = friendly(error, '');
        return setUser(null);
      }
      lsSet(PKEY, data); setUser(data);
    }

    // 오프라인에서 끝낸 판은 기기에 모아 두었다가 연결되면 순서대로 저장
    let flushing = false;
    async function flush() {
      if (flushing || !Hub.user || !navigator.onLine) return;
      flushing = true;
      try {
        let q = lsGet(QKEY, []), sent = 0;
        while (q.length) {
          const item = q.find(x => x.user_id === Hub.user.id); if (!item) break;
          if (sent) await wait(3500); // 서버의 '3초 간격' 규칙
          const { error } = await sb.from('play_records').insert(row(item));
          if (error && isNet(error)) break;
          q = lsGet(QKEY, []).filter(x => x.qid !== item.qid); lsSet(QKEY, q); sent++;
        }
        if (sent) await loadProfile(Hub.user.id);
      } finally { flushing = false; }
    }
    window.addEventListener('online', () => flush());
    Hub.pendingCount = () => lsGet(QKEY, []).filter(x => Hub.user && x.user_id === Hub.user.id).length;

    return {
      async init() {
        const { data } = await sb.auth.getSession();
        Hub._token = data.session ? data.session.access_token : null;   // v35: 창을 닫을 때 보내는 요청에 씀
        await loadProfile(data.session && data.session.user.id);
        sb.auth.onAuthStateChange((ev, session) => {
          Hub._token = session ? session.access_token : null;
          if (ev === 'SIGNED_OUT') { lsSet(PKEY, null); setUser(null); }
          else if (ev === 'SIGNED_IN' && session && (!Hub.user || Hub.user.id !== session.user.id)) setTimeout(() => loadProfile(session.user.id), 0);
        });
        this.loadPrices().catch(() => {});
        flush();
      },
      async signUp(a) {
        const { username, password, nickname } = check({ ...a, signup: true });
        if (await this.nickTaken(nickname)) throw new Error('이미 다른 사람이 쓰는 닉네임이에요.');   // v284·v285
        const { data, error } = await sb.auth.signUp({ email: email(username), password, options: { data: { username, nickname } } });
        if (error) throw new Error(/registered|exists/i.test(error.message) ? '이미 사용 중인 아이디예요.' : '가입하지 못했어요: ' + error.message);
        if (!data.session) throw new Error('가입은 됐지만 로그인되지 않았어요. Supabase에서 이메일 확인(Confirm email)을 꺼 주세요.');
        await loadProfile(data.user.id);
        if (!Hub.user && Hub.lastError) throw new Error(Hub.lastError);
      },
      async signIn(a) {
        const { username, password } = check(a);
        const { data, error } = await sb.auth.signInWithPassword({ email: email(username), password });
        if (error) throw new Error(isNet(error) ? '인터넷에 연결되어 있지 않아요. 연결 후 다시 로그인해 주세요.' : '아이디 또는 비밀번호가 맞지 않아요.');
        await loadProfile(data.user.id);
        if (!Hub.user && Hub.lastError) throw new Error(Hub.lastError);
        flush();
      },
      async signOut() { await sb.auth.signOut(); lsSet(PKEY, null); setUser(null); },
      async nickTaken(nickname) {   // v285 대소문자 무시 · ilike 의 % _ \ 는 글자 그대로
        const { data, error } = await sb.from('profiles').select('id').ilike('nickname', String(nickname).replace(/[\\%_]/g, c => '\\' + c)).limit(1);
        if (error) throw new Error(isNet(error) ? '인터넷에 연결되어 있지 않아요.' : '닉네임을 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
        return !!(data && data.length);
      },
      async submitScore(rec) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const prevBest = (await this.myBest(rec.game_id)) || 0, before = Hub.user.points, r = row(rec);
        const { error } = await sb.from('play_records').insert(r);
        if (error && isNet(error)) {
          const q = lsGet(QKEY, []);
          q.push({ qid: Date.now() + '-' + Math.random().toString(36).slice(2, 7), user_id: Hub.user.id, ...r });
          lsSet(QKEY, q.slice(-200));
          return { queued: true, delta: r.points_delta, gained: Math.max(-before, r.points_delta), best: Math.max(prevBest, rec.score), newBest: false };
        }
        if (error) throw new Error(friendly(error, '기록을 저장하지 못했어요'));
        await loadProfile(Hub.user.id);
        return { delta: r.points_delta, gained: Hub.user ? Hub.user.points - before : 0, best: Math.max(prevBest, rec.score), newBest: rec.score > prevBest };
      },
      // v145 skillcom RPG 골드 ↔ 포인트 (supabase/rpg_exchange_v145.sql) — 골드는 서버에 저장된 캐릭터에서 서버가 직접 빼고 더함
      async rpgExchangeToday() {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.rpc('rpg_exchange_today');
        if (error) throw new Error(/function|schema cache|does not exist/i.test(error.message) ? '교환 준비가 아직 안 됐어요 (관리자: rpg_exchange_v145.sql)' : friendly(error, '교환 정보를 불러오지 못했어요'));
        return data || { g2p_today: 0, p2g_today: 0 };
      },
      async rpgExchange(dir, pts) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.rpc('rpg_exchange', { p_dir: dir, p_points: Math.floor(+pts || 0) });
        if (error) throw new Error(/function|schema cache|does not exist/i.test(error.message) ? '교환 준비가 아직 안 됐어요 (관리자: rpg_exchange_v145.sql)' : (error.message || '교환하지 못했어요'));
        await loadProfile(Hub.user.id);
        return data;
      },
      async resetStats(game) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.from('play_records').delete().eq('user_id', Hub.user.id).eq('game_id', game).select('id');
        if (error) throw new Error(friendly(error, '초기화하지 못했어요'));
        lsSet(QKEY, lsGet(QKEY, []).filter(x => !(x.user_id === Hub.user.id && x.game_id === game)));
        return (data || []).length;
      },
      // v134 기록의 extra 안 숫자(예: RPG 환생 횟수 reb) 1위 — 같은 값이면 먼저 낸 사람
      async extraTop(game, key) {
        const { data, error } = await sb.from('play_records').select('user_id,extra,played_at').eq('game_id', game).gt('extra->' + key, 0)   // v257 값 있는 기록만 (없는 줄까지 정렬하면 25초 넘게 걸림)
          .order('extra->' + key, { ascending: false, nullsFirst: false }).order('played_at', { ascending: true }).limit(1);
        if (error) throw error;
        const r = data && data[0], v = r && r.extra ? +r.extra[key] || 0 : 0;
        if (!v) return null;
        const { data: ps } = await sb.from('profiles').select('nickname').eq('id', r.user_id).limit(1);
        return { user_id: r.user_id, nickname: (ps && ps[0] && ps[0].nickname) || '?', value: v };
      },
      // v296 계급전 (supabase/game_rank_v296.sql) — 오류 문구는 서버가 한국어로 보냄
      async gameRankFind(game, size, nick, dev) { const { data, error } = await sb.rpc('game_rank_find', { p_game: game, p_size: size, p_nick: nick, p_dev: dev }); if (error) throw new Error(error.message); return data; },
      async gameRankCancel() { const { data, error } = await sb.rpc('game_rank_cancel'); if (error) throw new Error(error.message); return data; },
      async gameRankStart(match) { const { data, error } = await sb.rpc('game_rank_start', { p_match: match }); if (error) throw new Error(error.message); return data; },
      async gameRankReport(match, result) { const { data, error } = await sb.rpc('game_rank_report', { p_match: match, p_result: result }); if (error) throw new Error(error.message); return data; },
      async gameRankAi(game, level, result, sec) { const { data, error } = await sb.rpc('game_rank_ai', { p_game: game, p_level: level, p_result: result, p_sec: sec }); if (error) throw new Error(error.message); return data; },
      async gameRankMe() { const { data, error } = await sb.rpc('game_rank_me'); if (error) throw new Error(error.message); return data || {}; },
      // v296 대전 게임 8종 계급 카드: 1·2등 + 내 계급·등수 (supabase/game_rank_v296.sql 의 game_rank_top · game_rank 표)
      async gameRankCard(game) {
        const { data: top, error } = await sb.rpc('game_rank_top', { p_game: game, p_n: 2 });
        if (error) throw error;
        let me = null, mePos = 0;
        if (Hub.user) {
          const { data: mine } = await sb.from('game_rank').select('pts,w,l,d').eq('user_id', Hub.user.id).eq('game_id', game).limit(1);
          me = mine && mine[0] && (mine[0].w + mine[0].l + mine[0].d) > 0 ? mine[0] : null;
          if (me) { const { count } = await sb.from('game_rank').select('user_id', { count: 'exact', head: true }).eq('game_id', game).gt('pts', me.pts); mePos = (count || 0) + 1; }
        }
        return { top: top || [], me, mePos };
      },
      async rankTop(n) {   // v246 RPG 계급 대전 순위 (supabase/rpg_rank_v245.sql 의 rpg_rank_top)
        const { data, error } = await sb.rpc('rpg_rank_top', { p_n: n || 3 });
        if (error) throw error;
        return data || [];
      },
      async extraTopN(game, key, n) {   // v176 상위 n명 (한 사람 한 번) · v259 값 칸만 · 80줄씩 나눠 받기 (한 번에 400줄은 3~25초 걸림)
        const seen = new Set(), top = []; n = n || 10;
        for (let off = 0; off < 400 && top.length < n; off += 80) {
          const { data, error } = await sb.from('play_records').select('user_id,played_at,v:extra->' + key).eq('game_id', game).gt('extra->' + key, 0)
            .order('extra->' + key, { ascending: false, nullsFirst: false }).order('played_at', { ascending: true }).range(off, off + 79);
          if (error) throw error;
          (data || []).forEach(r => { const v = +r.v || 0; if (!v || seen.has(r.user_id) || top.length >= n) return; seen.add(r.user_id); top.push({ user_id: r.user_id, value: v }); });
          if (!data || data.length < 80) break;
        }
        if (!top.length) return [];
        const { data: ps } = await sb.from('profiles').select('id,nickname').in('id', top.map(t => t.user_id));
        const nm = {}; (ps || []).forEach(p => { nm[p.id] = p.nickname; });
        return top.map(t => Object.assign(t, { nickname: nm[t.user_id] || '?' }));
      },
      async myBest(game) {
        if (!Hub.user) return null;
        const { data } = await sb.from('play_records').select('score').eq('user_id', Hub.user.id).eq('game_id', game).order('score', { ascending: false }).limit(1);
        return (data && data[0] && data[0].score) || 0;
      },
      async myStats() {
        if (!Hub.user) return null;
        const { data, error } = await sb.from('play_records').select('game_id,score,result,duration_sec,played_at').eq('user_id', Hub.user.id).order('played_at', { ascending: false }).limit(1000);
        if (error) throw error;
        return summarize(data);
      },
      async leaderboard(game, limit) {
        // v76: 같은 점수면 그 점수를 먼저 낸 사람이 위 (best_at, supabase/rank_v76.sql). 아직 SQL 전이면 예전 정렬
        if (lbAt) {
          const r = await sb.from('leaderboard').select('user_id,nickname,best_score,plays,avatar,best_at').eq('game_id', game).order('best_score', { ascending: false }).order('best_at', { ascending: true }).limit(limit || 10);
          if (!r.error) return r.data;
          if (!/best_at|column/i.test(r.error.message || '')) throw r.error;
          lbAt = false;
        }
        const { data, error } = await sb.from('leaderboard').select('user_id,nickname,best_score,plays,avatar').eq('game_id', game).order('best_score', { ascending: false }).limit(limit || 10);
        if (error) throw error;
        return data;
      },
      // v75: 이번 시즌(since 이후) 기록 — 점수 1등 한 줄, wins 면 승리 기록 전부(최대 5000)
      async seasonRows(game, since, wins) {
        let q = sb.from('play_records').select('user_id,score,played_at').eq('game_id', game).gte('played_at', since);
        q = wins ? q.eq('result', 'win').order('played_at', { ascending: true }).limit(5000) : q.order('score', { ascending: false }).order('played_at', { ascending: true }).limit(1);   // v76 같은 점수면 먼저 낸 사람
        const { data, error } = await q;
        if (error) throw error;
        const rows = data || [], ids = [...new Set(rows.map(r => r.user_id))];
        if (!ids.length) return [];
        const names = {};
        if (!wins) {
          const { data: ps } = await sb.from('profiles').select('id,nickname').in('id', ids);
          (ps || []).forEach(p => { names[p.id] = p.nickname; });
        }
        return rows.map(r => ({ user_id: r.user_id, score: r.score, played_at: r.played_at, nickname: names[r.user_id] || '?' }));
      },
      async nicknames(ids) {
        if (!ids.length) return {};
        const { data } = await sb.from('profiles').select('id,nickname').in('id', ids);
        const o = {}; (data || []).forEach(p => { o[p.id] = p.nickname; }); return o;
      },
      async pointRanking(limit) {
        const { data, error } = await sb.from('profiles').select('id,nickname,earned,avatar').order('earned', { ascending: false }).limit(limit || 10);
        if (error) throw error;
        return data.map(d => ({ user_id: d.id, nickname: d.nickname, earned: d.earned, avatar: d.avatar }));
      },
      async loadPrices() {
        const { data, error } = await sb.from('shop_items').select('id,price');
        if (error) throw error;
        serverPrices = {}; (data || []).forEach(r => { serverPrices[r.id] = r.price; });
        return serverPrices;
      },
      async chooseGender(g) {   // v112 (supabase/gender_v112.sql)
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        if (g !== 'm' && g !== 'f') throw new Error('남자 또는 여자를 골라 주세요.');
        const { error } = await sb.rpc('choose_gender', { p_g: g });
        if (error) throw new Error(/function|schema/i.test(error.message || '') ? '선생님이 서버 설정(gender_v112.sql)을 마치면 고를 수 있어요.' : friendly(error, '고르지 못했어요'));
        await loadProfile(Hub.user.id);
      },
      async changeGender() {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { error } = await sb.rpc('change_gender');
        if (error) throw new Error(/function|schema/i.test(error.message || '') ? '선생님이 서버 설정(gender_v112.sql)을 마치면 쓸 수 있어요.' : friendly(error, '바꾸지 못했어요'));
        await loadProfile(Hub.user.id);
      },
      async changeNickname(n) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const nickname = cleanNick(n);
        if (nickname.length < 2 || nickname.length > 10) throw new Error('닉네임은 2~10자로 정해 주세요.');
        if (window.GoFilter && window.GoFilter.has(nickname)) throw new Error('닉네임에 쓸 수 없는 말이 들어 있어요.');
        const { error } = await sb.rpc('change_nickname', { p_nick: nickname });
        if (error) throw new Error(friendly(error, '닉네임을 바꾸지 못했어요'));
        await loadProfile(Hub.user.id);
      },
      async buyItem(id) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { error } = await sb.rpc('buy_item', { p_item: id });
        if (error) throw new Error(friendly(error, '구입하지 못했어요'));
        await loadProfile(Hub.user.id);
      },
      async setAvatar(av) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        av = validateAvatar(av);
        const send = Object.assign({}, av); if (send.bg == null) delete send.bg; delete send.g;   // v112 성별(g)은 서버가 그대로 지킴   // 배경이 없으면 보내지 않음 (DB가 옛 버전이어도 착용 가능)
        const { error } = await sb.rpc('set_avatar', { p_avatar: send });
        if (error) throw new Error(friendly(error, '착용하지 못했어요'));
        await loadProfile(Hub.user.id);
      },
      /* ---- v88 내 방 · 방명록 · 방문 수 · 프로필 (supabase/room_v88.sql) ---- */
      async profileOf(key) {
        key = String(key || ''); const byId = /^[0-9a-f-]{36}$/i.test(key);
        const mine = Hub.user && (key === Hub.user.id || key.toLowerCase() === Hub.user.username);   // v529 남의 방은 번호나 닉네임으로 찾음 (아이디로는 못 찾음)
        const q = cols => { let x = sb.from('profiles').select(cols); x = mine ? x.eq('id', Hub.user.id) : byId ? x.eq('id', key) : x.eq('nickname', key); return x.maybeSingle(); };
        let { data, error } = await q('id,nickname,avatar,earned,owned,room');
        Hub.noRoom = !!(error && /room/i.test(error.message || ''));
        if (Hub.noRoom) ({ data, error } = await q('id,nickname,avatar,earned,owned'));
        if (error) throw new Error(friendly(error, '프로필을 불러오지 못했어요'));
        if (!data) return null;
        return Object.assign({}, data, { username: mine ? Hub.user.username : '', avatar: AV.normalize(data.avatar), room: normRoom(data.room) });
      },
      async userStats(uid) {
        const { data, error } = await sb.from('play_records').select('game_id,score,result,duration_sec,played_at').eq('user_id', uid).order('played_at', { ascending: false }).limit(1000);
        if (error) throw new Error(friendly(error, '전적을 불러오지 못했어요'));
        return summarize(data || []);
      },
      async saveRoom(room) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const r = normRoom(room);
        const { error } = await sb.rpc('save_room', { p_room: r });
        if (error) throw new Error(/save_room|function/i.test(error.message || '') ? '내 방 저장 칸이 아직 없어요. 관리자가 supabase/room_v88.sql 을 실행해야 해요.' : friendly(error, '방을 저장하지 못했어요'));
        return r;
      },
      async roomVisit(owner) {
        const { data, error } = await sb.rpc('room_visit', { p_owner: owner });
        if (error) return { today: 0, total: 0, off: true };
        return data || { today: 0, total: 0 };
      },
      async guestList(owner) {
        const { data, error } = await sb.from('guestbook').select('id,owner,user_id,body,hidden,created_at,profiles!guestbook_user_id_fkey(nickname,avatar)').eq('owner', owner).order('created_at', { ascending: false }).limit(100);
        if (error) { Hub.noGuest = true; return []; }
        return (data || []).map(flat);
      },
      async guestAdd(owner, body) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.from('guestbook').insert({ owner, body: cleanText(body, GUEST_MAX) }).select('id,owner,user_id,body,hidden,created_at,profiles!guestbook_user_id_fkey(nickname,avatar)').single();
        if (error) throw new Error(friendly(error, '방명록을 쓰지 못했어요'));
        return flat(data);
      },
      async guestDelete(id) { const { error } = await sb.from('guestbook').delete().eq('id', id); if (error) throw new Error(friendly(error, '지우지 못했어요')); },
      async guestHide(id, v) { const { error } = await sb.from('guestbook').update({ hidden: !!v }).eq('id', id); if (error) throw new Error(friendly(error, '바꾸지 못했어요')); },
      /* ---- 옷장: 코디 3칸 (profiles.outfits) ---- */
      async getOutfits() {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.from('profiles').select('outfits').eq('id', Hub.user.id).single();
        if (error) throw new Error(friendly(error, '코디를 불러오지 못했어요'));
        return normOutfits(data && data.outfits);
      },
      async saveOutfits(list) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const out = normOutfits(list);
        const { error } = await sb.rpc('save_outfits', { p_outfits: out });
        if (error) throw new Error(friendly(error, '코디를 저장하지 못했어요'));
        return out;
      },
      /* ---- 댓글 · 피드백 ---- */
      async listComments(game) {
        const { data, error } = await sb.from('comments').select(CCOLS).eq('game_id', game).order('created_at', { ascending: false }).limit(50);
        if (error) throw new Error(friendly(error, '댓글을 불러오지 못했어요'));
        return data.map(flat);
      },
      async addComment(c) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const row = { game_id: c.game_id, kind: c.kind === 'feedback' ? 'feedback' : 'comment', body: cleanText(c.body, COMMENT_MAX), rating: c.kind === 'feedback' && c.rating ? Math.max(1, Math.min(5, c.rating | 0)) : null };
        const { data, error } = await sb.from('comments').insert(row).select(CCOLS).single();
        if (error) throw new Error(friendly(error, '댓글을 올리지 못했어요'));
        return flat(data);
      },
      async deleteComment(id) {
        const { error } = await sb.from('comments').delete().eq('id', id);
        if (error) throw new Error(friendly(error, '지우지 못했어요'));
      },
      async setCommentHidden(id, hidden) {
        const { error } = await sb.from('comments').update({ hidden: !!hidden }).eq('id', id);
        if (error) throw new Error(friendly(error, '바꾸지 못했어요'));
      },
      // v32: 관리자 '반영여부' 체크. 서버에 resolved 열이 없으면(supabase/feedback_v32.sql 실행 전) 안내
      async setResolved(kind, id, v) {
        const { error } = await sb.from(kind === 'chat' ? 'chat_messages' : kind === 'chatbad' ? 'chat_flagged' : 'comments').update({ resolved: !!v }).eq('id', id);
        if (error) throw new Error(/resolved/.test(error.message || '') ? '반영여부 칸이 아직 없어요. supabase/feedback_v32.sql 을 먼저 실행해 주세요.' : friendly(error, '바꾸지 못했어요'));
      },
      async adminComments(f) {
        f = f || {};
        const run = cols => { let q = sb.from('comments').select(cols).order('created_at', { ascending: false }).limit(f.limit || 300); if (f.game) q = q.eq('game_id', f.game); if (f.kind) q = q.eq('kind', f.kind); return q; };
        let { data, error } = await run(CCOLS + ',resolved');   // v32 반영여부 (열이 없으면 예전처럼)
        Hub.noResolved = !!error;
        if (error) ({ data, error } = await run(CCOLS));
        if (error) throw new Error(friendly(error, '댓글을 불러오지 못했어요'));
        return fillIds(data.map(flat));
      },
      /* ---- 채팅 ---- */
      async chatHistory(game, limit) {
        const { data, error } = await sb.from('chat_messages').select(MCOLS).eq('game_id', game).gte('created_at', chatSince()).order('created_at', { ascending: false }).limit(limit || 40);
        if (error) throw new Error(friendly(error, '채팅을 불러오지 못했어요'));
        return data.map(flat).reverse();
      },
      async chatSend(game, body) {
        if (!Hub.user) throw new Error('로그인이 필요해요.');
        const { data, error } = await sb.from('chat_messages').insert({ game_id: game, body: cleanText(body, CHAT_MAX) }).select(MCOLS).single();
        if (error) throw new Error(friendly(error, '보내지 못했어요'));
        return flat(data);
      },
      async adminChat(f) {
        f = f || {};
        const run = cols => { let q = sb.from('chat_messages').select(cols).gte('created_at', chatSince()).order('created_at', { ascending: false }).limit(f.limit || 300); if (f.game) q = q.eq('game_id', f.game); return q; };
        let { data, error } = await run(MCOLS + ',resolved');   // v32 반영여부 (열이 없으면 예전처럼)
        Hub.noResolved = !!error;
        if (error) ({ data, error } = await run(MCOLS));
        if (error) throw new Error(friendly(error, '채팅을 불러오지 못했어요'));
        return fillIds(data.map(flat));
      },
      async adminDeleteChat(id) {
        const { error } = await sb.from('chat_messages').delete().eq('id', id);
        if (error) throw new Error(friendly(error, '지우지 못했어요'));
      },
      // v293 비속어 채팅 보관함 (서버 표 chat_flagged · 관리자만). 표가 없으면(SQL 실행 전) 안내
      async adminChatFlagged(f) {
        f = f || {};
        let q = sb.from('chat_flagged').select('id,game_id,user_id,nickname,username,body,words,created_at,resolved').order('created_at', { ascending: false }).limit(f.limit || 500);
        if (f.game) q = q.eq('game_id', f.game);
        const { data, error } = await q;
        if (error) throw new Error(/chat_flagged/.test(error.message || '') ? '비속어 보관함이 아직 없어요. supabase/chat_2h_v293.sql 을 먼저 실행해 주세요.' : friendly(error, '보관함을 불러오지 못했어요'));
        return data;
      },
      async adminDeleteFlagged(id) {
        const { error } = await sb.from('chat_flagged').delete().eq('id', id);
        if (error) throw new Error(friendly(error, '지우지 못했어요'));
      },
      /* ---- 관리자 ---- */
      async adminMembers() {
        const { data, error } = await sb.rpc('admin_members');
        if (error) throw new Error(friendly(error, '회원 목록을 불러오지 못했어요'));
        return data;
      },
      async adminMember(uid, action, value) {
        const { error } = await sb.rpc('admin_update_member', { p_uid: uid, p_action: action, p_value: value == null ? null : String(value) });
        if (error) throw new Error(friendly(error, '바꾸지 못했어요'));
        if (Hub.user && uid === Hub.user.id) await loadProfile(uid);
      },
      // 한 게임의 모든 판 (1000개씩 나눠 받음, 최대 2만 판)
      async adminGameRecords(game) {
        const out = [];
        for (let from = 0; from < 20000; from += 1000) {
          const { data, error } = await sb.from('play_records').select('user_id,result,score,duration_sec,extra,played_at,profiles(nickname,avatar)').eq('game_id', game).order('id').range(from, from + 999);
          if (error) throw new Error(friendly(error, '기록을 불러오지 못했어요'));
          out.push(...data.map(flat)); if (data.length < 1000) break;
        }
        return fillIds(out);
      },
      /* ---- v304 아바타 작업실 (supabase/maker_avatar_v304.sql: avatar_studio 메이커 작업본 · avatar_applied 반영 기록) ---- */
      async studioGet() {
        if (!Hub.user) return null;
        const { data, error } = await sb.from('avatar_studio').select('*').eq('owner', Hub.user.id).maybeSingle();
        if (error) throw new Error(/avatar_studio/.test(error.message || '') ? '아바타 작업실 저장 표가 아직 없어요 (선생님이 준비 중이에요).' : friendly(error, '작업본을 불러오지 못했어요'));
        return data;
      },
      async studioSave(base, moves) {
        if (!Hub.user) throw new Error('로그인하면 저장할 수 있어요.');
        const { error } = await sb.from('avatar_studio').upsert({ owner: Hub.user.id, base, moves, updated_at: new Date().toISOString() });
        if (error) throw new Error(friendly(error, '저장하지 못했어요 (메이커만 저장할 수 있어요)'));
      },
      async studioList() {
        const { data, error } = await sb.from('avatar_studio').select('owner,base,moves,updated_at,profiles(nickname)').order('updated_at', { ascending: false });
        if (error) throw new Error(friendly(error, '작업본 목록을 불러오지 못했어요')); return data || [];
      },
      async studioApply(row) {
        const { error } = await sb.from('avatar_applied').insert({ base: row.base, moves: row.moves, from_owner: row.owner, from_nick: row.profiles ? row.profiles.nickname : null, applied_by: Hub.user && Hub.user.id });
        if (error) throw new Error(friendly(error, '반영하지 못했어요'));
      },
      async avatarApplied() {
        const { data, error } = await sb.from('avatar_applied').select('id,base,moves,from_nick,applied_at').order('id', { ascending: false }).limit(10);
        if (error) { console.warn('[hub] avatar_applied', error.message); return []; }
        return data || [];
      },
      /* ---- v125 메이커: 플레이어 지도 (supabase/rpg_map_drafts_v125.sql) ---- */
      async myMaps() {
        if (!Hub.user) return [];
        const { data, error } = await sb.from('rpg_map_drafts').select('id,title,status,admin_note,official_id,updated_at,submitted_at').eq('owner', Hub.user.id).order('id', { ascending: false });
        if (error) throw new Error(/rpg_map_drafts/.test(error.message || '') ? '지도 저장 표가 아직 없어요 (선생님이 준비 중이에요).' : friendly(error, '내 지도를 불러오지 못했어요'));
        return data || [];
      },
      async draftGet(id) { const { data, error } = await sb.from('rpg_map_drafts').select('*,profiles(nickname)').eq('id', id).maybeSingle(); if (error) throw new Error(friendly(error, '지도를 불러오지 못했어요')); return data; },
      async draftSave(id, title, data) {
        if (!Hub.user) throw new Error('로그인하면 저장할 수 있어요.');
        if (id) { const { error } = await sb.from('rpg_map_drafts').update({ title, data, status: 'draft' }).eq('id', id).select('id').single(); if (error) throw new Error(friendly(error, '저장하지 못했어요 (제출한 지도는 고칠 수 없어요)')); return id; }
        const { data: r, error } = await sb.from('rpg_map_drafts').insert({ title, data }).select('id').single();
        if (error) throw new Error(friendly(error, '저장하지 못했어요'));
        return r.id;
      },
      async draftDelete(id) { const { error } = await sb.from('rpg_map_drafts').delete().eq('id', id); if (error) throw new Error(friendly(error, '지우지 못했어요')); },
      async draftWithdraw(id) { const { data, error } = await sb.from('rpg_map_drafts').update({ status: 'draft' }).eq('id', id).select('status').single(); if (error) throw new Error(friendly(error, '회수하지 못했어요')); if (data.status !== 'draft') throw new Error('회수하지 못했어요 (v126 SQL 을 Run 해야 해요)'); },   // v126
      async draftSubmit(id) { const { error } = await sb.from('rpg_map_drafts').update({ status: 'submitted' }).eq('id', id).select('id').single(); if (error) throw new Error(friendly(error, '제출하지 못했어요')); },
      async adminDrafts(status) {
        let q = sb.from('rpg_map_drafts').select('id,owner,title,status,admin_note,official_id,updated_at,submitted_at,profiles(nickname)').order('submitted_at', { ascending: false, nullsFirst: false }).order('id', { ascending: false }).limit(300);
        if (status) q = q.eq('status', status);
        const { data, error } = await q; if (error) throw new Error(friendly(error, '지도 목록을 불러오지 못했어요')); return data || [];
      },
      async adminDraftSet(id, patch) { const { error } = await sb.from('rpg_map_drafts').update(patch).eq('id', id); if (error) throw new Error(friendly(error, '바꾸지 못했어요')); },
      /* ---- v124 RPG 맵 만들기 (supabase/rpg_maps_v124.sql: rpg_maps 표 · 읽기는 누구나 · 쓰기는 관리자) ---- */
      async mapList() {
        const { data, error } = await sb.from('rpg_maps').select('id,name,updated_at').order('id');
        if (error) throw new Error(/rpg_maps/.test(error.message || '') ? '맵 저장 표가 아직 없어요 (supabase/rpg_maps_v124.sql 을 Run 해 주세요).' : friendly(error, '맵 목록을 불러오지 못했어요'));
        return data || [];
      },
      async mapGet(id) { const { data, error } = await sb.from('rpg_maps').select('*').eq('id', id).maybeSingle(); if (error) throw new Error(friendly(error, '맵을 불러오지 못했어요')); return data; },
      async mapAll() {   // v134 게임이 시작할 때 공식 맵 전부 (칸 그림 포함 · 표가 없으면 빈 목록)
        const { data, error } = await sb.from('rpg_maps').select('id,name,data').order('id').limit(200);
        if (error) { console.warn('[hub] rpg_maps', error.message); return []; }
        return data || [];
      },
      async mapSave(id, name, data) {
        const { error } = await sb.from('rpg_maps').upsert({ id, name, data, updated_at: new Date().toISOString(), updated_by: Hub.user && Hub.user.id });
        if (error) throw new Error(friendly(error, '맵을 저장하지 못했어요'));
      },
      async mapDelete(id) { const { error } = await sb.from('rpg_maps').delete().eq('id', id); if (error) throw new Error(friendly(error, '맵을 지우지 못했어요')); },
      async adminOverview() {
        const { data, error } = await sb.rpc('admin_overview');
        if (error) throw new Error(friendly(error, '집계를 불러오지 못했어요'));
        return data;
      },
      /* ---- v35 실시간 접속자: 1분마다 기록 (supabase/online_v35.sql 의 online_ping · online_leave · admin_online) ---- */
      async onlinePing(c, game, mobile) {
        const { error } = await sb.rpc('online_ping', { p_client: c, p_game: game || '', p_mobile: !!mobile });
        if (error && /online_ping|function|schema cache/i.test(error.message || '')) Hub.noOnline = true;   // SQL 실행 전
      },
      // 창을 닫을 때: 페이지가 사라져도 끝까지 보내지도록 keepalive (실패해도 2분 뒤 목록에서 빠짐)
      onlineLeave(c) {
        try {
          fetch(cfg.supabaseUrl + '/rest/v1/rpc/online_leave', { method: 'POST', keepalive: true,
            headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + (Hub._token || cfg.supabaseAnonKey), 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_client: c }) }).catch(() => {});
        } catch (e) { /* noop */ }
      },
      async adminOnline() {
        const { data, error } = await sb.rpc('admin_online');
        if (error) throw new Error(/admin_online|function|schema cache/i.test(error.message || '') ? '실시간 접속자 기능이 아직 서버에 없어요. supabase/online_v35.sql 을 먼저 실행해 주세요.' : friendly(error, '접속자를 불러오지 못했어요'));
        return data || [];
      },
      /* ---- v68 무단 이탈 기록 (supabase/quit_v68.sql 의 quit_logs 표 · 학생은 못 읽고 관리자만 봄) ---- */
      async logQuit(r) {
        if (!Hub.user || quitOff) return;
        const row = quitRow(r); if (row.quitter && !/^[0-9a-f-]{36}$/i.test(row.quitter)) row.quitter = null;
        try {
          const { error } = await sb.from('quit_logs').insert(row);
          if (error) { if (/quit_logs|relation|schema cache|does not exist/i.test(error.message || '')) quitOff = true; console.warn('[gogo] 이탈 기록 안 됨', error.message); }
        } catch (e) { /* noop */ }
      },
      async adminQuits(f) {
        f = f || {};
        let q = sb.from('quit_logs').select('id,game_id,user_id,quitter,quitter_nick,kind,sec,extra,created_at').order('created_at', { ascending: false }).limit(f.limit || 500);
        if (f.game) q = q.eq('game_id', f.game);
        const { data, error } = await q;
        if (error) throw new Error(/quit_logs|relation|schema cache/i.test(error.message || '') ? '무단 이탈 표가 아직 없어요. supabase/quit_v68.sql 을 먼저 실행해 주세요.' : friendly(error, '이탈 기록을 불러오지 못했어요'));
        const ids = Array.from(new Set(data.flatMap(x => [x.user_id, x.quitter]).filter(Boolean))), who = {};
        if (ids.length) { const r = await sb.from('profiles').select('id,nickname').in('id', ids.slice(0, 300)); (r.data || []).forEach(p => { who[p.id] = p; }); await fillIds(r.data || [], 'id'); }
        return data.map(x => { const a = who[x.quitter] || {}, b = who[x.user_id] || {}; return Object.assign({}, x, { q_nick: a.nickname || x.quitter_nick || '손님', q_user: a.username || '', r_nick: b.nickname || '?', r_user: b.username || '' }); });
      },
      async adminDeleteQuit(id) {
        const { error } = await sb.from('quit_logs').delete().eq('id', id);
        if (error) throw new Error(friendly(error, '지우지 못했어요'));
      },
      /* ---- v75 시즌 1위 보상 (supabase/season_v75.sql: season_awards · season_settled 표, season_settle()·season_ack() 함수) ---- */
      async seasonSettle() {
        if (!Hub.user || seasonOff) return 0;
        const { data, error } = await sb.rpc('season_settle');
        if (error) { if (/season_|function|schema cache|does not exist/i.test(error.message || '')) seasonOff = true; console.warn('[gogo] 시즌 정산 안 됨', error.message); return 0; }
        if (data > 0 && Hub.user) await loadProfile(Hub.user.id);   // 포인트가 바뀌었을 수 있음
        return data || 0;
      },
      async dailyRows(game, day) {   // v429 오늘의 도전 (js/today.js): 그날 도전 기록을 낸 순서대로
        const { data, error } = await sb.from('play_records').select('user_id,dv:extra->dv').eq('game_id', game).gte('played_at', new Date(day + 'T00:00:00+09:00').toISOString()).eq('extra->>daily', day)
          .order('played_at', { ascending: true }).limit(1000);
        if (error) throw error;
        return data || [];
      },
      async stampWeek(days) {   // v429 이번 주 도장 (supabase/weekly_stamp_v429.sql)
        const { data, error } = await sb.rpc('stamp_week');
        if (!error && data) { if (data.paid > 0 && Hub.user) await loadProfile(Hub.user.id); return { days: (data.days || []).map(String), done: !!data.done, paid: +data.paid || 0 }; }
        const r = await sb.from('play_records').select('played_at').eq('user_id', Hub.user.id).gte('played_at', new Date(days[0] + 'T00:00:00+09:00').toISOString()).limit(1000);   // 함수를 못 부르면 도장만 보여 줌
        if (r.error) throw r.error;
        return { days: [...new Set((r.data || []).map(x => new Date(Date.parse(x.played_at) + 9 * 3600e3).toISOString().slice(0, 10)))].sort(), done: false, paid: 0 };
      },
      async topSince(game, since, n, until) {   // v211 12월 이벤트 랭킹: since 이후 기록 (점수 높은 순 1000줄) → 사람마다 최고 n명
        const { data, error } = await sb.from('play_records').select('user_id,score,played_at').eq('game_id', game).gte('played_at', since).lt('played_at', until || '9999-01-01').gt('score', 0)
          .order('score', { ascending: false }).order('played_at', { ascending: true }).limit(1000);
        if (error) throw error;
        let rows = Hub._topPer(data || [], 40);
        if (!rows.length) return [];
        const { data: ps } = await sb.from('profiles').select('id,nickname,avatar').in('id', rows.map(r => r.user_id));
        const P = {}; (ps || []).forEach(p => { P[p.id] = p; });
        rows = rows.filter(r => P[r.user_id]).slice(0, n || 5);   // 정지·탈퇴 등으로 프로필이 안 보이면 뺌
        return rows.map(r => Object.assign(r, { nickname: P[r.user_id].nickname || '?', avatar: P[r.user_id].avatar }));
      },
      async myBestSince(game, since, until) {
        if (!Hub.user) return null;
        const { data } = await sb.from('play_records').select('score').eq('game_id', game).eq('user_id', Hub.user.id).gte('played_at', since).lt('played_at', until || '9999-01-01').order('score', { ascending: false }).limit(1);
        return data && data[0] ? data[0].score : null;
      },
      async guguTop() {   // v211: supabase/season_v211.sql 의 gugu_event_top() — 로그인 안 해도 됨
        const { data, error } = await sb.rpc('gugu_event_top');
        if (error) { console.warn('[gogo] 구구단 이벤트 순위 못 읽음', error.message); return []; }
        return (data || []).map(r => ({ rank: +r.rank, nickname: r.nickname || '?', score: +r.score || 0 }));
      },
      async seasonInbox() {
        if (!Hub.user || seasonOff) return [];
        const { data, error } = await sb.from('season_awards').select('id,season,game_id,score,points').eq('user_id', Hub.user.id).eq('notified', false).order('id');
        if (error) return [];
        if ((data || []).length) await loadProfile(Hub.user.id);
        return data || [];
      },
      async seasonAck(ids) { if (ids.length) await sb.rpc('season_ack', { p_ids: ids }); },
      /* ---- v119 관리자 쪽지 (supabase/reset_items_v119.sql: user_notes 표 · note_ack()) ---- */
      async noteInbox() {
        if (!Hub.user) return [];
        const { data, error } = await sb.from('user_notes').select('id,title,body,points').eq('user_id', Hub.user.id).eq('notified', false).order('id');
        if (error) return [];
        if ((data || []).length) await loadProfile(Hub.user.id);   // 환불 포인트 반영
        return data || [];
      },
      async noteAck(ids) { if (ids.length) await sb.rpc('note_ack', { p_ids: ids }); },
      async adminSeasonAwards(season) {
        const { data, error } = await sb.from('season_awards').select('id,season,game_id,user_id,score,points,notified,created_at').eq('season', season);
        if (error) throw new Error(/season_awards|relation|schema cache/i.test(error.message || '') ? '시즌 표가 아직 없어요. supabase/season_v75.sql 을 먼저 실행해 주세요.' : friendly(error, '시즌 기록을 불러오지 못했어요'));
        const ids = [...new Set(data.map(x => x.user_id))], who = {};
        if (ids.length) { const r = await sb.from('profiles').select('id,nickname').in('id', ids); (r.data || []).forEach(p => { who[p.id] = p; }); await fillIds(r.data || [], 'id'); }
        return data.map(x => Object.assign({}, x, { nickname: (who[x.user_id] || {}).nickname || '?', username: (who[x.user_id] || {}).username || '' }));
      },
      async seasonSettledAt(season) {
        const { data } = await sb.from('season_settled').select('settled_at').eq('season', season).maybeSingle();
        return data ? data.settled_at : null;
      },
      /* ---- v33 로그인 팝업 배너 (한 개, site_banner 표의 id = 1 줄) ---- */
      async getBanner() {
        const { data, error } = await sb.from('site_banner').select('enabled,title,body,image,link,updated_at').eq('id', 1).maybeSingle();
        if (error) { if (/site_banner|relation|schema cache/i.test(error.message || '')) return null; throw new Error(friendly(error, '배너를 불러오지 못했어요')); }
        return data;
      },
      async saveBanner(b) {
        const row = Object.assign({ id: 1 }, cleanBanner(b), { updated_at: new Date().toISOString() });
        const { data, error } = await sb.from('site_banner').upsert(row).select('enabled,title,body,image,link,updated_at').single();
        if (error) throw new Error(/site_banner|relation|schema cache/i.test(error.message || '') ? '배너 표가 아직 없어요. supabase/banner_v33.sql 을 먼저 실행해 주세요.' : friendly(error, '배너를 저장하지 못했어요'));
        return data;
      }
    };
  }

  /* ---------------- 실시간 채널 (대전용) ----------------
   * Hub.channel(name, { onMsg(payload), onPeers(list) }) → { send(payload), track(state), leave() }
   *  - 온라인: Supabase Realtime (broadcast + presence) → 다른 기기와 대전
   *  - 체험 : BroadcastChannel → 같은 브라우저의 다른 탭과 대전 (테스트용)
   */
  Hub.clientId = 'c' + Math.random().toString(36).slice(2, 10);

  // v68 실시간 방에 들어갈 때 회원 id(uid)를 함께 알림 → 상대가 무단 이탈하면 누구인지 기록할 수 있음
  const withUid = st => (st && typeof st === 'object' && !Array.isArray(st) && !('uid' in st) ? Object.assign({ uid: Hub.user ? Hub.user.id : null }, st) : st);
  function localChannel(name, h) {
    const me = Hub.clientId, peers = new Map();
    let mine = null, closed = false, bc = null;
    try { bc = new BroadcastChannel('gogo-' + name); } catch (e) { bc = null; }
    const list = () => { const a = Array.from(peers.values()).map(p => p.state); if (mine) a.push(mine); return a; };
    const emit = () => h.onPeers && h.onPeers(list());
    const post = m => { if (bc && !closed) try { bc.postMessage(m); } catch (e) { /* noop */ } };
    if (bc) bc.onmessage = ev => {
      const d = ev.data || {};
      if (d.k === 'p') {
        const known = peers.has(d.from);
        if (d.state) peers.set(d.from, { state: d.state, seen: Date.now() }); else peers.delete(d.from);
        if (!known && d.state && mine) post({ k: 'p', from: me, state: mine });
        emit();
      } else if (d.k === 'm') h.onMsg && h.onMsg(d.payload);
    };
    const hb = setInterval(() => {
      if (mine) post({ k: 'p', from: me, state: mine });
      const now = Date.now(); let changed = false;
      peers.forEach((p, id) => { if (now - p.seen > 3500) { peers.delete(id); changed = true; } });
      if (changed) emit();
    }, 1000);
    return {
      send(payload) { post({ k: 'm', payload }); },
      track(state) { state = withUid(state); mine = state; post({ k: 'p', from: me, state }); emit(); },
      untrack() { if (!mine) return; mine = null; post({ k: 'p', from: me, state: null }); emit(); },
      leave() { if (closed) return; post({ k: 'p', from: me, state: null }); closed = true; clearInterval(hb); if (bc) bc.close(); }
    };
  }

  function supaChannel(sb, name, h) {
    const ch = sb.channel('gogo-' + name, { config: { broadcast: { self: false }, presence: { key: Hub.clientId } } });
    let ready = false, pending = null;
    ch.on('broadcast', { event: 'm' }, ({ payload }) => h.onMsg && h.onMsg(payload));
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState();
      h.onPeers && h.onPeers(Object.values(st).map(a => a[a.length - 1]).filter(Boolean));
    });
    ch.subscribe(status => {
      if (status === 'SUBSCRIBED') { ready = true; if (pending) ch.track(pending); }
      else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && h.onError) h.onError(status);
    });
    return {
      send(payload) { if (ready) ch.send({ type: 'broadcast', event: 'm', payload }); },
      track(state) { state = withUid(state); pending = state; if (ready) ch.track(state); },
      untrack() { pending = null; if (ready) ch.untrack(); },
      leave() { sb.removeChannel(ch); }
    };
  }

  /* 게임 채팅방: Hub.chatRoom(gameId, { onMsg(row), onPeers(list) }) → { leave() }
   *  - 메시지는 DB에 저장한 뒤, 같은 방 사람들에게 바로 전달 (Realtime broadcast) */
  Hub.chatRoom = function (game, h) {
    const ch = Hub.channel('chat-' + game, { onMsg: p => p && p.k === 'chat' && h.onMsg && h.onMsg(p.row), onPeers: list => h.onPeers && h.onPeers(list) });
    const me = () => (Hub.user ? { id: Hub.clientId, nick: Hub.user.nickname } : { id: Hub.clientId, nick: '손님' });
    ch.track(me());
    const off = Hub.onChange(() => ch.track(me()));
    return {
      async send(body) { const row = await Hub.chatSend(game, body); ch.send({ k: 'chat', row }); return row; },
      leave() { off(); ch.leave(); }
    };
  };

  const online = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  Hub.mode = online ? 'online' : 'demo';
  Object.assign(Hub, online ? Online() : Demo());
  // v285 가입 창 '중복 확인' 버튼: { ok, nickname, msg }
  Hub.checkNick = async function (n) {
    let nickname; try { nickname = nickRule(n); } catch (e) { return { ok: false, msg: e.message }; }
    try { if (await Hub.nickTaken(nickname)) return { ok: false, nickname, msg: '이미 다른 사람이 쓰는 닉네임이에요.' }; }
    catch (e) { return { ok: false, nickname, msg: e.message }; }
    return { ok: true, nickname, msg: '쓸 수 있는 닉네임이에요!' };
  };
  // v58: 게임 랭킹을 다른 기록 이름으로 보여 줄 때 (settings.js 의 rankId). 예: 블록 대전 랭킹 = 랭킹 대전 점수('battle-rank')
  // v75: 시즌 = 매월 1일 0시(한국 시간)에 새로 시작
  Hub.season = function (now) {
    const k = new Date((now || Date.now()) + 9 * 36e5), y = k.getUTCFullYear(), m = k.getUTCMonth();
    return { key: y + '-' + String(m + 1).padStart(2, '0'), start: new Date(Date.UTC(y, m, 1) - 9 * 36e5).toISOString(), end: new Date(Date.UTC(y, m + 1, 1) - 9 * 36e5).toISOString(), month: m + 1, year: y, label: (m + 1) + '월 시즌' };
  };
  // v75 시즌 보상: 첫 시즌 2026-11 · 1위 +50P · 빼는 게임(RPG·Ultimate 는 선생님이 따로, 나머지는 랭킹에 안 쓰는 옛 기록) — supabase/season_v75.sql 과 같게
  Hub.SEASON_FIRST = '2026-11'; Hub.SEASON_POINTS = 200;   // v211 선생님 11/25: 1위 50P → 200P (supabase/season_v211.sql 과 같게)
  // v79: 퍼즐512 시즌 = 랭킹 대전 기록('ultimate') → 'ultimate' 는 포함, 옛 퍼즐512 대결 기록('p512')은 뺌. 신호등 구구단('gugu') 포함
  Hub.SEASON_SKIP = ['rpg', 'rpg_s1', 'p512', 'battle', 'blocks', '2048', 'p1024'];
  // v211: 기록 목록 → 사람마다 최고 점수(같으면 먼저 낸 것) 위에서 n명
  Hub._topPer = function (recs, n) {
    const best = {};
    recs.forEach(r => { const b = best[r.user_id]; if (!b || r.score > b.best_score || (r.score === b.best_score && r.played_at < b.best_at)) best[r.user_id] = { user_id: r.user_id, best_score: r.score, best_at: r.played_at }; });
    return Object.values(best).sort((a, b) => b.best_score - a.best_score || (a.best_at < b.best_at ? -1 : 1)).slice(0, n);
  };
  // v211: 구구단 이벤트 1~3등 (사람마다 최고 점수, 같으면 먼저 낸 사람) — season_v211.sql 과 같은 규칙
  Hub._guguTopOf = function (recs) {
    const best = {};
    recs.filter(r => r.game_id === 'gugu' && r.score > 0).forEach(r => { const b = best[r.user_id]; if (!b || r.score > b.score || (r.score === b.score && r.played_at < b.at)) best[r.user_id] = { user_id: r.user_id, score: r.score, at: r.played_at }; });
    return Object.values(best).sort((a, b) => b.score - a.score || (a.at < b.at ? -1 : 1)).slice(0, 3).map((x, i) => Object.assign(x, { rank: i + 1 }));
  };
  Hub.seasonList = function (now) {   // 첫 시즌 ~ 지금 시즌 (지금 것이 맨 뒤, current: true)
    const cur = Hub.season(now), out = [];
    let [y, m] = Hub.SEASON_FIRST.split('-').map(Number);
    for (let i = 0; i < 240; i++) {
      const s = Hub.season(Date.UTC(y, m - 1, 15)); s.current = s.key === cur.key; out.push(s);
      if (s.current || s.key > cur.key) break;
      if (++m > 12) { m = 1; y++; }
    }
    return out;
  };
  // v75: 이번 시즌 1위 { nickname, score } 또는 null. settings 의 seasonWins 면 시즌 승리 수(누적 점수 게임: Skillcom Fight)
  Hub.seasonTop = async function (game) {
    const s = window.GoSettings && window.GoSettings.get(game), id = (s && s.rankId) || game, wins = !!(s && s.seasonWins);
    const rows = await this.seasonRows(id, this.season().start, wins);
    if (!wins) { const r = rows[0]; return r && r.score > 0 ? { nickname: r.nickname, score: r.score, user_id: r.user_id } : null; }
    // 승리 수가 같으면 그 수에 먼저 닿은 사람 (마지막 승리 시각이 빠른 사람)
    const cnt = {}, last = {};
    rows.slice().sort((a, b) => (a.played_at < b.played_at ? -1 : 1)).forEach(r => { cnt[r.user_id] = (cnt[r.user_id] || 0) + 1; last[r.user_id] = r.played_at; });
    const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (last[a] < last[b] ? -1 : 1))[0];
    if (!best) return null;
    let nick = (rows.find(r => r.user_id === best) || {}).nickname;
    if ((!nick || nick === '?') && this.nicknames) nick = (await this.nicknames([best]))[best];
    return { nickname: nick || '?', score: cnt[best], user_id: best };
  };
  ['leaderboard', 'myBest'].forEach(k => {
    const f = Hub[k];
    Hub[k] = function (game, ...rest) { const s = window.GoSettings && window.GoSettings.get(game); return f.call(this, (s && s.rankId) || game, ...rest); };
  });
  Hub.channel = online ? (n, h) => supaChannel(Hub._sb, n, h) : localChannel;
  window.GameHub = Hub;
})();
