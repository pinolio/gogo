/*
 * gogo?gogo! — skillcom RPG (도트 RPG · 혼자 플레이 첫 버전 v40 · v41 건물 안·사람·가방 창)
 *
 *  파일 3개: data.js (숫자·목록) · world.js (지도 만들기·그림) · game.js (이 파일: 움직임·전투·창·저장)
 *  캐릭터: 사이트 아바타 그대로 + 장비를 위에 겹쳐 그림. 가방 창 '장비 안보이기' = 그림만 숨김 (능력치 그대로)
 *  저장: 이 기기(localStorage) + 로그인하면 서버 game_saves 표 (supabase/rpg_v40.sql). 더 최근 것을 불러옴
 *  조작: 방향키 이동 · Space/J 공격 · 1~4 기본 마법 · Q W E R 융합 마법 · Z/X 포션 · V 귀환(가까운 마을, 2분) · I 가방 · K 마법 · F/Enter 들어가기 · Esc 닫기 (v53)
 *        휴대폰: 왼쪽 조이스틱 + 오른쪽 버튼 (캔버스 위)
 */
(function () {
  'use strict';
  const D = window.GoRPGData, AV = window.GoAvatar, Hub = window.GameHub, BGM = window.GoBGM;
  const P = window.__GoRPGParts, CFG = window.GoSettings.get('rpg');
  const { registerCustom, arrivePos, gateAt, dungeonAt, loadImages, imgOk, img79, getMap, solidAt, monSprite, avatarSprite, itemIcon, clamp, rand, pick, dist, fmtN, W, H, TS, SAVE_V, GAME, MAPBY, getRoom, npcSprite, npcPortrait, villagers } = P;
  const ITEMS = D.ITEMS, SKILLS = D.SKILLS, ELEM = D.ELEM, Fx = window.GoRPGFx;
  const EL_IC = { fire: '🔥', water: '💧', wind: '🌪', earth: '🪨', thunder: '⚡', light: '☀', dark: '🌙' };   // v130 스탯 창 속성 방어 그림
  const POT_T = D.POTIONS.filter(p => p.kind === 'hp').map(p => p.tier + 1).reverse();   // 포션 단계 (큰 것부터) 9 … 1
  const ROMAN = ['', ' Ⅱ', ' Ⅲ', ' Ⅳ', ' Ⅴ'];
  const KIND_TXT = { bolt: '탄', nova: '주변 폭발', beam: '일직선', rain: '여러 곳에 떨어짐', pool: '바닥 장판', dash: '돌진', heal: '회복', shield: '보호막' };
  const FX_TXT = { burn: '화상', slow: '느려짐', stun: '기절', push: '밀어내기', heavy: '큰 피해', holy: '흡수 회복', curse: '저주' };

  /* ================= 마법 (기본 + 융합) ================= */
  const fuseId = (a, b) => 'fu:' + [a, b].sort().join('+');
  /* v361 선생님 12/15: 마법 등급 (배울 때·융합할 때 뽑음 · 마법에 붙음) · 스킬 창 강화 주사위 (칸에 붙음)
   *  등급 = 흰 0 · 녹 1 · 파랑 2 · 보라 3 · 노랑 4 → 피해 +10%씩 (회복·보호막 +5%씩) · 확률 55/28/12/4/1 (펫 40/30/20/8/2 보다 어렵게) · 실패 20% (골드만 사라짐)
   *  다시 뽑기 = 같은 값 · 낮게 나와도 늘 새 등급 · 저장 S.mgGrade[마법 id] = 0~4 (없으면 흰색)
   *  주사위 = 8개 한 번에 · 1·2·3·4·Q·W·E·R 칸 순서 · 눈 1→−2 … 3→0 … 6→+3 · 1당 피해·회복·보호막 10% · 저장 S.slotDice = [눈 ×8] (0 = 아직 안 굴림)
   *  합치기 = 더하기 (노랑 +40% 에 칸 +3 이면 +70%) · 계급 대전·결투도 그대로 · 세팅 1·2 는 같은 칸 숫자 */
  const MGR = [{ n: '흰색', c: '#FFFFFF', p: 55 }, { n: '녹색', c: '#9AF0B0', p: 28 }, { n: '파랑', c: '#7FC8FF', p: 12 }, { n: '보라', c: '#D8A8FF', p: 4 }, { n: '노랑', c: '#FFD23F', p: 1 }], MG_FAIL = 20, DICE_PRICE = 20000;
  const mgRoll = () => { if (Math.random() * 100 < MG_FAIL) return -1; let q = Math.random() * 100, g = 0; for (; g < 4 && q >= MGR[g].p; g++) q -= MGR[g].p; return g; };   // −1 = 실패 · 등급 확률은 성공했을 때 (55/28/12/4/1)
  const isHealK = sk => sk && (sk.kind === 'heal' || sk.kind === 'shield');
  const dCol = v => (v < 0 ? '#FF5A5F' : v > 0 ? '#FFD23F' : '#FFFFFF');
  const dTxt = v => (v > 0 ? '+' + v : String(v));
  const DOTS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const diceHtml = (f, big) => `<span class="mk-die${big ? ' big' : ''}">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => `<i${(DOTS[f] || []).includes(k) ? ' class="on"' : ''}></i>`).join('')}</span>`;
  // v334 kind 별 균형 (data.js SKBAL) — 기본·융합 모두 여기서 한 번만
  function bal(sk) {
    const B = (D.SKBAL || {})[sk.kind]; if (!B) return sk;
    if (B.pow) sk.pow = Math.round(sk.pow * B.pow * 10) / 10;
    if (B.cd) sk.cd = Math.round(sk.cd * B.cd * 10) / 10;
    if (B.cdMin) sk.cd = Math.max(B.cdMin, sk.cd);
    if (B.rad && sk.radius) sk.radius = Math.round(sk.radius * B.rad);
    if (B.len) sk.len = Math.round((sk.len || 300) * B.len);
    if (B.w) sk.w = Math.round((sk.w || 30) * B.w);
    if (B.waves) sk.waves = B.waves;
    if (B.hits) sk.hits = B.hits;
    if (B.poolTick) sk.poolTick = B.poolTick;
    if (B.poolDur) sk.dur = (sk.dur || 4) + B.poolDur;
    return sk;
  }
  function skill(id) {
    if (!id) return null;
    if (SKILLS[id]) return bal(Object.assign({ els: [SKILLS[id].el] }, SKILLS[id]));
    if (!id.startsWith('fu:')) return null;
    const [a, b] = id.slice(3).split('+'), A = SKILLS[a], B = SKILLS[b]; if (!A || !B) return null;
    const rec = D.fusionOf(A.el, B.el); if (!rec) return null;
    const lv = Math.max(A.lv, B.lv), ap = X => (X.kind === 'heal' || X.kind === 'shield' ? 1.5 + X.lv / 40 : X.pow);
    const kind = rec[3];
    const pow = kind === 'heal' ? Math.min(0.85, 0.35 + lv / 250) : kind === 'shield' ? Math.min(0.7, 0.4 + lv / 400) : Math.round((ap(A) + ap(B)) * 0.85 * 10) / 10;
    return bal(Object.assign({ id, name: rec[2] + ROMAN[Math.min(4, Math.floor((lv - 1) / 20))], el: A.el, els: [A.el, B.el], lv, kind, pow, mp: Math.round((A.mp + B.mp) * 0.75), cd: Math.max(2, Math.max(A.cd, B.cd)), fusion: [a, b], dur: 6 }, rec[4]));
  }
  const fusePrice = (a, b) => { const lv = Math.max(SKILLS[a].lv, SKILLS[b].lv); return Math.round(100 + lv * lv * 2); };
  function describe(sk) {
    const els = sk.els.map(e => `<b style="color:${ELEM[e].color}">${ELEM[e].name}</b>`).join(' + ');
    const fx = sk.els.map(e => FX_TXT[ELEM[e].fx]).join('·');
    const p = sk.kind === 'heal' ? `최대 체력의 ${Math.round(sk.pow * 100)}% 회복` : sk.kind === 'shield' ? `받는 피해 ${Math.round(sk.pow * 100)}% 줄임 · ${sk.dur || 6}초` : `위력 ×${sk.pow}${sk.count ? ' · ' + sk.count + '번' : ''}${sk.waves ? ' · ' + sk.waves + '번 터짐' : ''}${sk.hits ? ' · ' + sk.hits + '번 맞음' : ''}${sk.kind === 'pool' ? ' · ' + sk.dur + '초' : ''} · ${fx}`;
    return `${els} · ${KIND_TXT[sk.kind]} · ${p} · 마나 ${sk.mp} · ${sk.cd}초`;
  }

  /* ================= v60 장비 하나하나 (옵션 · 강화) =================
   *  떨어진 장비마다 고유 번호(uid)가 있음 → 저장 S.gear[uid] = { b: 기본 장비 id, en: 강화(0~10), op: [[옵션, 값%], …] }
   *  가방·장비 칸에는 'g:' + uid 로 들어감. ITEMS['g:uid'] = 기본 장비를 복사 + 강화만큼 능력치 ↑ + 옵션 (regGear)
   *  예전 저장의 기본 장비(sw1 같은)는 불러올 때 옵션 없는 +0 장비로 바뀜 */
  const OPTS = D.OPTS, ENH = D.ENH, GRADE = D.GRADE;
  /* v252 전설 구분 (기본·특별·세트) · 세트 키 */
  const setOf = it => it && (it.set || ((D.ITEMS[it.base] || {}).set)) || '';
  const legKind = it => { if (!it || !it.legend) return ''; const B = D.ITEMS[it.base] || it; return B.set ? 'set' : B.special ? 'sp' : 'base'; };
  const r1 = v => Math.round(v * 10) / 10;
  const FRESH_U = new Set();   // v358 방금 만든 장비 번호 (던전 Lv2·3 전설 표시용)
  const newUid = () => { const u = Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 7); FRESH_U.add(u); return u; };
  const gradeOf = (b, op) => (ITEMS[b] && ITEMS[b].legend ? 4 : clamp((op || []).length - 1, 0, 3));
  /* v210 선생님 11/25: 떨어지는 장비마다 기본 능력치가 −5% ~ +5% 로 조금씩 다름 (옵션은 그대로)
   *  저장 S.gear[uid].q = −5~5 (정수 %, 0 이면 안 적음) · 예전 장비는 q 없음 = 0% (그대로)
   *  능력치 = 기본 × (1 + q%) × (1 + 강화 10%) · q 가 있으면 소수 한 자리(5.7), 0% 면 예전처럼 정수 · 이동 속도(spd)는 그대로 */
  const Q_MAX = 5;
  const rollQ = () => Math.floor(Math.random() * (Q_MAX * 2 + 1)) - Q_MAX;
  function gearSt(B, q, en) {
    const k = (1 + (q || 0) / 100) * (1 + ENH.per * (en || 0)), st = {};
    Object.keys(B.st).forEach(x => { st[x] = x === 'spd' ? B.st[x] : q ? r1(B.st[x] * k) : Math.round(B.st[x] * k); });
    return st;
  }
  const qTag = it => it && it.q ? `<small class="rg-q ${it.q > 0 ? 'up' : 'dn'}">기본 ${it.q > 0 ? '+' : '−'}${Math.abs(it.q)}%</small>` : '';
  const qTxt = it => it && it.q ? ` (기본 ${it.q > 0 ? '+' : '−'}${Math.abs(it.q)}%)` : '';
  function validGear(g) {   // 저장·거래로 받은 장비 정보 확인 (이상하면 null)
    if (!g || typeof g !== 'object') return null;
    const B = ITEMS[g.b]; if (!B || !B.slot || B.base) return null;
    const seen = {}, op = (Array.isArray(g.op) ? g.op : []).slice(0, 5)
      .filter(o => Array.isArray(o) && OPTS[o[0]] && !seen[o[0]] && (seen[o[0]] = 1) && isFinite(+o[1]))
      .map(o => { const fx = B.fixOpt && B.fixOpt[o[0]]; return [o[0], fx != null ? fx : clamp(r1(+o[1]), -OPTS[o[0]].max, OPTS[o[0]].max)]; }).filter(o => o[1] !== 0);   // v187 고침: 광개토대왕의 반지(모든 속성 방어 15)·이순신 장군의 신발(이동 속도 10) 고정 옵션이 다시 불러올 때 최대치(8)로 깎이던 것 → 고정값으로 되돌림
    const out = { b: g.b, en: clamp(Math.floor(+g.en || 0), 0, ENH.max), op }, q = clamp(Math.round(+g.q || 0), -Q_MAX, Q_MAX);
    if (q) out.q = q;   // v210
    if (g.dt === 1 || g.dt === 2 || g.dt === 3) out.dt = g.dt;   // v358 던전 단계 전설 (Lv2·Lv3)
    // v210 기본 능력치 ±% (0 이면 안 적음 = 예전 장비 그대로)
    return out;
  }
  function regGear(uid, g) {
    const B = ITEMS[g.b], id = 'g:' + uid, T = g.dt && D.DGT && D.DGT.t[g.dt];
    const B2 = T ? Object.assign({}, B, { st: Object.fromEntries(Object.entries(B.st).map(([k, v]) => [k, k === 'spd' ? v : Math.round(v * ((B.special ? 1.2 : 1) + T.gear) / (B.special ? 1.2 : 1))])) }) : B;   // v358 선생님 12/15: 전설 성능 기본·세트 100→140→180% · 특별 120→160→200% (Lv1·Lv2·Lv3)
    const st = gearSt(B2, g.q, g.en);
    ITEMS[id] = Object.assign({}, B, { id, base: g.b, uid, en: g.en, q: g.q || 0, op: g.op, grade: gradeOf(g.b, g.op), st, dt: g.dt || 0, rebReq: T ? T.wear : B.rebReq || 0,
      name: (g.en ? '+' + g.en + ' ' : '') + (T ? `[Lv${g.dt}] ` : '') + B.name, price: Math.round(B.price * (T ? 1 + T.gear : 1) * (1 + 0.35 * g.op.filter(o => o[1] > 0).length) * (1 + 0.5 * g.en)) });
    return id;
  }
  function rollOpts(t, n) {   // 단계 t(0~9) 장비에 옵션 n개
    const keys = Object.keys(OPTS).filter(k => !OPTS[k].special), out = [];   // v224 특별 옵션(불사)은 무작위로 안 붙음
    while (out.length < n) {
      const q = pick(keys); if (out.some(o => o[0] === q)) continue;
      const neg = out.length > 0 && Math.random() < 0.35, v = Math.max(0.1, r1(OPTS[q].max * (0.25 + 0.75 * t / 9) * rand(0.2, 1) * (neg ? rand(0.5, 1) : 1)));   // v84 폭 키움
      out.push([q, neg ? -v : v]);
    }
    return out;
  }
  function optCount(rare, boss, legend) { if (legend) return 4; const r = Math.random(); let n = r < 0.45 ? 1 : r < 0.8 ? 2 : r < 0.95 ? 3 : 4; if (rare) n++; if (boss) n++; return Math.min(4, n); }
  const optTxt = o => OPTS[o[0]].txt ? OPTS[o[0]].txt(o[1]) : `${OPTS[o[0]].name} ${o[1] > 0 ? '+' : '−'}${Math.abs(o[1])}%`;
  /* v68 상점에 파는 값 (숫자는 data.js SELL): 장비 = (10 + 착용 레벨×3) × 등급 배수 + 강화에 쓴 골드의 30% · 그 밖의 물건 = 산 값의 40% */
  const SELL = D.SELL;
  const enhSpent = en => { let t = 0; for (let i = 0; i < (en || 0); i++) t += ENH.cost(i); return t; };
  function sellPrice(id) {
    const it = ITEMS[id]; if (!it) return 0;
    if (!it.slot) return Math.max(1, Math.round((it.price || 0) * SELL.other));
    const g = it.grade != null ? it.grade : gradeOf(it.base || it.id, it.op);
    return Math.round((SELL.base + (it.req || 1) * SELL.perLv) * (SELL.grade[g] || 1) + enhSpent(it.en) * SELL.enh);
  }
  const STORE_MAX = 100;   // v222 창고 칸 수 (선생님 11/27)
  function pruneGear(s) {   // 가방·장비 칸·창고(v222)에 없는 장비 정보는 지움
    const used = {}; (s.store || []).forEach(x => { if (String(x.id).startsWith('g:')) used[x.id.slice(2)] = 1; }); s.inv.forEach(x => { if (String(x.id).startsWith('g:')) used[x.id.slice(2)] = 1; }); Object.values(s.eq).forEach(id => { if (String(id).startsWith('g:')) used[id.slice(2)] = 1; });
    Object.keys(s.gear).forEach(u => { if (!used[u]) delete s.gear[u]; });
  }

  /* ================= 저장 ================= */
  function newSave() {
    const s = { v: SAVE_V, lv: 1, exp: 0, gold: 50, hp: 0, mp: 0, map: 'v1', x: null, y: null, home: 'v1',
      inv: [{ id: 'hp1', n: 5 }, { id: 'mp1', n: 3 }, { id: 'scroll', n: 1 }], store: [], eq: {}, gear: {}, hide: false,
      stat: { str: 0, dex: 0, int: 0, vit: 0, res: 0 }, statV: 2, sp: 0, skills: ['magicarrow'], slots: ['magicarrow', null, null, null], fslots: [null, null, null, null], alt: { s: [null, null, null, null], f: [null, null, null, null] }, setNo: 1, visited: ['v1'], play: 0, kills: 0, bosses: {}, help: false, savedAt: 0, reb: 0, rebReady: false, toonSeen: [], dpsBest: 0 };
    s.pets = []; s.petOn = ''; s.petOpen = { hero: 0, legend: 0 }; s.petCd = {}; s.petSoul = [0, 0, 0, 0, 0]; s.petBox = [0, 0, 0, 0, 0];   // v312 펫 영혼석·선택 상자 · v213 petCd = 전설 펫 특수 능력 다시 쓸 수 있는 때(ms)
    s.sasin = { cr: 0, jj: 0, bh: 0, hm: 0 }; s.sasinAll = 0; s.ysp = [0, 0, 0, 0, 0, 0, 0, 0, 0]; s.ysMural = 0; s.ysAll = 0; s.jjg = [0, 0, 0]; s.jjl = [0, 0, 0]; s.cjg = [0, 0, 0, 0]; s.drg = [0, 0, 0, 0]; s.drGate = [0, 0, 0, 0]; s.bsg = [0, 0, 0, 0]; s.bsQuiet = [0, 0, 0, 0]; s.orbAt = {};   /* v301 동래성 장수·지킨 문·구슬 */   /* v269 탄금대 용소: 이긴 요괴 장군 */   /* v224 진주성 던전: 이긴 왜장 · 켠 등불 */   // v172 이순신 장군님 던전: 벽화 조각 9 · 벽화 완성 · 왜장 회합을 깸
      // v150 사신의 땅: 이긴 사방신(불) · 사방신 모두 방을 깸   // v149 펫: [{u, id, en}] · 데리고 다니는 펫 u · 열린 등급
    return s;
  }
  const fmP = v => String(Math.round(v * 10) / 10);   // v305 0.5 → '0.5' · 10 → '10'
  const statMax = () => D.STAT.max;   // v149 스탯 최대치 없앰 (Infinity) — 예전: 50 + 환생마다 +10
  const PETBY = {}; D.PETS.forEach(p => { PETBY[p.id] = p; });
  const petVal = p => { const P = PETBY[p.id]; return P ? D.PET_GRADE[P.g].stat * (1 + D.PET.per * (p.en || 0)) : 0; };   // v149 펫 한 마리 올스탯
  const petBonus = s => {   // 가진 펫 모두 더함 — 같은 펫이 여러 마리면 가장 강화된 한 마리만 (나머지는 강화 재료. 모두 더하면 강화할수록 손해라서)
    const best = {}; ((s && s.pets) || []).forEach(p => { const v = petVal(p); if (!(best[p.id] >= v)) best[p.id] = v; });
    return Math.round(Object.values(best).reduce((a, v) => a + v, 0) * 10) / 10;
  };
  /* v312 선생님 12/11: 펫 영혼석 — +10(최고 강화) 펫과 같은 종류의 남는 펫은 그 등급 영혼석 1개로 · 20개 = 그 등급 선택 상자 1개
   *  s.petSoul = [일반, 고급, 희귀, 영웅, 전설] 영혼석 · s.petBox = [..] 선택 상자 · 거래 안 됨 · 돌려주는 값 = 이번에 바뀐 펫 수 */
  function petSoulize(s) {
    const top = {}; s.pets.forEach(p => { if (p.en >= D.PET.max && !top[p.id]) top[p.id] = p; });
    let n = 0;
    s.pets = s.pets.filter(p => { const t = top[p.id]; if (!t || t === p) return true; s.petSoul[PETBY[p.id].g]++; if (s.petOn === p.u) s.petOn = t.u; n++; return false; });
    for (let g = 0; g < 5; g++) while (s.petSoul[g] >= D.PET.soul) { s.petSoul[g] -= D.PET.soul; s.petBox[g]++; }
    return n;
  }
  function fixSave(s) {
    const n = newSave(); if (!s || typeof s !== 'object' || s.v !== SAVE_V) return n;
    const oldStatV = s.statV;   // 기본값을 채우기 전에 기억 (v44 스탯 바뀜 확인용)
    Object.keys(n).forEach(k => { if (s[k] === undefined) s[k] = n[k]; });
    s.lv = clamp(Math.floor(+s.lv || 1), 1, D.MAX_LV); s.exp = Math.max(0, +s.exp || 0); s.gold = Math.max(0, Math.floor(+s.gold || 0));
    if (!MAPBY[s.home] || MAPBY[s.home].kind !== 'village') s.home = 'v1'; if (!MAPBY[s.map]) { s.map = s.home; s.x = 0; }   // v134 특별 지역이 없어지면(비공개·삭제) 마지막 마을로
    // v60 장비 하나하나 등록 → 가방·장비 확인 → 예전 기본 장비는 +0 장비로 바꿈 → 안 쓰는 정보 지움
    s.gear = s.gear && typeof s.gear === 'object' && !Array.isArray(s.gear) ? s.gear : {};
    Object.keys(s.gear).forEach(u => { const g = /^[a-z0-9]{4,16}$/.test(u) && validGear(s.gear[u]); if (g) { const B = D.ITEMS[g.b]; if (B && B.set && g.op && g.op[0] && g.op[0][1] < 0) g.op[0][1] = Math.abs(g.op[0][1]); s.gear[u] = g; regGear(u, g); } else delete s.gear[u]; });   // v260 이미 가진 세트 장비의 ④ 마이너스도 플러스로
    s.inv = (Array.isArray(s.inv) ? s.inv : []).filter(x => x && ITEMS[x.id] && x.n > 0).slice(0, 120);   // v73 가방 늘리기(최대 80칸) 때문에 60 → 120 (예전엔 61칸째부터 불러올 때 사라질 뻔)
    if (!s.eq || typeof s.eq !== 'object') s.eq = {};
    Object.keys(s.eq).forEach(k => { if (!ITEMS[s.eq[k]] || ITEMS[s.eq[k]].slot !== k) delete s.eq[k]; });
    const inst = b => { const u = newUid(); s.gear[u] = { b, en: 0, op: [] }; return regGear(u, s.gear[u]); };
    s.inv = s.inv.flatMap(x => { const it = ITEMS[x.id]; if (!it.slot) return [x]; if (it.base) return [{ id: x.id, n: 1 }]; return Array.from({ length: Math.min(40, Math.floor(x.n)) }, () => ({ id: inst(x.id), n: 1 })); }).slice(0, 60);
    const seenG = {}; s.inv = s.inv.filter(x => !String(x.id).startsWith('g:') || (!seenG[x.id] && (seenG[x.id] = 1)));
    // v222 창고 (모든 마을 같은 창고 · 최대 STORE_MAX 칸) — 가방과 같은 모양 [{id, n}] · 같은 장비가 가방·창고 둘 다에 있으면 가방 쪽만
    s.store = (Array.isArray(s.store) ? s.store : []).filter(x => x && ITEMS[x.id] && x.n > 0 && (!ITEMS[x.id].slot || ITEMS[x.id].base)).map(x => ({ id: x.id, n: ITEMS[x.id].slot ? 1 : Math.floor(x.n) }))
      .filter(x => !String(x.id).startsWith('g:') || (!seenG[x.id] && (seenG[x.id] = 1))).slice(0, STORE_MAX);
    Object.keys(s.eq).forEach(k => { if (!ITEMS[s.eq[k]].base) s.eq[k] = inst(s.eq[k]); else if (seenG[s.eq[k]]) delete s.eq[k]; });
    pruneGear(s);
    const arr = v => (Array.isArray(v) ? v : []);   // v210: 망가진 저장(숫자·글자)이면 RPG 가 안 열리던 것
    if (!Array.isArray(s.slots)) s.slots = []; if (!Array.isArray(s.fslots)) s.fslots = [];
    s.skills = arr(s.skills).filter(id => skill(id));
    if (!s.skills.includes('magicarrow')) { s.skills.unshift('magicarrow'); if (Array.isArray(s.slots) && !s.slots.includes('magicarrow')) { const i = s.slots.indexOf(null); if (i >= 0) s.slots[i] = 'magicarrow'; } }   // v41 기본 마법
    // v53: 1~4 = 기본 마법 칸, Q W E R = 융합 마법 칸. 예전 저장의 1~4 칸에 있던 융합 마법은 융합 칸으로 옮김
    const oldF = s.slots.filter(id => id && String(id).startsWith('fu:'));
    s.slots = [0, 1, 2, 3].map(i => (s.slots && s.skills.includes(s.slots[i]) && !String(s.slots[i]).startsWith('fu:') ? s.slots[i] : null));
    s.fslots = [0, 1, 2, 3].map(i => (s.fslots && s.skills.includes(s.fslots[i]) && String(s.fslots[i]).startsWith('fu:') ? s.fslots[i] : null));
    { const al = s.alt && typeof s.alt === 'object' ? s.alt : {}, as = Array.isArray(al.s) ? al.s : [], af = Array.isArray(al.f) ? al.f : [];   // v215 마법 세팅 (지금 안 쓰는 쪽)
      s.alt = { s: [0, 1, 2, 3].map(i => (s.skills.includes(as[i]) && !String(as[i]).startsWith('fu:') ? as[i] : null)), f: [0, 1, 2, 3].map(i => (s.skills.includes(af[i]) && String(af[i]).startsWith('fu:') ? af[i] : null)) };
      s.setNo = s.setNo === 2 ? 2 : 1; }
    { const mg = s.mgGrade && typeof s.mgGrade === 'object' ? s.mgGrade : {}; s.mgGrade = {}; s.skills.forEach(id => { const g = Math.floor(+mg[id] || 0); if (g >= 1 && g <= 4) s.mgGrade[id] = g; }); }   // v361 마법 등급 (흰색 = 안 적음)
    { const dc = Array.isArray(s.slotDice) ? s.slotDice : []; s.slotDice = dc.length ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const f = Math.floor(+dc[i] || 0); return f >= 1 && f <= 6 ? f : 0; }) : []; }   // v361 스킬 창 강화 (주사위 눈)
    oldF.forEach(id => { if (s.skills.includes(id) && !s.fslots.includes(id)) { const j = s.fslots.indexOf(null); if (j >= 0) s.fslots[j] = id; } });
    s.visited = arr(s.visited).filter(id => MAPBY[id]); if (!s.visited.includes('v1')) s.visited.unshift('v1');
    // v44 스탯 4가지(v60 저항 더해 5가지) · 레벨당 2포인트 · 스탯마다 최대 50. v43(힘·민첩·지혜, 레벨당 3) 저장은 한 번 모두 돌려받아 다시 나눔
    const st = s.stat && typeof s.stat === 'object' && oldStatV === 2 ? s.stat : {}; if (oldStatV !== 2) { s.statV = 2; if (s.lv > 1) s.statReset = true; }
    s.reb = clamp(Math.floor(+s.reb || 0), 0, D.REBIRTH.cap);
    s.stat = {}; D.STAT.keys.forEach(k => { s.stat[k] = clamp(Math.floor(+st[k] || 0), 0, statMax(s)); });
    s.dpsBest = clamp(Math.round(+s.dpsBest || 0), 0, 1e13);   // v144 훈련장 10초 평균 딜량 최고값 (최대 10조)
    s.reb = clamp(Math.floor(+s.reb || 0), 0, D.REBIRTH.cap); s.rebReady = !!s.rebReady;   // v131 환생 횟수 · 이번에 환생할 수 있는지(10-5를 깸)
    // v149 펫 확인 (없는 펫·이상한 값 지움)
    s.pets = (Array.isArray(s.pets) ? s.pets : []).filter(p => p && PETBY[p.id] && /^[a-z0-9]{4,16}$/.test(String(p.u || ''))).map(p => ({ u: String(p.u), id: p.id, en: clamp(Math.floor(+p.en || 0), 0, D.PET.max) }));   // v312 한도 없음
    { const f = a => [0, 1, 2, 3, 4].map(i => clamp(Math.floor(+(Array.isArray(a) ? a[i] : 0) || 0), 0, 1e6)); s.petSoul = f(s.petSoul); s.petBox = f(s.petBox); petSoulize(s); }   // v312 펫 영혼석 · 선택 상자 (남는 펫은 불러올 때도 바꿈)
    if (!s.pets.some(p => p.u === s.petOn)) s.petOn = '';
    s.petSwapAt = Math.min(Math.max(0, +s.petSwapAt || 0), Date.now());   // v213 펫 바꾼 때 (10분 뒤에 다시 바꿈)
    { const pc = {}; if (s.petCd && typeof s.petCd === 'object') ['l1', 'l2', 'h1', 'h2', 'h3', 'h4', 'h5'].forEach(k => { const v = +s.petCd[k]; if (v > 0 && isFinite(v)) pc[k] = Math.min(v, Date.now() + 600000); }); s.petCd = pc; }   // v213
    s.petOpen = { hero: s.petOpen && s.petOpen.hero ? 1 : 0, legend: s.petOpen && s.petOpen.legend ? 1 : 0, ysT: (s.petOpen && s.petOpen.ysT) || s.ysAll || s.ysAt || (s.petOpen && s.petOpen.ysY) ? 1 : 0, ysY: s.petOpen && s.petOpen.ysY ? 1 : 0, cj1: s.petOpen && s.petOpen.cj1 ? 1 : 0, cj2: s.petOpen && s.petOpen.cj2 ? 1 : 0, cj3: s.petOpen && s.petOpen.cj3 ? 1 : 0 };   // v328 요괴 펫: 충주 장군을 이긴 적 (이무기를 이기면 이번 판 기록이 지워지므로 따로)   // v214 거북선 = 회합을 한 번이라도 깨면 (이미 깬 사람도)   // v182 거북선·이순신 펫
    s.ysAt = +s.ysAt || 0;   // v182 이순신 던전을 처음 깬 때(ms) — 메인 카드 '이순신 던전 첫 공략자' · 10명 순위
    s.kingBest = +s.kingBest || 0; s.ysBest = +s.ysBest || 0; s.jjBest = +s.jjBest || 0; s.cjBest = +s.cjBest || 0;   /* v295 이무기 최단 */   // v279 진주성(우키타) 최단   // v256 보스 빨리 잡기 내 최고 (ms)
    s.kingAt = +s.kingAt || (s.petOpen.legend ? Date.now() : 0);   // v158 광개토대왕을 처음 이긴 때(ms) — 예전에 이긴 사람(전설 펫 열림)은 지금 시각으로 · 메인 카드 '광개토대왕 최초 토벌자'
    const sa = s.sasin && typeof s.sasin === 'object' ? s.sasin : {}; s.sasin = {}; D.SASIN.gods.forEach(k => { s.sasin[k] = sa[k] ? 1 : 0; }); s.sasinAll = s.sasinAll ? 1 : 0;
    const yp = Array.isArray(s.ysp) ? s.ysp : []; s.ysp = [0, 0, 0, 0, 0, 0, 0, 0, 0].map((_, i) => yp[i] ? 1 : 0); s.ysMural = s.ysMural ? 1 : 0; s.ysAll = s.ysAll ? 1 : 0;   // v172
    if (typeof s.tool !== 'string') s.tool = 'firework';   // v229 B 도구 칸 (처음엔 폭죽)
    { const g = Array.isArray(s.tgb) ? s.tgb : []; s.tgb = [0, 1, 2, 3, 4, 5, 6, 7].map(i => i && g[i] ? 1 : 0); }   s.tgEnd = +s.tgEnd || 0; s.tgKWin = +s.tgKWin || 0; s.tgKBest = +s.tgKBest || 0; s.tgBest = +s.tgBest || 0; s.awCd = s.awCd && typeof s.awCd === 'object' ? s.awCd : {};   // v328 요괴왕 첫 승리 · 구슬 각성 쿨   // v324 시간의 틈: 이긴 맵 보스 (1~7)
    { const g = Array.isArray(s.bsg) ? s.bsg : []; s.bsg = [0, 1, 2, 3].map(i => g[i] ? 1 : 0); s.bsWin = +s.bsWin || 0; s.bsAt = +s.bsAt || 0; s.bsBest = +s.bsBest || 0; const qq = Array.isArray(s.bsQuiet) ? s.bsQuiet : []; s.bsQuiet = [0, 1, 2, 3].map(i => qq[i] ? 1 : 0); }   // v309 부산왜성 잠입 던전
    { const g = Array.isArray(s.drg) ? s.drg : [], q = Array.isArray(s.drGate) ? s.drGate : []; s.drg = [0, 1, 2, 3].map(i => g[i] ? 1 : 0); s.drGate = [0, 1, 2, 3].map(i => q[i] ? 1 : 0); s.drWin = +s.drWin || 0; s.drAt = +s.drAt || 0; s.drBest = +s.drBest || 0; if (!s.orbAt || typeof s.orbAt !== 'object') s.orbAt = {};
    if (!s.dgSel || typeof s.dgSel !== 'object') s.dgSel = {}; if (!s.dg3 || typeof s.dg3 !== 'object') s.dg3 = {}; if (!s.dgClr || typeof s.dgClr !== 'object') s.dgClr = {};   // v358 던전 단계 고른 것 · Lv3 깬 때
    if (!s.orbReset) { s.orbAt = {}; s.orbReset = 1; } }   // v358 선생님 12/15: 이미 나간 색깔 구슬 회수 (한 번만) · 구슬은 이제 각 던전 Lv3 을 깨야 받음 ·   // v301 동래성 · 구슬
    { const g = Array.isArray(s.cjg) ? s.cjg : []; s.cjg = [0, 1, 2, 3].map(i => g[i] ? 1 : 0); if (!s.cjFound || typeof s.cjFound !== 'object') s.cjFound = {}; }   // v269 탄금대 용소 · v270 찾은 약점
    { const g = Array.isArray(s.jjg) ? s.jjg : [], l = Array.isArray(s.jjl) ? s.jjl : []; s.jjg = [0, 1, 2].map(i => g[i] ? 1 : 0); s.jjl = [0, 1, 2].map(i => l[i] ? 1 : 0); s.jjWin = +s.jjWin || 0; s.jjAt = +s.jjAt || 0; s.undyAt = +s.undyAt || 0; }   // v224
    s.title = (D.TITLES || []).some(t => t.id === s.title) ? s.title : '';   // v176 고른 타이틀
    const bw = s.bossWon && typeof s.bossWon === 'object' ? s.bossWon : {}; s.bossWon = {}; Object.keys(bw).slice(0, 400).forEach(k => { if (k.length <= 40) s.bossWon[k] = clamp(Math.floor(+bw[k] || 1), 1, 600); });   // v174 이긴 보스 (Skillcom Fight 보스 도전)
    const total = (s.lv - 1) * (CFG.statPerLevel || 2) + s.reb * D.REBIRTH.bonus, used = D.STAT.keys.reduce((a, k) => a + s.stat[k], 0);
    if (used > total) { D.STAT.keys.forEach(k => { s.stat[k] = 0; }); s.sp = total; } else s.sp = total - used;
    return s;
  }
  const Store = {
    noServer: false,
    key: uid => 'gogogogo.rpg.' + (uid || 'guest'),
    local(uid) { try { return JSON.parse(localStorage.getItem(this.key(uid)) || 'null'); } catch (e) { return null; } },
    setLocal(uid, s) { try { localStorage.setItem(this.key(uid), JSON.stringify(s)); } catch (e) { /* noop */ } },
    online: () => Hub.mode === 'online' && Hub.user && Hub._sb,
    async server() {
      if (!this.online() || this.noServer) return null;
      for (let t = 0; t < 3; t++) {   // v168 서버를 못 읽으면 두 번 더 해 봄 (못 읽은 채 새 캐릭터로 시작하지 않게)
        try {
          const { data, error } = await Hub._sb.from('game_saves').select('data').eq('user_id', Hub.user.id).eq('game_id', GAME).maybeSingle();
          if (!error) return data ? data.data : null;
          if (/relation|does not exist|schema cache/i.test(error.message)) { this.noServer = true; console.warn('[rpg] 서버 저장 표 없음 → 이 기기에만 저장', error.message); return null; }
        } catch (e) { /* 다시 */ }
        await new Promise(r => setTimeout(r, 800 * (t + 1)));
      }
      return null;
    },
    async push(s) {
      if (!this.online() || this.noServer) return false;
      try {
        // v168 지킴이: 처치 수(kills)는 절대 줄지 않음 → 서버에 더 많은 처치 수가 있으면 '덮어쓰기' 대신 멈춤
        //   (11/18 한 학생 캐릭터가 Lv.1 새 캐릭터로 덮어써짐 — 서버를 못 읽은 채 새로 시작한 저장이 올라간 것으로 보임)
        const { data: cur, error: e1 } = await Hub._sb.from('game_saves').select('kills:data->kills').eq('user_id', Hub.user.id).eq('game_id', GAME).maybeSingle();
        if (e1) { console.warn('[rpg] 서버 확인 실패 → 이번 저장은 건너뜀', e1.message); return false; }
        if (cur && (+cur.kills || 0) > (+s.kills || 0)) { this.guard = true; console.warn('[rpg] 서버에 더 진행된 캐릭터가 있어 덮어쓰지 않음', cur.kills, s.kills); if (window.GoRPGGuard) window.GoRPGGuard(); return false; }
        const { error } = await Hub._sb.from('game_saves').upsert({ user_id: Hub.user.id, game_id: GAME, data: s, updated_at: new Date().toISOString() });
        if (error) { if (/relation|does not exist|schema cache|permission/i.test(error.message)) this.noServer = true; console.warn('[rpg] 서버 저장 실패', error.message); return false; }
        return true;
      } catch (e) { return false; }
    },
    async load() {
      const uid = Hub.user && Hub.user.id;
      let s = this.local(uid);
      const srv = await this.server();
      // v203 고침(선생님 11/24 '파워복복 Lv.1'): 이 기기 저장이 더 '나중'이어도 서버 캐릭터가 더 많이 진행했으면(처치 수 — 절대 줄지 않음) 서버 것을 씀
      //   (로그인이 늦게 붙어 손님 Lv.1 로 시작한 판이 계정 칸에 저장되면, 다음에 그 Lv.1 이 '더 최근'이라 불려 나오던 것)
      const kk = o => +(o && o.kills) || 0;
      if (srv && (!s || kk(srv) > kk(s) || (kk(srv) === kk(s) && (srv.savedAt || 0) > (s.savedAt || 0)))) s = srv;
      if (!s && uid) { const g = this.local(null); if (g && g.lv > 1) s = g; }   // 손님으로 하던 기록을 로그인 계정으로 이어서
      return fixSave(s);
    }
  };

  /* ================= 화면 모양 (이 게임 전용 CSS) ================= */
  const CSS = `
  .rg-page .rg-wrap { display: grid; gap: 12px; justify-items: center; }
  .rg-page .rg-cm { max-width: 960px; margin: 14px auto 0; }
  .rg-page .cabinet { max-width: min(calc(960px + 32px), max(320px, calc((100svh - 262px) * 1.7778 + 32px))); padding: 12px; }   /* v286 190 → 262: 노트북(1366×768)에서도 게임판 + 아래 메뉴 두 줄이 한 화면에 */
  .rg-page .screen { outline: none; }
  .rg-bar { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .rg-bar .btn { min-width: 0; padding: 8px 12px; font-size: 14px; }
  /* v164 아래 메뉴 = 게임 창과 같은 남색·금테 단추 + Gemini 아이콘 (선생님 11/17: 딱딱한 흰 단추 다듬기) */
  .rg-bar { gap: 4px; padding: 7px 6px; width: min(100%, 1000px); box-sizing: border-box; border-radius: 12px; background: linear-gradient(180deg, #1E2A55, #0E1532); border: 3px solid #C9A24A; box-shadow: 0 0 0 3px #0A0E24, inset 0 0 0 2px rgba(243,210,122,.18), 0 6px 0 rgba(0,0,0,.25); }
  .rg-bar .rg-mb { display: inline-flex; align-items: center; gap: 6px; padding: 4px 7px 4px 4px; font-size: 13px; gap: 4px; font-weight: 700; color: #FFF4D0; background: linear-gradient(180deg, #2C3A66, #1A2446); border: 2px solid #8FA6C8; border-radius: 8px; box-shadow: 0 0 0 1px #0A0E24, inset 0 1px 0 rgba(255,255,255,.18), 0 3px 0 #0A0E24; text-decoration: none; transition: transform .08s, border-color .12s, box-shadow .12s; }
  .rg-bar .rg-mb:hover { transform: translateY(-2px); border-color: #F3D27A; box-shadow: 0 0 0 1px #0A0E24, inset 0 1px 0 rgba(255,255,255,.25), 0 5px 0 #0A0E24, 0 0 10px rgba(243,210,122,.45); }
  .rg-bar .rg-mb:active { transform: translateY(1px); box-shadow: 0 0 0 1px #0A0E24, 0 1px 0 #0A0E24; }
  .rg-bar .rg-mb i { width: 24px; height: 24px; flex: none; background: var(--ic) center / contain no-repeat; image-rendering: pixelated; filter: drop-shadow(0 1px 0 #0A0E24); }
  .rg-bar .rg-mb kbd { font: 700 11px/1 var(--f-display, inherit); color: #1D2340; background: linear-gradient(180deg, #F3D27A, #C8922E); border: 1px solid #6B4A12; border-radius: 4px; padding: 2px 4px; }
  .rg-bar .rg-mb-fight { background: linear-gradient(180deg, #8A5AE8, #5A2FB0); border-color: #C9A8FF; color: #FFFFFF; }
  .rg-bar .rg-mb-save { background: linear-gradient(180deg, #F3D27A, #C8922E); border-color: #6B4A12; color: #1D2340; }
  .rg-panel { position: absolute; inset: 4% 6%; background: linear-gradient(180deg, rgba(34, 42, 92, .97), rgba(12, 16, 40, .97)); color: #EEF1FF; border: 3px solid #0A0E24; border-radius: 10px; padding: 12px 14px; overflow-y: auto; overscroll-behavior: contain; font-size: 14px; z-index: 3; box-shadow: 0 6px 0 rgba(0,0,0,.35); }
  .rg-panel { scrollbar-width: none; } .rg-panel::-webkit-scrollbar { width: 0; height: 0; display: none; }   /* v236 선생님 11/29: 창 오른쪽 휠바 없앰 (시안 C) → 아래에 더 있으면 흐림 + 안내 */
  .rg-panel.rg-more::after { content: '▼ 아래로 더 있어요'; position: sticky; bottom: 0; display: block; height: 52px; margin: -52px -14px -12px; padding-top: 28px; box-sizing: border-box; background: linear-gradient(180deg, rgba(12,16,40,0), rgba(12,16,40,.96) 64%); color: #FFE45C; font: 700 13px/1 var(--f-body, sans-serif); text-align: center; text-shadow: 0 1px 0 #0A0E24; pointer-events: none; z-index: 5; }
  .rg-panel[hidden] { display: none; }
  .rg-panel.rg-fit { bottom: auto; max-height: 92%; }   /* v169 마법 창 아래 빈 공간 없앰 (많으면 92% 까지 커지고 스크롤) */
  .rg-panel h3 { font-family: var(--f-display); font-size: 22px; margin: 0 0 6px; display: flex; align-items: center; gap: 8px; }
  .rg-panel h3 .x { margin-left: auto; background: #2A325E; color: #fff; border: 2px solid #0A0E24; border-radius: 6px; font-size: 14px; padding: 2px 10px; cursor: pointer; }
  .rg-panel .sub { color: #AEB7E0; font-size: 13px; margin: 0 0 8px; }
  .rg-tabs { display: flex; gap: 6px; margin: 4px 0 10px; flex-wrap: wrap; }
  .rg-tabs button { background: #222A52; color: #C9D0F0; border: 2px solid #0A0E24; border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 13px; }
  .rg-tabs button[aria-pressed="true"] { background: #FFD23F; color: #1D2340; }
  .rg-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  /* v172 이순신 장군님 벽화 퍼즐 */
  .rg-ys-pz, .rg-ys-have { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; width: min(420px, 100%); margin: 8px auto; aspect-ratio: 755 / 584; background: #0A0E24; border: 3px solid #FFD23F; border-radius: 8px; padding: 3px; }
  .rg-ys-have { width: min(300px, 100%); border-color: #3C5AA8; }
  .rg-ys-t, .rg-ys-have > div { border: 0; border-radius: 4px; background-size: 300% 300%; background-color: #1D2340; cursor: pointer; padding: 0; min-height: 0; }
  .rg-ys-have > div { display: flex; align-items: center; justify-content: center; color: #9AE6FF; font-weight: bold; font-size: 20px; cursor: default; }
  .rg-ys-have > div.on { color: transparent; }
  .rg-ys-t:hover { outline: 2px solid #FFD23F; }
  .rg-ys-t.blank { background: #0A0E24; cursor: default; outline: none; }
  .rg-ys-pz.done { gap: 0; } .rg-ys-pz.done .rg-ys-t { border-radius: 0; cursor: default; outline: none; }
  /* v172 큰 지도 */
  .rg-wm-list { display: grid; gap: 5px; }
  .rg-wm-row { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; }
  .rg-wm-v, .rg-wm-f, .rg-wm-c, .rg-wm-key { background: #1D2340; color: #9AE6FF; border: 1px solid #3C5AA8; border-radius: 5px; font-size: 12px; text-align: center; }
  .rg-wm-v { min-width: 92px; padding: 3px 6px; font-weight: bold; margin-right: 4px; }
  .rg-wm-f { min-width: 26px; padding: 3px 2px; }
  .rg-wm-f + .rg-wm-f::before { content: ''; }
  .rg-wm-grid { display: grid; gap: 4px; grid-auto-rows: minmax(44px, auto); }
  .rg-wm-c { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 3px; font-size: 11px; line-height: 1.25; }
  .rg-wm-grid.tall { grid-auto-rows: minmax(30px, auto); gap: 3px; } .rg-wm-grid.tall .rg-wm-c { font-size: 10px; padding: 2px; }
  .rg-wm-c.kill, .rg-wm-key.kill { position: relative; background: #4A1630; color: #FFE0E0; border-color: #FF6A6A; } .rg-wm-c.kill::after, .rg-wm-key.kill::before { content: '✖'; color: #FF5A5A; font-weight: 900; text-shadow: 0 0 3px #0A0E24; } .rg-wm-c.kill::after { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 30px; opacity: .85; pointer-events: none; } .rg-wm-grid.tall .rg-wm-c.kill::after { font-size: 22px; } .rg-wm-key.kill::before { margin-right: 4px; }   /* v190 이긴 방 ✖ */
  .rg-wm-v.vis, .rg-wm-f.vis, .rg-wm-c.vis, .rg-wm-key.vis { background: #2F6BFF; color: #FFFFFF; border-color: #9AE6FF; }
  .rg-wm-v.cur, .rg-wm-f.cur, .rg-wm-c.cur, .rg-wm-key.cur { background: #FFD23F; color: #1D2340; border-color: #FFFFFF; font-weight: bold; }
  .rg-wm-key { display: inline-block; padding: 2px 8px; margin-right: 4px; }
  .rg-row { display: flex; align-items: center; gap: 10px; background: linear-gradient(180deg, #232B5C, #1A2148); border: 2px solid #0A0E24; border-radius: 10px; padding: 6px 8px; box-shadow: 0 2px 0 rgba(0,0,0,.25); transition: transform .1s; }
  .rg-row:hover { transform: translateY(-1px); border-color: #3A4690; }
  .rg-row.off { opacity: .55; }
  .rg-row .nm { font-weight: 700; }
  .rg-row .ds { color: #AEB7E0; font-size: 12px; display: block; font-weight: 400; }
  .rg-dgtags { display: flex; flex-wrap: wrap; gap: 4px; margin: 3px 0 2px; } .rg-dgtag { display: inline-flex; align-items: center; gap: 3px; background: #0E1530; color: var(--c); border: 2px solid var(--c); border-radius: 999px; padding: 0 8px 0 4px; font-size: 12px; font-weight: 700; line-height: 20px; } .rg-dgtag i { font-style: normal; font-size: 13px; } .rg-dgtag small { background: #FFD23F; color: #1D2340; border-radius: 999px; padding: 0 5px; font-size: 10px; }   /* v311 역참 던전 표시 */
  .rg-row .grow { flex: 1; min-width: 0; }
  .rg-row .btn, .rg-mini { padding: 4px 10px; font-size: 13px; min-width: 0; border-radius: 6px; cursor: pointer; background: #FFD23F; color: #1D2340; border: 2px solid #0A0E24; white-space: nowrap; }
  .rg-mini.ghost { background: #2A325E; color: #EEF1FF; }
  /* v143 결투 신청 */
  .rg-mini.duel { background: #FF5A5F; color: #FFFFFF; }
  .rg-duelask { margin-top: 12px; padding: 10px 12px; border: 2px solid #FF5A5F; border-radius: 10px; background: rgba(255,90,95,.12); display: grid; gap: 6px; }
  .rg-duelask b { color: #FF8A8E; font-size: 16px; } .rg-duelask p { margin: 0; font-size: 13px; color: #EEF1FF; }
  .rg-duelask label { display: flex; align-items: center; gap: 6px; font-size: 14px; color: #EEF1FF; } .rg-duelask input { width: 120px; padding: 3px 6px; border-radius: 6px; border: 2px solid #0A0E24; font: inherit; background: #FFFFFF; color: #1D2340; }
  .rg-duelask .rg-mini { justify-self: start; }
  .rg-mini[disabled] { opacity: .45; cursor: default; }
  .rg-mini.on { background: #3DDC84; }
  .rg-ic { width: 40px; height: 40px; flex: none; border-radius: 8px; background: radial-gradient(circle at 35% 30%, #2E3870, #0F1430 70%); border: 2px solid var(--c); image-rendering: pixelated; padding: 1px; box-sizing: border-box; }
  .rg-ic.rare { box-shadow: 0 0 10px var(--g), 0 0 0 1px var(--g) inset; animation: rgShine 1.6s ease-in-out infinite; }
  @keyframes rgShine { 50% { box-shadow: 0 0 16px var(--g), 0 0 0 1px var(--g) inset; } }
  .mk-res { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 8px; padding: 8px 12px; border-radius: 10px; border: 3px solid var(--g, #FFD23F); background: #0E1532; color: #FFF4D0; font-size: 14px; animation: mkpop .35s ease-out; box-shadow: 0 0 14px var(--g, #FFD23F); }
  .mk-res > b { color: var(--g, #FFD23F); font-size: 17px; }
  .mk-res.fail { --g: #FF5A5F; }
  @keyframes mkpop { 0% { transform: scale(.85); opacity: 0; } 70% { transform: scale(1.04); } 100% { transform: scale(1); opacity: 1; } }
  .mk-cell.roll .mk-die { animation: mkshake .14s linear infinite; }
  @keyframes mkshake { 0% { transform: rotate(-12deg) translateY(-3px); } 50% { transform: rotate(12deg) translateY(2px); } 100% { transform: rotate(-12deg) translateY(-3px); } }
  .mk-sv { position: absolute; right: -6px; top: -9px; z-index: 2; background: #0A0E24; border-radius: 5px; padding: 0 5px; font-style: normal; font-weight: 800; font-size: 13px; }
  .rg-slot { position: relative; }
  .mk-gtag { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 9px; color: #1D2340; font-size: 12px; font-weight: 800; border: 1.5px solid #0A0E24; vertical-align: 2px; }
  .mk-rate { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 2px 0 8px; font-size: 13px; color: #FFF4D0; }
  .mk-rate span { padding: 2px 9px; border-radius: 9px; color: #1D2340; font-weight: 800; border: 2px solid #0A0E24; }
  .mk-rate span small { margin-left: 4px; font-weight: 700; }
  .mk-rate .fail { background: #FF5A5F; color: #FFFFFF; }
  .mk-dice { background: radial-gradient(circle at 50% 40%, #2B3A78, #121935); border: 2px solid #C9A24A; border-radius: 12px; padding: 14px 10px; text-align: center; }
  .mk-row { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 8px; }
  .mk-row .mk-cell:nth-child(4) { margin-right: 10px; }
  .mk-cell { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; }
  .mk-slot { position: relative; width: 54px; height: 54px; border-radius: 8px; border: 3px solid #3A4570; background: #1A2148; box-shadow: 0 0 0 2px #0A0E24; }
  .mk-slot img { width: 100%; height: 100%; border-radius: 5px; display: block; }
  .mk-key { position: absolute; left: -6px; top: -6px; background: #0A0E24; color: #FFD23F; font-size: 12px; padding: 0 5px; border-radius: 4px; }
  .mk-val { position: absolute; right: -8px; top: -9px; background: #0A0E24; font-size: 15px; padding: 0 5px; border-radius: 5px; }
  .mk-die { display: inline-grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); width: 26px; height: 26px; padding: 3px; box-sizing: border-box; background: #FFFFFF; border: 2px solid #0A0E24; border-radius: 6px; vertical-align: middle; }
  .mk-die.big { width: 46px; height: 46px; padding: 6px; border-radius: 9px; box-shadow: 0 3px 0 #0A0E24; }
  .mk-die i { display: block; margin: auto; width: 60%; height: 60%; border-radius: 50%; }
  .mk-die i.on { background: #1D2340; }
  .mk-die.empty { display: inline-flex; align-items: center; justify-content: center; background: #2C3A66; color: #FFD23F; font-size: 22px; font-weight: 800; }
  .mk-roll { margin: 16px auto 10px; display: block; font: inherit; font-size: 18px; font-weight: 800; color: #1D2340; background: linear-gradient(180deg, #FFE45C, #FFB020); border: 3px solid #0A0E24; border-radius: 12px; padding: 10px 26px; box-shadow: 0 4px 0 #0A0E24; cursor: pointer; }
  .mk-tbl { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; font-size: 13px; }
  .mk-tbl span { display: inline-flex; align-items: center; gap: 5px; background: #0E1532; border: 1.5px solid #3A4570; border-radius: 8px; padding: 3px 8px; }
  .mk-tbl small { color: #FFF4D0; }
  .rg-sk { width: 40px; height: 40px; flex: none; border-radius: 8px; border: 2px solid #0A0E24; box-shadow: 0 2px 0 rgba(0,0,0,.35); }
  .rg-slots { display: flex; gap: 6px; flex-wrap: wrap; margin: 4px 0 10px; }
  .rg-slot { display: inline-flex; align-items: center; gap: 6px; background: #1A2148; border: 2px solid #0A0E24; border-radius: 8px; padding: 3px 8px 3px 3px; font-size: 13px; }
  .rg-slot b { background: #FFD23F; color: #1D2340; border-radius: 4px; padding: 0 5px; }
  .rg-slot .rg-sk { width: 28px; height: 28px; }
  .rg-slot i { color: #8A93C0; font-style: normal; padding: 4px; }
  .rg-eq { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px; margin-bottom: 8px; }
  .rg-stats { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; color: #C9D0F0; margin: 6px 0 10px; }
  .rg-stats b { color: #FFD23F; }
  .rg-check { display: inline-flex; align-items: center; gap: 6px; background: #222A52; border: 2px solid #0A0E24; border-radius: 8px; padding: 4px 10px; cursor: pointer; font-size: 13px; }
  .rg-check input { width: 18px; height: 18px; }
  /* v351 설정 창 */
  .rg-set { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
  .rg-set section { background: #1A2147; border: 2px solid #3A4A9A; border-radius: 10px; padding: 8px 10px; }
  .rg-set h4 { margin: 0 0 6px; color: #FFD23F; font-size: 15px; }
  .rg-setrow { display: grid; grid-template-columns: 96px 1fr 74px; align-items: center; gap: 8px; margin: 6px 0; font-size: 14px; color: #FFFFFF; }
  .rg-setrow input[type=range] { width: 100%; height: 26px; cursor: pointer; -webkit-appearance: none; appearance: none; background: transparent; }
  .rg-setrow input[type=range]::-webkit-slider-runnable-track { height: 8px; border-radius: 4px; background: #3D5BD9; }
  .rg-setrow input[type=range]::-moz-range-track { height: 8px; border-radius: 4px; background: #3D5BD9; }
  .rg-setrow input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -7px; border-radius: 50%; background: #FFD23F; border: 3px solid #1D2340; }
  .rg-setrow input[type=range]::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #FFD23F; border: 3px solid #1D2340; }
  .rg-setrow b { color: #8FE3FF; text-align: right; font-size: 13px; }
  .rg-set .rg-check { margin: 4px 6px 4px 0; font-size: 14px; }
  .rg-set .tip { color: #9AF0B0; font-size: 12px; margin: 2px 0 0; }
  .rg-panel > * { zoom: var(--rgz, 1); }   /* v351 설정 「글자 크기」 */
  .rg-setrow select { width: 100%; height: 30px; border-radius: 6px; border: 2px solid #3D5BD9; background: #222A52; color: #FFFFFF; font: inherit; font-size: 14px; padding: 0 6px; cursor: pointer; }
  .rg-setrow.sel { grid-template-columns: 110px 1fr; }
  .rg-keys { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
  .rg-keys button { display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #222A52; color: #FFFFFF; border: 2px solid #3D5BD9; border-radius: 8px; padding: 4px 8px; font: inherit; font-size: 13px; cursor: pointer; }
  .rg-keys button kbd { background: #FFD23F; color: #1D2340; border-radius: 5px; padding: 1px 7px; font-weight: 700; font-family: inherit; }
  .rg-keys button.pick { border-color: #FFD23F; background: #3D5BD9; }
  .rg-keys button.chg kbd { background: #9AF0B0; }
  .rg-gold { color: #FFD23F; font-weight: 700; }
  .rg-fuse { display: grid; gap: 8px; background: #1A2148; border: 2px dashed #5A64A0; border-radius: 8px; padding: 8px; margin-bottom: 10px; }
  .rg-fuse select { width: 100%; padding: 4px; border-radius: 6px; font-size: 14px; }
  .rg-fuchips { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 8px; }   /* v271 융합 목록 원소 짝 거르기 */
  .rg-panel .rg-fuchips .rg-mini { font-size: 12px; padding: 3px 9px; background: #1A2148; color: #FFFFFF; border: 2px solid #5A64A0; box-shadow: none; }
  .rg-panel .rg-fuchips .rg-mini.on { background: #FFD23F; color: #1D2340; border-color: #FFF3B0; }
  .rg-panel .rg-fuchips .rg-mini.on b { color: #1D2340 !important; }
  .rg-msg { position: absolute; left: 50%; top: 66%; transform: translateX(-50%); background: rgba(10,14,36,.85); color: #FFE45C; border: 2px solid #0A0E24; border-radius: 8px; padding: 6px 14px; font-size: 15px; pointer-events: none; z-index: 2; width: max-content; max-width: 92%; white-space: normal; word-break: keep-all; text-align: center; line-height: 1.35; box-sizing: border-box; font-family: var(--f-display); }   /* v318 긴 안내가 휴대폰에서 양옆이 잘려 → 두 줄로 */
  .rg-msg[hidden] { display: none; }
  .rg-side { width: min(100%, 560px); display: grid; grid-template-columns: 1fr; gap: 12px; }
  /* v43 크게 보기 */
  /* v104 채널 이동 버튼 (게임 화면 왼쪽) · 창 */
  .rg-chbtn { position: absolute; left: 1.2%; top: 18.5%; z-index: 2; display: grid; gap: 2px; justify-items: center; min-width: 58px; padding: 7px 10px; border-radius: 10px; background: linear-gradient(180deg, rgba(36,44,88,.95), rgba(12,16,40,.95)); border: 2px solid #D8B25A; outline: 2px solid #0A0E24; color: #FFF3D6; font-family: var(--f-display); font-size: 15px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255,226,150,.35), 0 3px 0 rgba(0,0,0,.35); }   /* v127 금테 */
  .rg-chbtn small { font-family: inherit; font-size: 11px; color: #F2D58A; }
  .rg-chbtn:hover { filter: brightness(1.15); }
  .rg-chs { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .rg-chs .rg-srv.cur[disabled] { opacity: 1; border-color: #9AE6FF; box-shadow: 0 0 0 2px rgba(154,230,255,.35), 0 3px 0 rgba(0,0,0,.3); }
  .rg-full { position: absolute; top: 2%; right: 18.4%; width: 36px; height: 36px; z-index: 2; border-radius: 9px; background: rgba(10,14,36,.78); border: 2px solid #0A0E24; color: #FFFFFF; display: none; place-items: center; cursor: pointer; padding: 0; }
  @media (pointer: coarse) { .rg-full { display: grid; } }
  .rg-page .cabinet:fullscreen { max-width: none; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none; background: #05081A; display: flex; align-items: center; justify-content: center; }
  .rg-page .cabinet:-webkit-full-screen { max-width: none; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none; background: #05081A; display: flex; align-items: center; justify-content: center; }
  .rg-page .cabinet.rg-max { position: fixed; inset: 0; z-index: 200; max-width: none; width: 100vw; height: 100dvh; margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none; background: #05081A; display: flex; align-items: center; justify-content: center; }
  .rg-page .cabinet:fullscreen .screen { width: min(100vw, calc(100vh * 1.7778)); border: 0; border-radius: 0; }
  .rg-page .cabinet:-webkit-full-screen .screen { width: min(100vw, calc(100vh * 1.7778)); border: 0; border-radius: 0; }
  .rg-page .cabinet.rg-max .screen { width: min(100vw, calc(100dvh * 1.7778)); border: 0; border-radius: 0; }
  /* v43 스탯 창 */
  .rg-statwin { display: grid; grid-template-columns: 200px 1fr; gap: 12px; align-items: stretch; }
  .rg-statfig { display: grid; gap: 6px; justify-items: center; align-content: start; }
  .rg-statfig .rg-fig { grid-area: auto; width: 100%; height: 156px; } .rg-statfig .rg-fig img { height: 140px; }
  .rg-statfig .nm { font-family: var(--f-display); font-size: 17px; }
  .rg-xp { width: 100%; height: 8px; background: #0A0E24; border-radius: 4px; overflow: hidden; } .rg-xp i { display: block; height: 100%; background: linear-gradient(90deg, #FFD23F, #FFF3B0); }
  .rg-statfig small { color: #AEB7E0; font-size: 12px; }
  .rg-alloc { display: grid; gap: 6px; align-content: start; } .rg-alloc .rg-srvact { margin: 2px 0 0; }
  .rg-sp { font-size: 14px; color: #C9D0F0; } .rg-sp b { font-family: var(--f-display); font-size: 22px; color: #FFD23F; margin-left: 6px; }
  .rg-st { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "lab btns" "ds btns"; gap: 0 10px; align-items: center; background: #141A3C; border: 2px solid #0A0E24; border-left: 5px solid var(--c); border-radius: 10px; padding: 5px 10px; }
  .rg-st .lab { grid-area: lab; display: flex; align-items: baseline; gap: 10px; } .rg-st .lab b { color: var(--c); font-family: var(--f-display); font-size: 18px; } .rg-st .lab span { font-family: var(--f-display); font-size: 20px; color: #FFFFFF; }
  .rg-st small { grid-area: ds; color: #AEB7E0; font-size: 12px; } .rg-st .lab .rg-stmax { font-style: normal; font-size: 12px; font-weight: 700; color: #14193A; background: #FFD23F; border-radius: 999px; padding: 1px 8px; align-self: center; }   /* v187 최대 도달 */ .rg-st .lab small.mx { font-size: 12px; color: #8A93C0; }
  .rg-st .btns { grid-area: btns; display: flex; gap: 6px; } .rg-st .btns .rg-mini { font-size: 15px; padding: 6px 12px; }
  .rg-detailgrid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 12px; }
  .rg-detailgrid div { background: #141A3C; border: 2px solid #0A0E24; border-radius: 10px; padding: 7px 9px; display: grid; gap: 1px; }
  .rg-detailgrid span { font-size: 12px; } .rg-detailgrid b { font-family: var(--f-display); font-size: 19px; color: #FFFFFF; }
  .rg-detailgrid small { font-size: 11px; color: #AEB7E0; line-height: 1.35; } .rg-detailgrid small.pt { color: #8A93C0; }
  .rg-detailgrid em { font-style: normal; } .rg-detailgrid em.s { color: #FFD23F; } .rg-detailgrid em.g { color: #9AE6FF; }
  /* v130 스탯 창 새 꾸미기 (선생님 시안): 금테 칸 · 색 띠 스탯 줄 · 금색 +1 · 테두리 색 능력치 카드 */
  .rg-statui { --gold: #C9A24A; --gold2: #F3D27A; --steel: #8FA6C8; }
  .rg-statui .rg-statwin { grid-template-columns: 230px 1fr 190px; gap: 14px; }   /* v245 오른쪽 계급 칸 */
  .rg-rkcard { position: relative; display: grid; justify-items: center; align-content: start; gap: 5px; padding: 14px 10px; border: 2px solid #C9A24A; border-radius: 6px; background: linear-gradient(180deg, #232F5E, #121A3C); text-align: center; }
  .rg-rkcard .tt { font-family: var(--f-display); color: #FFD23F; font-size: 15px; }
  .rg-rkcard img { width: 92px; height: 92px; object-fit: contain; filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)); }
  .rg-rkcard.sm img { width: 76px; height: 76px; }
  .rg-rkcard .nm { font-family: var(--f-display); font-size: 22px; text-shadow: 0 2px 0 #0A0E24; }
  .rg-rkcard .pt { color: #FFFFFF; font-size: 15px; font-weight: 700; }
  .rg-rkcard small { color: #9AE6FF; font-size: 12px; }
  .rg-rkcard small.lo { color: #FFB86B; }
  .rg-rkwarn { margin: 10px 0 14px; padding: 14px 16px; border: 2px solid #FFB86B; border-radius: 8px; background: #2A1A2E; color: #FFFFFF; font-size: 15px; line-height: 1.7; } .rg-rkwarn b { color: #FFD23F; } .rg-rkwarn em { font-style: normal; color: #FFB0A0; font-weight: 700; }
  .rg-rkcard .rg-rkoff { margin-top: 6px; padding: 5px 10px; border: 1px solid #5A6CA8; border-radius: 6px; background: #0A0E24; color: #FFFFFF; font-size: 13px; cursor: pointer; }   /* v245 계급 표시 끄기 */
  .rg-rkbar { width: 100%; height: 10px; border-radius: 6px; background: #0A0E24; border: 1px solid #5A6CA8; overflow: hidden; }
  .rg-rkbar i { display: block; height: 100%; background: linear-gradient(90deg, #3DDC84, #FFD23F); }
  .rg-rkrec { width: 100%; display: grid; gap: 3px; margin-top: 6px; padding-top: 8px; border-top: 1px dashed rgba(243,210,122,.5); color: #FFFFFF; font-size: 14px; }
  .rg-rkrec > b { color: #FFD23F; font-family: var(--f-display); }
  .rg-rkrec em { font-style: normal; font-weight: 700; } .rg-rkrec em.w { color: #3DDC84; } .rg-rkrec em.l { color: #FF8A8E; } .rg-rkrec span b { color: #FFE45C; }
  .rg-rkwin { display: grid; grid-template-columns: 190px 1fr 250px; gap: 12px; align-items: start; }
  .rg-rkmid { display: grid; gap: 10px; align-content: start; }
  .rg-rkgo { font-family: var(--f-display); font-size: 24px; padding: 18px 12px; border-radius: 12px; border: 3px solid #FFB0A0; color: #FFFFFF; background: linear-gradient(180deg, #E8503F, #9A1A22); box-shadow: 0 0 0 3px #0A0E24, 0 6px 0 #4A0A12; cursor: pointer; text-shadow: 0 2px 0 #4A0A12; }
  .rg-rkgo:hover { filter: brightness(1.12); transform: translateY(-1px); }
  /* v264 장비 도감 */
  .rg-dexchips { display: flex; flex-wrap: wrap; gap: 5px; margin: 4px 0 8px; }
  .rg-dexchips button { font-family: var(--f-display); font-size: 13px; padding: 4px 9px; border-radius: 999px; border: 2px solid var(--tc); background: #0E1532; color: #FFFFFF; cursor: pointer; }
  .rg-dexchips button[aria-pressed="true"] { background: #FFD23F; border-color: #FFD23F; color: #1D2340; }
  .rg-dexnote { margin: 4px 0 8px; color: #DDE6FF; font-size: 13px; line-height: 1.55; } .rg-dexnote b { color: #FFE45C; }
  .rg-dexh { margin: 10px 0 5px; font-family: var(--f-display); font-size: 15px; color: #FFD23F; }
  .rg-dexg { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 7px; }
  .rg-dexg.wide { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
  .rg-dexc { display: flex; gap: 8px; align-items: flex-start; padding: 7px; border-radius: 10px; border: 2px solid var(--c, #5A6CA8); background: linear-gradient(180deg, #1E2A55, #0E1532); }
  .rg-dexc.own { box-shadow: 0 0 0 2px #3DDC84 inset; }
  .rg-dexc img { width: 44px; height: 44px; image-rendering: pixelated; flex: 0 0 44px; background: rgba(10,14,36,.6); border-radius: 8px; }
  .rg-dexc .tx { display: grid; gap: 2px; min-width: 0; }
  .rg-dexc .nm { font-family: var(--f-display); font-size: 14px; color: #FFFFFF; } .rg-dexc .nm .ok { font-style: normal; color: #3DDC84; margin-right: 3px; }
  .rg-dexc .dlv { color: #9AE6FF; font-size: 12px; background: none; padding: 0; }
  .rg-dexc .sts { display: flex; flex-wrap: wrap; gap: 2px 8px; font-size: 12px; color: #DDE6FF; } .rg-dexc .sts b { color: #FFE45C; }
  .rg-dexc .ds { margin: 2px 0; font-size: 12px; color: #FFE9A8; } .rg-dexc .fx { margin: 0; font-size: 12px; color: #9AF0B0; }
  .rg-dexrule { margin-top: 10px; padding: 8px 12px; border-radius: 10px; border: 1px dashed #F3D27A; background: rgba(10,14,36,.55); color: #DDE6FF; font-size: 13px; }
  .rg-dexrule > b { color: #FFD23F; font-family: var(--f-display); } .rg-dexrule ul { margin: 4px 0 0; padding-left: 18px; line-height: 1.6; }
  .rg-dexrule .pos { color: #9AF0B0; } .rg-dexrule .neg { color: #FF8A8E; }
  .rg-dexset { margin-bottom: 9px; padding: 8px 10px; border-radius: 10px; border: 2px solid var(--sc); background: linear-gradient(180deg, #1E2A55, #0E1532); }
  .rg-dexset .top { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; } .rg-dexset .top b { font-family: var(--f-display); font-size: 16px; color: var(--sc); } .rg-dexset .top small { color: #9AE6FF; }
  .rg-dexset .rg-opts li.off { color: #8FA0D8; }
  .rg-dexset .parts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .rg-dexset .pt { display: grid; justify-items: center; gap: 1px; width: 62px; padding: 3px; border-radius: 8px; border: 1px solid #2A3266; background: rgba(10,14,36,.6); }
  .rg-dexset .pt.own { border-color: #3DDC84; } .rg-dexset .pt img { width: 40px; height: 40px; image-rendering: pixelated; } .rg-dexset .pt small { font-size: 11px; color: #FFFFFF; }
  .rg-dext { width: 100%; border-collapse: collapse; font-size: 13px; color: #FFFFFF; }
  .rg-dext th { background: #F3D27A; color: #1D2340; padding: 4px; text-align: center; font-family: var(--f-display); font-weight: 400; } .rg-dext th small { font-size: 11px; }
  .rg-dext td { padding: 3px 6px; border-bottom: 1px solid #2A3266; text-align: center; } .rg-dext td.nm { text-align: left; color: #FFE45C; }
  .rg-dext tr:nth-child(even) td { background: rgba(255,255,255,.04); }
  .rg-ptchat h3 small { font-size: 12px; color: #2F55D9; margin-left: 6px; } .rg-ptlog { list-style: none; margin: 6px 0; padding: 0; max-height: 150px; overflow-y: auto; display: grid; gap: 3px; font-size: 14px; } .rg-ptlog li b { color: #2EAA6E; margin-right: 4px; } .rg-ptlog li.me b { color: #2F55D9; } .rg-ptform { display: flex; gap: 6px; } .rg-ptform input { flex: 1; min-width: 0; padding: 6px 8px; border-radius: 8px; border: 2px solid #2EAA6E; font: inherit; }   /* v372 파티 대화 */
  .rg-ptlist { list-style: none; margin: 8px 0; padding: 0; display: grid; gap: 6px; } .rg-ptrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 10px; background: #1A2446; border: 2px solid #3A4A86; color: #FFF4D0; } .rg-ptrow.me { border-color: #7CFFB2; } .rg-ptrow b { color: #7CFFB2; } .rg-ptrow span { color: #FFD23F; } .rg-ptrow em { font-style: normal; color: #9AE6FF; font-size: 13px; flex: 1; } .rg-ptrow.empty { color: #DDE6FF; font-size: 13px; } .rg-ptck { display: flex; align-items: center; gap: 6px; margin: 8px 0; color: #FFF4D0; font-size: 14px; }   /* v372 파티 */
  .rg-rkrule { margin: 0; padding-left: 18px; color: #DDE6FF; font-size: 13px; line-height: 1.6; } .rg-rkrule b { color: #FFD23F; }
  .rg-rkfind { display: grid; gap: 6px; justify-items: center; text-align: center; padding: 16px 10px; border-radius: 12px; border: 2px solid #FFD23F; background: rgba(10,14,36,.6); color: #9AE6FF; animation: rgRkPulse 1.2s ease-in-out infinite; }
  .rg-rkfind .big { font-family: var(--f-display); font-size: 22px; color: #FFD23F; }
  .rg-rkfind small { color: #FFFFFF; }
  @keyframes rgRkPulse { 50% { box-shadow: 0 0 16px rgba(255,210,63,.55); } }
  .rg-rktop { border: 2px solid #C9A24A; border-radius: 6px; padding: 10px; background: linear-gradient(180deg, #232F5E, #121A3C); }
  .rg-rktop .tt { display: block; font-family: var(--f-display); color: #FFD23F; margin-bottom: 6px; }
  .rg-rktop ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .rg-rktop li { display: grid; grid-template-columns: 22px 26px 1fr auto; grid-template-rows: auto auto; column-gap: 6px; align-items: center; padding: 4px 6px; border-radius: 8px; background: rgba(255,255,255,.05); color: #FFFFFF; font-size: 13px; }
  .rg-rktop li.me { background: rgba(255,210,63,.18); outline: 1px solid #FFD23F; }
  .rg-rktop li em { grid-row: span 2; font-style: normal; font-family: var(--f-display); color: #FFD23F; text-align: center; }
  .rg-rktop li img { grid-row: span 2; width: 26px; height: 26px; object-fit: contain; }
  .rg-rktop li span { color: #FFE45C; font-weight: 700; }
  .rg-rktop li small { grid-column: 3 / span 2; color: #9AE6FF; font-size: 11px; }
  @media (max-width: 760px) { .rg-rkwin { grid-template-columns: 1fr; } }
  .rg-statui .rg-doll, .rg-statui .rg-bag { position: relative; border: 2px solid var(--gold); border-radius: 6px; padding: 14px;
    background: radial-gradient(circle at 7px 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at 7px calc(100% - 7px), var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) calc(100% - 7px), var(--gold2) 2px, transparent 3px), linear-gradient(180deg, #172A47, #0E1A30);
    box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 2px #0A0E24; }
  .rg-statui .rg-statfig .rg-fig { height: 190px; border: 2px solid #0A0E24; border-radius: 8px; background: radial-gradient(circle at 50% 56%, transparent 30%, rgba(120,210,230,.28) 31%, transparent 33%, transparent 43%, rgba(120,210,230,.2) 44%, transparent 46%), radial-gradient(circle at 50% 50%, #24566A, #0E2434 78%); }
  .rg-statui .rg-statfig .rg-fig img { height: 168px; }
  .rg-statui .rg-fig .lv { left: 8px; top: 0; padding: 6px 7px 12px; border-radius: 0; border: 2px solid #6B4A12; border-top: 0; background: linear-gradient(180deg, var(--gold2), #B8862E); color: #1D2340; font-size: 13px; clip-path: polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%); }
  .rg-statui .rg-statfig .nm { color: var(--gold2); font-size: 21px; margin-top: 6px; text-shadow: 0 2px 0 #0A0E24; }
  .rg-statui .rg-xp { height: 14px; border: 2px solid var(--gold); border-radius: 8px; box-shadow: 0 0 0 1px #0A0E24; } .rg-statui .rg-xp i { background: linear-gradient(180deg, #FFE79A, #E8A92A); }
  .rg-statui .rg-statfig small { color: #C9D0F0; }
  .rg-statui .rg-alloc { gap: 9px; }
  .rg-statui .rg-sp { font-size: 16px; font-weight: 700; color: #FFFFFF; display: flex; align-items: center; gap: 4px; } .rg-statui .rg-sp b { font-size: 28px; color: var(--gold2); text-shadow: 0 2px 0 #0A0E24, 0 0 6px rgba(243,210,122,.5); }
  .rg-statui .rg-st { border: 2px solid var(--c); border-left-width: 2px; border-radius: 6px; padding: 9px 12px; box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 1px rgba(0,0,0,.4);
    background: linear-gradient(90deg, color-mix(in srgb, var(--c) 32%, #121C33) 0%, #121C33 38%, #121C33 100%); position: relative; }
  .rg-statui .rg-st::before { content: ''; position: absolute; left: -2px; top: 6px; bottom: 6px; width: 4px; border-radius: 2px; background: var(--c); box-shadow: 0 0 8px var(--c); }
  .rg-statui .rg-st .lab b { font-size: 24px; text-shadow: 0 2px 0 #0A0E24; } .rg-statui .rg-st .lab span { font-size: 26px; } .rg-statui .rg-st .lab small.mx { font-size: 15px; color: #AEB7E0; }
  .rg-statui .rg-st small { color: #DDE2F5; font-size: 13px; }
  .rg-statui .rg-st .btns { gap: 8px; } .rg-statui .rg-st .btns .rg-mini { min-width: 50px; height: 42px; font-size: 17px; font-family: var(--f-display); border-radius: 6px; border: 2px solid #6B4A12; box-shadow: 0 0 0 1px #0A0E24, inset 0 2px 0 rgba(255,255,255,.4); background: linear-gradient(180deg, var(--gold2), #C8922E); color: #1D2340; }
  .rg-statui .rg-st .btns .rg-mini.ghost { background: linear-gradient(180deg, #2C3A66, #1A2446); color: #FFFFFF; border-color: var(--steel); box-shadow: 0 0 0 1px #0A0E24, inset 0 1px 0 rgba(255,255,255,.2); }
  .rg-statui .rg-detailgrid { gap: 10px; margin-top: 14px; }
  .rg-statui .rg-detailgrid div { background: linear-gradient(180deg, #141F3C, #0E1530); border: 2px solid var(--gold); border-radius: 6px; padding: 9px 12px; box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 1px rgba(0,0,0,.5); }
  .rg-statui .rg-detailgrid div:nth-child(4n+2), .rg-statui .rg-detailgrid div:nth-child(4n+4) { border-color: var(--steel); }
  .rg-statui .rg-detailgrid span { font-size: 13px; font-weight: 700; } .rg-statui .rg-detailgrid b { font-size: 26px; color: var(--c); text-shadow: 0 2px 0 #0A0E24; margin: 2px 0; }
  .rg-statui .rg-detailgrid small { color: #C9D0F0; font-size: 12px; } .rg-statui .rg-detailgrid small.pt { color: #AEB7E0; }
  .rg-statui .sub { color: #DDE2F5; }
  .rg-statui .rg-defgrid { grid-template-columns: repeat(6, 1fr); gap: 8px; margin-top: 10px; }
  .rg-statui .rg-defgrid div { border: 2px solid var(--c); border-radius: 6px; background: linear-gradient(180deg, #141F3C, #0E1530); padding: 5px 6px; box-shadow: 0 0 0 2px #0A0E24; font-size: 13px; font-weight: 700; }
  .rg-statui .rg-defgrid b { font-size: 18px; }
  /* v248 게임 시작 화면 (반복 영상 + 제목 + START) · 이야기 영상 */
  @font-face { font-family: 'GoCinzel'; src: url(games/action/rpg/font/cinzel_t.woff2) format('woff2'); font-display: swap; }
  @font-face { font-family: 'GoBHS'; src: url(games/action/rpg/font/bhs_t.woff2) format('woff2'); font-display: swap; }
  .rg-title { position: absolute; inset: 0; z-index: 30; overflow: hidden; background: #0E0A24 url(games/action/rpg/vid/title_poster.jpg?v=248) center / cover; container-type: size; transition: opacity .5s; }
  .rg-title.out { opacity: 0; pointer-events: none; }
  .rg-title[hidden] { display: none; }
  .rg-tt-vid { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .rg-tt-vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 28%, transparent 40%, rgba(10,6,30,.5) 100%), linear-gradient(to bottom, rgba(20,10,50,.4), transparent 38%); pointer-events: none; }
  .rg-tt-head { position: absolute; top: 20.5cqh; left: 0; right: 0; text-align: center; pointer-events: none; }
  .rg-tt-name { display: inline-block; font-family: 'GoCinzel', 'Times New Roman', serif; font-weight: 900; font-size: 8.2cqw; letter-spacing: .15cqw; line-height: 1;
    background: linear-gradient(100deg, #FFF7D6 0%, #FFD86B 30%, #F2A33A 45%, #FFFBEA 50%, #F2A33A 55%, #FFE9A8 70%, #C8741E 100%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 0 .2cqw #3A1A00) drop-shadow(0 .35cqw 0 #5A2A08) drop-shadow(0 0 1.4cqw rgba(255,200,90,.85)) drop-shadow(0 0 3.2cqw rgba(160,90,255,.7)); animation: rgTtShine 4.5s linear infinite; }
  .rg-tt-name span { background: linear-gradient(100deg, #E8F6FF 0%, #8FD3FF 35%, #5A8CFF 48%, #FFFFFF 52%, #5A8CFF 58%, #C8B0FF 100%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: rgTtShine 4.5s linear infinite; }
  @keyframes rgTtShine { 0% { background-position: 120% 0; } 60%, 100% { background-position: -30% 0; } }
  .rg-tt-orn { display: flex; align-items: center; justify-content: center; gap: 1.1cqw; margin-top: 1.1cqw; }
  .rg-tt-orn i { display: block; height: 2px; width: 13cqw; background: linear-gradient(90deg, transparent, #FFD86B, transparent); }
  .rg-tt-orn em { display: flex; gap: .7cqw; }
  .rg-tt-orn b { width: 1.1cqw; height: 1.1cqw; border-radius: 50%; background: var(--c); box-shadow: 0 0 .8cqw var(--c), 0 0 1.7cqw var(--c); animation: rgTtOrb 2.8s ease-in-out infinite; }
  .rg-tt-orn b:nth-child(2) { animation-delay: .2s; } .rg-tt-orn b:nth-child(3) { animation-delay: .4s; } .rg-tt-orn b:nth-child(4) { animation-delay: .6s; } .rg-tt-orn b:nth-child(5) { animation-delay: .8s; } .rg-tt-orn b:nth-child(6) { animation-delay: 1s; } .rg-tt-orn b:nth-child(7) { animation-delay: 1.2s; }
  @keyframes rgTtOrb { 0%, 100% { transform: scale(1); filter: brightness(1); } 50% { transform: scale(1.35); filter: brightness(1.5); } }
  .rg-tt-sub { display: inline-block; margin-top: .6cqw; font-family: 'GoBHS', 'Jua', sans-serif; font-size: 2.8cqw; letter-spacing: 1.1cqw; padding-left: 1.1cqw;
    background: linear-gradient(180deg, #FFFFFF, #FFE9A8 50%, #FFC44D); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 .15cqw 0 #3A1A50) drop-shadow(0 0 .6cqw rgba(255,170,60,.9)) drop-shadow(0 0 .15cqw #1D0A30); }
  .rg-tt-start { position: absolute; left: 50%; bottom: 14.5cqh; transform: translateX(-50%); font-family: 'GoCinzel', 'Times New Roman', serif; font-weight: 900; font-size: 2.7cqw; letter-spacing: .5cqw; color: #1D2340; cursor: pointer;
    padding: 1.1cqw 5cqw; border-radius: 4cqw; background: linear-gradient(180deg, #FFF3B0, #FFD23F 55%, #F2A33A); border: .25cqw solid #FFF7D6;
    box-shadow: 0 0 0 .25cqw #7A4A10, 0 0 2cqw rgba(255,210,63,.9), 0 0 4.6cqw rgba(160,90,255,.6); animation: rgTtPulse 2s ease-in-out infinite; }
  .rg-tt-start:hover { filter: brightness(1.08); }
  .rg-tt-start.wait { animation: none; filter: saturate(.85); }
  @keyframes rgTtPulse { 0%, 100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.05); } }
  .rg-tt-bar { position: absolute; left: 50%; bottom: 8.5cqh; transform: translateX(-50%); width: 24cqw; height: .7cqw; min-height: 5px; border-radius: 6px; background: rgba(20,16,50,.75); border: 1px solid #8FD3FF; overflow: hidden; }
  .rg-tt-bar b { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #8FD3FF, #FFD23F); transition: width .3s; }
  .rg-tt-pct { position: absolute; left: 0; right: 0; bottom: 3.6cqh; text-align: center; font-family: 'Jua', sans-serif; font-size: 1.35cqw; color: #BEE6FF; text-shadow: 0 1px 2px #0A0E24; }
  .rg-tt-snd { position: absolute; right: 1.7cqw; top: 2.5cqh; width: 3.6cqw; height: 3.6cqw; min-width: 30px; min-height: 30px; border-radius: 50%; background: rgba(20,16,50,.72); border: 2px solid #8FD3FF; color: #FFFFFF; font-size: 1.7cqw; cursor: pointer; display: grid; place-items: center; }
  .rg-movie { position: absolute; inset: 0; z-index: 31; background: #000; }
  .rg-movie[hidden] { display: none; }
  .rg-movie video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #000; }
  .rg-mv-skip { position: absolute; right: 14px; bottom: 14px; padding: 8px 16px; border-radius: 20px; border: 2px solid #FFD23F; background: rgba(10,14,36,.8); color: #FFE9A8; font-family: 'Jua', sans-serif; font-size: 16px; cursor: pointer; }
  .rg-mv-cap { position: absolute; left: 14px; top: 12px; padding: 5px 12px; border-radius: 6px; background: rgba(10,14,36,.75); color: #FFE9A8; font-family: 'Jua', sans-serif; font-size: 15px; }
  .rg-mv-cap:empty { display: none; }
  /* v267 영상 자막 (대사·공략 힌트를 영상 위 글자로 · D.MOVIES[].subs = [{ a, b, who, role, col, text }]) */
  .rg-mv-sub { position: absolute; left: 50%; bottom: 64px; transform: translateX(-50%); width: min(760px, 88%); padding: 10px 18px 12px; border-radius: 16px; border: 3px solid var(--sc, #FFD23F); background: rgba(10,14,36,.86); color: #FFFFFF; font-size: 17px; line-height: 1.55; box-shadow: 0 0 18px color-mix(in srgb, var(--sc, #FFD23F) 50%, transparent); animation: mvSubIn .35s ease-out both; }
  .rg-mv-sub[hidden] { display: none; }
  .rg-mv-sub .who { display: inline-block; margin-bottom: 3px; padding: 1px 10px; border-radius: 10px; background: var(--sc, #FFD23F); color: #1D2340; font-family: 'Jua', sans-serif; font-size: 15px; }
  .rg-mv-sub .who small { margin-left: 5px; font-size: 12px; }
  .rg-mv-sub p { margin: 0; } .rg-mv-sub b { color: #FFE45C; }
  @keyframes mvSubIn { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
  @media (max-width: 760px) { .rg-mv-sub { font-size: 13.5px; padding: 7px 12px 9px; } .rg-mv-sub .who { font-size: 13px; } }
  .rg-vidlist { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; margin-top: 10px; }
  .rg-vidlist button { position: relative; display: grid; gap: 4px; text-align: left; padding: 8px; border-radius: 10px; border: 2px solid #C9A24A; background: linear-gradient(180deg, #1E2A55, #0E1532); color: #FFF4D0; cursor: pointer; font-family: 'Jua', sans-serif; }
  .rg-vidlist button:hover { border-color: #FFD23F; }
  .rg-vidlist img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 6px; border: 1px solid #5A6CA8; }
  .rg-vidlist .pl { position: absolute; left: 50%; top: 34%; transform: translate(-50%, -50%); width: 44px; height: 44px; border-radius: 50%; background: rgba(10,14,36,.7); border: 2px solid #FFD23F; color: #FFD23F; display: grid; place-items: center; font-size: 18px; }
  .rg-vidlist b { font-size: 15px; color: #FFE9A8; } .rg-vidlist small { font-size: 12px; color: #BEE6FF; }
  .rg-vidlist .lock { cursor: default; border-color: #3A4A80; } .rg-vidlist .lock img { filter: blur(4px) brightness(.5); } .rg-vidlist .lock .pl { border-color: #8FD3FF; color: #8FD3FF; }
  /* v252 전설(세트)·전설(특별) */
  .rg-lk-set { background: #0E5A55 !important; color: #BFFFF7 !important; border: 1px solid #3DE0D0; }
  .rg-lk-sp { background: #6A2A10 !important; color: #FFD9B0 !important; border: 1px solid #FF8A3D; }
  .rg-lk-base { background: #5A4410 !important; color: #FFF0B0 !important; border: 1px solid #FFD23F; }
  .rg-setbox { display: flex; align-items: center; gap: 8px; margin: 6px 0 2px; font-size: 14px; }
  .rg-setdots { display: inline-flex; gap: 4px; } .rg-setdots i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--sc, #3DE0D0); } .rg-setdots i.f { background: var(--sc, #3DE0D0); box-shadow: 0 0 6px var(--sc, #3DE0D0); }
  .rg-setopts li.son { color: #3DDC84; border-color: #3DDC84; background: rgba(61,220,132,.12); } .rg-setopts li.soff { color: #5A6CA8; border-style: dashed; border-color: #3A4A80; }
  /* v130 저승 웹툰 (관문 소개 · 보스 등장 컷) */
  .rg-toon { position: absolute; inset: 0; z-index: 6; background: rgba(6,4,14,.84); display: flex; justify-content: center; }
  .rg-toon[hidden] { display: none; }
  .rg-toon .tn-strip { width: min(600px, 94%); height: 100%; display: flex; flex-direction: column; background: #F7F1E3; border-left: 3px solid #0A0E24; border-right: 3px solid #0A0E24; }
  .rg-toon .tn-top { display: flex; align-items: center; gap: 8px; padding: 6px 10px; background: #1D2340; color: #FFE79A; font-family: var(--f-display); font-size: 16px; }
  .rg-toon .tn-top b { flex: 1; } .rg-toon .tn-skip { background: #2C3A66; color: #FFFFFF; border: 2px solid #8FA6C8; border-radius: 6px; font-size: 13px; padding: 3px 10px; cursor: pointer; }
  .rg-toon .tn-list { flex: 1; overflow-y: auto; padding: 12px 14px 4px; display: flex; flex-direction: column; gap: 14px; scroll-behavior: smooth; cursor: pointer; }
  .rg-toon .tn-cut { position: relative; border: 3px solid #0A0E24; border-radius: 4px; overflow: hidden; animation: tnIn .45s ease-out both; flex: none; box-shadow: 4px 4px 0 rgba(10,14,36,.25); }
  @keyframes tnIn { from { opacity: 0; transform: translateY(26px) scale(.97); } to { opacity: 1; transform: none; } }
  /* v170 그림 컷 (왕을 죽인 검이 깨어나는 웹툰) · sfx = 큰 효과음 글자 · cap = 아래 설명 상자 */
  .rg-toon .tn-cut.pic { padding: 0; background: #0A0E24; }
  .rg-toon .tn-cut.pic img { display: block; width: 100%; height: auto; image-rendering: auto; }
  .rg-toon .tn-cut.pic.shake img { animation: tnShake .09s linear 6 alternate, tnIn .45s ease-out both; }
  @keyframes tnShake { from { transform: translate(-3px, 1px) rotate(-.4deg); } to { transform: translate(3px, -1px) rotate(.4deg); } }
  .rg-toon .tn-cut.pic.flash::after { content: ''; position: absolute; inset: 0; background: #FFFFFF; animation: tnFlash .9s ease-out both; pointer-events: none; }
  @keyframes tnFlash { from { opacity: 1; } to { opacity: 0; } }
  .rg-toon .tn-sfx { position: absolute; top: 8%; right: 5%; font-family: var(--f-display); font-size: 34px; color: #FFE79A; transform: rotate(-8deg); text-shadow: 0 3px 0 #0A0E24, 3px 0 0 #0A0E24, -3px 0 0 #0A0E24, 0 -3px 0 #0A0E24, 0 0 14px #FF8A3D; animation: tnPop .45s .25s ease-out both; }
  .rg-toon .tn-sfx.l { right: auto; left: 5%; transform: rotate(6deg); }
  .rg-toon .tn-sfx.big { font-size: 46px; color: #FFFFFF; text-shadow: 0 4px 0 #8A5A12, 4px 0 0 #8A5A12, -4px 0 0 #8A5A12, 0 -4px 0 #8A5A12, 0 0 20px #FFD23F; }
  .rg-toon .tn-cap { position: absolute; left: 10px; bottom: 10px; max-width: 86%; background: #FFF3B0; color: #1D2340; border: 2px solid #1D2340; padding: 6px 12px; font-size: 14px; line-height: 1.5; box-shadow: 3px 3px 0 #0A0E24; animation: tnIn .4s .35s ease-out both; }
  .rg-toon .tn-cap b { color: #B8321E; }
  @media (max-width: 760px) { .rg-toon .tn-sfx { font-size: 24px; } .rg-toon .tn-sfx.big { font-size: 32px; } .rg-toon .tn-cap { font-size: 12.5px; } }
  .rg-toon .tn-cut.nar { min-height: 150px; padding: 18px 16px; background-size: cover; background-position: center; color: #FFFFFF; display: grid; align-content: center; gap: 10px; }
  .rg-toon .tn-big { font-family: var(--f-display); font-size: 28px; color: #FFE79A; text-shadow: 0 3px 0 #0A0E24, 0 0 12px var(--c); }
  .rg-toon .tn-big small { display: block; font-size: 15px; color: #FFFFFF; text-shadow: 0 2px 0 #0A0E24; }
  .rg-toon .tn-box { justify-self: start; max-width: 92%; background: #FFF3B0; color: #1D2340; border: 2px solid #1D2340; padding: 8px 12px; font-size: 14px; line-height: 1.55; box-shadow: 3px 3px 0 #0A0E24; }
  .rg-toon .tn-cut.say { display: grid; grid-template-columns: 150px 1fr; align-items: center; gap: 4px; min-height: 180px; padding: 10px 12px 10px 4px;
    background: radial-gradient(circle at 22% 60%, color-mix(in srgb, var(--c) 55%, transparent), transparent 60%), repeating-conic-gradient(from 0deg at 22% 60%, rgba(255,255,255,.06) 0 6deg, transparent 6deg 14deg), linear-gradient(180deg, #2A1838, #120A1E); }
  .rg-toon .tn-cut.say.r { grid-template-columns: 1fr 150px; padding: 10px 4px 10px 12px; background: radial-gradient(circle at 78% 60%, color-mix(in srgb, var(--c) 55%, transparent), transparent 60%), repeating-conic-gradient(from 0deg at 78% 60%, rgba(255,255,255,.06) 0 6deg, transparent 6deg 14deg), linear-gradient(180deg, #2A1838, #120A1E); }
  .rg-toon .tn-cut.say.r img { order: 2; } .rg-toon .tn-cut.say.r .tn-bub { order: 1; }
  .rg-toon .tn-cut.say img { width: 150px; height: 170px; object-fit: contain; object-position: bottom; filter: drop-shadow(0 4px 0 rgba(0,0,0,.5)); animation: tnPop .5s .15s ease-out both; }
  @keyframes tnPop { from { transform: translateY(14px) scale(.9); opacity: 0; } to { transform: none; opacity: 1; } }
  .rg-toon .tn-cut.say.king { min-height: 230px; grid-template-columns: 190px 1fr; } .rg-toon .tn-cut.say.king img { width: 190px; height: 215px; }
  .rg-toon .tn-bub { position: relative; background: #FFFFFF; color: #1D2340; border: 3px solid #0A0E24; border-radius: 22px; padding: 10px 14px 12px; font-size: 14.5px; line-height: 1.55; box-shadow: 3px 3px 0 #0A0E24; animation: tnIn .4s .3s ease-out both; }
  .rg-toon .tn-bub::before { content: ''; position: absolute; left: -16px; top: 46%; border: 9px solid transparent; border-right: 14px solid #0A0E24; }
  .rg-toon .tn-bub::after { content: ''; position: absolute; left: -10px; top: calc(46% + 2px); border: 7px solid transparent; border-right: 11px solid #FFFFFF; }
  .rg-toon .r .tn-bub::before { left: auto; right: -16px; border-right: 9px solid transparent; border-left: 14px solid #0A0E24; }
  .rg-toon .r .tn-bub::after { left: auto; right: -10px; border-right: 7px solid transparent; border-left: 11px solid #FFFFFF; }
  .rg-toon .king .tn-bub { border-color: #8A5A12; box-shadow: 3px 3px 0 #8A5A12, 0 0 0 3px #F3D27A; }
  .rg-toon .tn-nm { display: inline-block; margin: -2px 0 4px; padding: 1px 10px; border-radius: 10px; background: var(--c); color: #1D2340; font-family: var(--f-display); font-size: 14px; border: 2px solid #0A0E24; }
  .rg-toon .tn-nm small { font-family: inherit; font-size: 11px; margin-left: 4px; }
  .rg-toon .tn-bub p { margin: 0; }
  .rg-toon .tn-end { padding: 8px 14px 12px; display: flex; justify-content: center; gap: 8px; }
  .rg-toon .tn-end[hidden] { display: none; }
  .rg-toon.one .tn-list { justify-content: center; }   /* 보스 한 컷은 가운데 */
  .rg-toon .tn-go { font-family: var(--f-display); font-size: 18px; padding: 8px 22px; border-radius: 8px; border: 2px solid #6B4A12; background: linear-gradient(180deg, #F3D27A, #C8922E); color: #1D2340; cursor: pointer; box-shadow: 0 3px 0 #0A0E24; }
  .rg-toon .tn-hint { text-align: center; font-size: 12px; color: #3A4270; padding: 2px 0 6px; }
  @media (max-width: 760px) { .rg-toon .tn-cut.say, .rg-toon .tn-cut.say.king { grid-template-columns: 110px 1fr; min-height: 150px; } .rg-toon .tn-cut.say.r { grid-template-columns: 1fr 110px; } .rg-toon .tn-cut.say img, .rg-toon .tn-cut.say.king img { width: 110px; height: 140px; } .rg-toon .tn-bub { font-size: 13px; } }
  /* v131 환생 */
  .rg-reb { width: 100%; display: grid; gap: 4px; justify-items: center; margin-top: 8px; padding-top: 8px; border-top: 1px dashed rgba(243,210,122,.5); }
  .rg-reb .cnt { font-size: 13px; color: #C9D0F0; } .rg-reb .cnt b { color: #F3D27A; font-family: var(--f-display); font-size: 17px; }
  .rg-rebbtn { width: 100%; font-family: var(--f-display); font-size: 16px; padding: 7px 10px; border-radius: 8px; cursor: pointer; border: 2px solid #6B4A12; background: linear-gradient(180deg, #FFE79A, #E8A92A); color: #1D2340; box-shadow: 0 0 0 1px #0A0E24, 0 0 12px rgba(255,210,90,.55); }
  .rg-rebbtn[disabled] { background: linear-gradient(180deg, #2C3A66, #1A2446); color: #AEB7E0; border-color: #4A5A8A; box-shadow: 0 0 0 1px #0A0E24; cursor: default; }
  .rg-king10 { margin-top: 10px; padding: 8px 10px; border: 2px solid #F3D27A; border-radius: 10px; background: #1D2340; } .rg-king10 .tt { color: #FFD23F; display: block; margin-bottom: 6px; } .rg-king10 ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; } .rg-king10 li { display: grid; grid-template-columns: 26px 1fr auto; gap: 6px; align-items: center; font-size: 13px; color: #FFFFFF; } .rg-king10 li .no { color: #FFD23F; font-weight: bold; text-align: center; } .rg-king10 li small { color: #9AE6FF; font-size: 11px; } .rg-king10 li.me b { color: #9AF0B0; } .rg-rec2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .rg-rec2 .rg-king10 { margin-top: 10px; } .rg-rec2 .rg-king10 li small.t { color: #7DFFC4; font-size: 13px; font-weight: bold; } @media (max-width: 640px) { .rg-rec2 { grid-template-columns: 1fr; } }   /* v256 왼쪽 = 먼저 깬 10명 · 오른쪽 = 빨리 잡은 10명 */
  .rg-god { margin-top: 6px; font-size: 12px; color: #FFD23F; display: flex; gap: 6px; align-items: center; white-space: nowrap; }
  .rg-ttl { width: 100%; display: grid; gap: 4px; justify-items: center; margin-top: 6px; } .rg-ttl label { font-size: 12px; color: #F3D27A; display: flex; white-space: nowrap; gap: 6px; align-items: center; } .rg-ttl select { max-width: 150px; font-size: 11px; padding: 2px 4px; border-radius: 6px; border: 1px solid #F3D27A; background: #1D2340; color: #FFE45C; } .rg-ttl small { font-size: 10px; color: #9AE6FF; line-height: 1.4; text-align: left; }
  .rg-reb .cdc { font-size: 12px; color: #9AE6FF; } .rg-reb .cdc b { color: #5CF0E0; }   /* v305 환생 쿨타임 감소 */
  .rg-reb small { font-size: 11px; color: #AEB7E0; text-align: center; line-height: 1.35; }
  .rg-rebwin { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 6px 0 12px; }
  .rg-rebinfo, .rg-rebwarn { border: 2px solid #C9A24A; border-radius: 8px; padding: 10px 12px; background: linear-gradient(180deg, #172A47, #0E1A30); }
  .rg-rebwarn { border-color: #FF8A8E; background: linear-gradient(180deg, #3A1A2A, #1E0E1A); }
  .rg-rebwin .tt { font-family: var(--f-display); font-size: 17px; color: #F3D27A; } .rg-rebwarn .tt { color: #FF9AA0; }
  .rg-rebwin ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 5px; font-size: 13.5px; line-height: 1.5; } .rg-rebwin b.g { color: #9AF0B0; } .rg-rebwarn b { color: #FFE45C; }
  @media (max-width: 760px) { .rg-rebwin { grid-template-columns: 1fr; } }
  /* v44 거래 */
  .rg-trade { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .rg-trade .rg-bag.ok { border-color: #3DDC84; box-shadow: 0 0 0 2px #3DDC84 inset; }
  .rg-trade .tt { display: flex; align-items: center; gap: 8px; font-family: var(--f-display); font-size: 16px; margin-bottom: 6px; }
  .rg-trade .tt em { font-style: normal; font-size: 12px; background: #3DDC84; color: #0A0E24; border-radius: 6px; padding: 0 6px; }
  .rg-trlist { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; min-height: 52px; align-items: start; }
  .rg-trempty { grid-column: 1 / -1; color: #8A93C0; font-size: 13px; padding: 10px 0; }
  .rg-trgold { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13px; }
  .rg-trgold input { width: 110px; color: #1D2340; padding: 4px 6px; border-radius: 6px; border: 2px solid #0A0E24; font-size: 14px; }
  .rg-trgold small { color: #AEB7E0; }
  /* v42 서버 고르기 */
  .rg-srvs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
  .rg-srv { position: relative; display: grid; gap: 6px; text-align: left; background: linear-gradient(180deg, #2A3266, #182050); color: #EEF1FF; border: 2px solid #0A0E24; border-radius: 12px; padding: 10px 10px 8px; cursor: pointer; box-shadow: 0 3px 0 rgba(0,0,0,.3); transition: transform .1s, filter .1s; }
  .rg-srv:hover:not([disabled]) { transform: translateY(-2px); filter: brightness(1.12); }
  .rg-srv[disabled] { opacity: .5; cursor: default; }
  .rg-guest { position: absolute; left: 50%; top: 6px; transform: translateX(-50%); z-index: 2; font: 700 13px/1.2 inherit; background: #FFD23F; color: #1D2340; border: 2px solid #1D2340; border-radius: 999px; padding: 5px 12px; box-shadow: 0 3px 0 #1D2340; cursor: pointer; animation: rgGuestB 1.6s ease-in-out infinite; }
  @keyframes rgGuestB { 50% { transform: translateX(-50%) scale(1.05); } }
  .rg-guestwarn { background: rgba(255,210,63,.12); border: 2px solid #FFD23F; border-radius: 10px; padding: 8px 14px; margin: 8px 0; line-height: 1.6; } .rg-guestwarn ul { margin: 4px 0 0; padding-left: 20px; }
  .rg-srv.busy { background: linear-gradient(180deg, #FFB25C, #E0701E); color: #1D2340; border-color: #7A3A00; }   /* v203 50명부터 주황 */
  .rg-srv.full { background: linear-gradient(180deg, #FF6E73, #C8282E); color: #FFFFFF; border-color: #5A0A0E; opacity: 1; }   /* v203 60명 빨강 */
  .rg-srv.busy small, .rg-srv.full small { font-weight: 700; }
  .rg-srv.cur { border-color: #9AE6FF; box-shadow: 0 0 0 2px #9AE6FF inset, 0 3px 0 rgba(0,0,0,.3); }
  .rg-srv b { font-family: var(--f-display); font-size: 18px; }
  .rg-srv em { position: absolute; right: 6px; top: 6px; font-style: normal; font-size: 11px; background: #3DDC84; color: #0A0E24; border-radius: 6px; padding: 0 6px; }
  .rg-srv em.me { background: #9AE6FF; }
  .rg-srv .bar { height: 8px; background: #0A0E24; border-radius: 4px; overflow: hidden; }
  .rg-srv .bar i { display: block; height: 100%; border-radius: 4px; }
  .rg-srv small { font-size: 12px; color: #C9D0F0; }
  .rg-srvact { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 6px; }
  .rg-srvact .rg-mini { font-size: 15px; padding: 8px 16px; }
  /* v41 가게 사람 (초상화 + 말풍선) */
  .rg-npc { display: flex; gap: 12px; align-items: center; background: linear-gradient(90deg, rgba(255,255,255,.09), rgba(255,255,255,.02)); border: 2px solid #0A0E24; border-radius: 12px; padding: 8px 12px; margin: 0 0 10px; }
  .rg-npc img { width: 64px; height: 64px; flex: none; image-rendering: pixelated; border-radius: 10px; background: radial-gradient(circle at 50% 30%, #5C86FF, #2F3FA0); border: 2px solid #0A0E24; }
  .rg-npc b { font-family: var(--f-display); font-size: 17px; }
  .rg-npc p { position: relative; margin: 4px 0 0 6px; background: #FFFDF4; color: #1D2340; border: 2px solid #0A0E24; border-radius: 10px; padding: 6px 10px; font-size: 14px; line-height: 1.45; }
  .rg-npc p::before { content: ''; position: absolute; left: -9px; top: 10px; border: 7px solid transparent; border-right-color: #0A0E24; border-left: 0; }
  .rg-npc p::after { content: ''; position: absolute; left: -5px; top: 12px; border: 5px solid transparent; border-right-color: #FFFDF4; border-left: 0; }
  /* v41 가방 창 */
  .rg-inv { display: grid; grid-template-columns: 318px minmax(0, 1fr); gap: 12px; align-items: start; }   /* v129 왼쪽 넓힘 (캐릭터·능력치가 잘리지 않게) */
  .rg-doll, .rg-bag { background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(0,0,0,.14)); border: 2px solid #0A0E24; border-radius: 14px; padding: 10px; box-shadow: inset 0 1px 0 rgba(255,255,255,.12); }
  .rg-dollgrid { display: grid; grid-template-columns: 64px minmax(0, 1fr) 64px; grid-template-rows: repeat(3, 76px); grid-template-areas: "helmet fig weapon" "armor fig ring" "boots fig ."; gap: 6px; }
  .rg-fig { grid-area: fig; position: relative; border-radius: 12px; background: radial-gradient(ellipse at 50% 88%, rgba(255,210,63,.38), transparent 40%), radial-gradient(circle at 50% 35%, #4A5AB0, #1A2148 75%); border: 2px solid #0A0E24; display: grid; place-items: center; overflow: hidden; }
  .rg-fig img { height: 196px; max-width: 100%; object-fit: contain; image-rendering: auto; filter: drop-shadow(0 4px 0 rgba(0,0,0,.35)); }
  .rg-fig .lv { position: absolute; left: 6px; top: 6px; background: #FFD23F; color: #1D2340; border: 2px solid #0A0E24; border-radius: 6px; font-size: 12px; padding: 0 6px; font-family: var(--f-display); }
  .rg-eqs { position: relative; display: grid; place-items: center; background: radial-gradient(circle at 35% 30%, #2E3870, #0F1430 70%); border: 2px solid var(--c); border-radius: 10px; cursor: pointer; padding: 0 0 10px; color: #EEF1FF; transition: transform .1s, filter .1s; }
  .rg-eqs img { width: 42px; height: 42px; image-rendering: auto; }   /* v242 새 아이콘은 부드럽게 */
  .rg-eqs small { position: absolute; bottom: 2px; left: 0; right: 0; font-size: 10px; color: #AEB7E0; text-align: center; }
  .rg-eqs.empty { border-style: dashed; border-color: #3A4270; }
  .rg-eqs img.ph { opacity: .2; filter: grayscale(1) brightness(1.6); }
  .rg-eqs.rare, .rg-cell.rare { box-shadow: 0 0 10px var(--g), inset 0 0 0 1px var(--g); }
  .rg-eqs.sel, .rg-cell.sel { outline: 3px solid #FFD23F; outline-offset: 1px; }
  .rg-statgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin: 10px 0; }
  .rg-statgrid div { min-width: 0; overflow: hidden; white-space: nowrap; gap: 3px; background: #141A3C; border: 2px solid #0A0E24; border-radius: 8px; padding: 4px 6px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; }
  .rg-statgrid span { overflow: hidden; text-overflow: ellipsis; }
  .rg-statgrid b { color: #FFFFFF; font-family: var(--f-display); font-size: 14px; }
  .rg-bag { min-width: 0; } .rg-bag .rg-tabs { margin-top: 0; }
  .rg-grid { display: grid; grid-template-columns: repeat(10, 1fr); gap: 5px; }
  .rg-metuse { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 10px 0 0; padding: 8px 10px; border-radius: 10px; border: 2px solid #8A6CFF; background: rgba(110,80,220,.22); } .rg-metuse img { width: 28px; height: 28px; } .rg-metuse b { color: #FFD23F; } .rg-metuse small { color: #CFE0FF; }
  .rg-meteor { display: flex; align-items: center; gap: 10px; margin-top: 10px; padding: 10px; border-radius: 12px; border: 2px solid #8A6CFF; background: linear-gradient(90deg, rgba(110,80,220,.28), rgba(20,24,60,.5)); }
  .rg-meteor img { width: 48px; height: 48px; image-rendering: auto; } .rg-meteor .grow { display: flex; flex-direction: column; gap: 3px; } .rg-meteor b { color: #FFD23F; } .rg-meteor small { color: #CFE0FF; }
  .rg-meteor .btns { display: flex; flex-direction: column; align-items: stretch; gap: 6px; flex: none; } .rg-meteor .btns .rg-check { white-space: nowrap; margin: 0; } .ladder.met > * { box-shadow: 0 0 0 2px #8A6CFF inset; }   /* v223 원석 */
  .rg-store { background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(0,0,0,.14)); border: 2px solid #0A0E24; border-radius: 14px; padding: 10px; margin-top: 10px; } .rg-store h4 { margin: 0 0 8px; color: #FFD23F; font-size: 16px; } .rg-store h4 small { color: #9AE6FF; font-size: 13px; margin-left: 6px; }   /* v222 창고 */
  .rg-cell { position: relative; aspect-ratio: 1; display: grid; place-items: center; background: radial-gradient(circle at 35% 30%, #2A3266, #12183A 75%); border: 2px solid var(--c, #2A3260); border-radius: 8px; padding: 0; cursor: pointer; transition: transform .1s, filter .1s; min-width: 0; }
  .rg-cell.empty { background: rgba(10,14,36,.5); border: 2px solid #20264E; cursor: default; box-shadow: inset 0 2px 4px rgba(0,0,0,.4); }
  .rg-cell img { width: 84%; height: 84%; image-rendering: auto; filter: drop-shadow(0 2px 2px rgba(5,8,24,.55)); }   /* v242 새 아이콘 (부드럽게 · 살짝 그림자) */
  .rg-cell .n { position: absolute; right: 3px; bottom: 0; font-size: 12px; font-family: var(--f-display); color: #FFFFFF; text-shadow: 0 0 2px #0A0E24, 0 0 3px #0A0E24; }
  .rg-cell .lk { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(210,52,58,.88); font-size: 10px; color: #FFFFFF; border-radius: 0 0 6px 6px; line-height: 1.3; }
  .rg-cell.off img { filter: grayscale(.7) brightness(.8); }
  .rg-cell:not(.empty):hover, .rg-eqs:hover { transform: translateY(-1px); filter: brightness(1.15); }
  .rg-detail { display: flex; gap: 10px; align-items: center; margin-top: 10px; background: #141A3C; border: 2px solid #0A0E24; border-radius: 10px; padding: 8px 10px; min-height: 60px; }
  .rg-detail.hint { display: block; color: #AEB7E0; font-size: 13px; line-height: 1.5; }
  /* v68 팔기 · 쓰레기통 */
  .rg-price { color: #FFD23F; }
  /* v72 가방 늘리기 · 강화 경고 */
  .rg-bagup { display: flex; align-items: center; gap: 10px; background: linear-gradient(180deg, #2A4A9A, #1D2A6A); border: 2px solid #FFD23F; border-radius: 10px; padding: 8px 10px; margin-bottom: 8px; }
  .rg-bagup .ic { font-size: 26px; } .rg-bagup .grow { display: grid; } .rg-bagup small { color: #BDE8FF; }
  .rg-anvil .danger { display: block; margin-top: 6px; background: #FF3A3A; color: #FFFFFF; border-radius: 8px; padding: 6px 8px; font-weight: 700; animation: rgBlink 1s steps(2) infinite; }
  @keyframes rgBlink { 50% { background: #B8102A; } }
  .rg-res.down b { color: #FFB86B; }
  .rg-anvil .ladder span.risk { box-shadow: inset 0 -4px 0 #FF3A3A; }
  /* v209 강화 +20 · 목표 단계 · 한 번에 강화 연출 */
  .rg-anvil .ladder button { font: inherit; text-align: center; font-size: 11px; border-radius: 5px; padding: 2px 0; background: #141A3C; border: 1px solid #2A3266; color: #C9D0F0; cursor: pointer; line-height: 1.25; }
  .rg-anvil .ladder button:hover { border-color: #FFD23F; }
  .rg-anvil .ladder .risk { box-shadow: inset 0 -4px 0 #FF3A3A; }
  .rg-anvil .ladder > * { white-space: nowrap; letter-spacing: -0.4px; }   /* v310 "100%" 가 줄바뀜 안 되게 */
  .rg-anvil .ladder .next { background: #FF8A3D; color: #1D2340; border-color: #0A0E24; }
  .rg-anvil .ladder .path { background: #4A2C10; color: #FFE6A8; border-color: #FFB347; }
  .rg-anvil .ladder .next.path { background: #FF8A3D; color: #1D2340; }
  .rg-anvil .ladder .tgt { background: #FFD23F !important; color: #1D2340 !important; border: 2px solid #0A0E24 !important; transform: scale(1.12); font-weight: 800; box-shadow: 0 0 10px #FFD23F; }
  .rg-fgplan { margin-top: 6px; font-size: 13px; color: #E8ECFF; background: rgba(10,14,36,.55); border: 1px solid #2A3266; border-radius: 8px; padding: 6px 8px; line-height: 1.5; }
  .rg-fgplan .danger2 { color: #FF8A8E; font-weight: 700; }
  .rg-enhrun { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 10px; text-align: center; background: radial-gradient(circle at 50% 40%, rgba(60,30,10,.96), rgba(10,12,30,.98) 72%); animation: rgPop .35s cubic-bezier(.2,1.6,.4,1); }
  .rg-enhrun img { width: min(230px, 62%, 36vh); aspect-ratio: 1; object-fit: cover; border-radius: 14px; border: 3px solid #0A0E24; box-shadow: 0 0 0 2px #FFB347, 0 0 24px rgba(255,179,71,.55); }
  .rg-enhrun > b { font: 22px var(--f-display); color: #FFE45C; text-shadow: 0 2px 0 #0A0E24; }
  .rg-fgsafe b, .rg-fgsum b { color: #FFE45C; }
  .rg-enhrun small { color: #E8ECFF; font-size: 13px; }
  .rg-enhrun small.next { color: #FFB86B; font-weight: 700; }
  .rg-enhrun.try .pic { animation: rgEnhShake .18s linear infinite, rgEnhGlow .9s ease-in-out infinite alternate; border-radius: 14px; }
  .rg-enhrun.try > b { color: #FFFFFF; animation: rgEnhBlink .7s ease-in-out infinite alternate; }
  @keyframes rgEnhBlink { from { opacity: 1; } to { opacity: .45; } }
  @media (max-width: 720px), (max-height: 560px) { .rg-enhrun { justify-content: flex-start; padding-top: 18px; } }
  .rg-q { display: inline-block; margin-left: 5px; padding: 0 6px; border-radius: 7px; font: 700 11px/17px var(--f-body, sans-serif); vertical-align: middle; color: #FFFFFF; }
  .rg-q.up { background: #1E8A45; } .rg-q.dn { background: #C2581C; }
  .rg-forge.running { position: relative; min-height: 460px; } .rg-forge.running .rg-anvil { position: static; }
  .rg-enhrun .bar { width: min(260px, 70%); height: 10px; border-radius: 99px; background: #141A3C; border: 2px solid #0A0E24; overflow: hidden; }
  .rg-enhrun .bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #FF6A3D, #FFD23F, #FFFFFF); animation: rgEnhBar 2.3s cubic-bezier(.3,.1,.6,1) forwards; }
  .rg-enhrun.ok img { box-shadow: 0 0 0 2px #FFD23F, 0 0 34px rgba(255,228,92,.8); animation: rgFloat 1.6s ease-in-out infinite; }
  .rg-enhrun.bad { background: radial-gradient(circle at 50% 40%, rgba(80,10,20,.96), rgba(10,12,30,.98) 72%); }
  .rg-enhrun.bad img { box-shadow: 0 0 0 2px #FF5A5F, 0 0 30px rgba(255,90,95,.7); filter: saturate(1.2); animation: rgEnhShake .12s linear 6; }
  .rg-enhrun.bad > b, .rg-enhrun > b.bad { color: #FF8A8E; }
  .rg-fgsafe { font-size: 13px; color: #FFE6A8; background: rgba(10,14,36,.6); border-radius: 8px; padding: 4px 8px; }
  .rg-fgsum { font-size: 13px; color: #E8ECFF; margin: 2px 0 4px; }
  @keyframes rgEnhShake { 0% { transform: translate(0,0) rotate(0); } 25% { transform: translate(-2px,1px) rotate(-.6deg); } 50% { transform: translate(2px,-1px) rotate(.6deg); } 75% { transform: translate(-1px,-2px) rotate(-.3deg); } 100% { transform: translate(0,0) rotate(0); } }
  @keyframes rgEnhGlow { from { filter: brightness(.9) drop-shadow(0 0 4px #FF8A3D); } to { filter: brightness(1.25) drop-shadow(0 0 18px #FFD23F); } }
  @keyframes rgEnhBar { 0% { width: 0; } 70% { width: 82%; } 85% { width: 74%; } 100% { width: 100%; } }
  @media (prefers-reduced-motion: reduce) { .rg-enhrun.try .pic, .rg-enhrun.bad img, .rg-enhrun.ok img { animation: none; } }
  /* v69 저승문 */
  .rg-story p { margin: 0 0 8px; line-height: 1.6; background: #1A1438; border-left: 4px solid #B8A8FF; padding: 8px 10px; border-radius: 6px; }
  .rg-gate { background: linear-gradient(180deg, #3A1220, #1A0A18); border: 2px solid #FF5A5F; border-radius: 10px; padding: 8px 10px; margin-bottom: 8px; }
  .rg-gate .gt { font-size: 16px; color: #FFD23F; } .rg-el { display: inline-block; margin-left: 6px; background: #FFD23F; color: #1D2340; border-radius: 999px; padding: 1px 8px; font-size: 12px; } .rg-gate .gt small { color: #FFB0B8; font-size: 12px; margin-left: 6px; }
  .rg-stages { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .rg-stage { display: grid; gap: 1px; text-align: center; background: #FFD23F; color: #1D2340; border: 2px solid #0A0E24; border-radius: 8px; padding: 6px 4px; cursor: pointer; font-family: inherit; }
  .rg-stage b { font-size: 16px; } .rg-stage span { font-size: 11px; } .rg-stage small { font-size: 10px; } .rg-stage i { font-style: normal; font-size: 11px; font-weight: 700; }
  .rg-stage.done { background: #3DDC84; } .rg-stage[disabled] { background: #2A325E; color: #9AA8E8; cursor: default; border-style: dashed; }
  @media (max-width: 700px) { .rg-stages { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  .rg-mini.warn { background: #FF5A5F; color: #FFFFFF; }
  .rg-row.ask { border-color: #FF5A5F; background: linear-gradient(180deg, #4A1E3A, #2A1430); }
  .rg-sellall { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; background: #1E3A6E; border: 2px solid #4C7DFF; border-radius: 10px; padding: 6px 10px; margin: 0 0 8px; font-size: 13px; }
  .rg-sellall > span, .rg-sellall > b { flex: 1; min-width: 160px; }
  .rg-tabs .rg-trash { margin-left: auto; background: #3A2A10; color: #FFD23F; border-color: #FFB020; }
  .rg-tabs .rg-trash.on { background: #FF5A5F; color: #FFFFFF; border-color: #0A0E24; }
  .rg-trashtip { margin: -4px 0 8px; padding: 5px 9px; background: #FFD23F; color: #1D2340; border-radius: 8px; font-size: 13px; font-weight: 700; }
  .rg-grid.trashing .rg-cell:not(.empty) { cursor: pointer; outline: 2px dashed #FF5A5F; outline-offset: -3px; }
  .rg-grid.trashing .rg-cell.tsel { outline: 3px solid #FF5A5F; outline-offset: 0; background: radial-gradient(circle at 35% 30%, #6A2A40, #3A1020 75%); }
  .rg-cell .tck { position: absolute; left: 2px; top: 1px; font-size: 13px; color: #FFFFFF; background: #FF5A5F; border-radius: 4px; padding: 0 3px; line-height: 1.3; border: 1px solid #0A0E24; }
  .rg-trashbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 6px; } .rg-trashbar span { margin-right: auto; }
  .rg-tslist { display: flex; flex-wrap: wrap; gap: 6px; max-height: 190px; overflow-y: auto; margin: 6px 0; justify-content: center; }
  .rg-tslist .it { display: grid; justify-items: center; width: 74px; font-size: 11px; line-height: 1.2; text-align: center; } .rg-tslist .it em { font-style: normal; }
  .rg-tslist .it.hi { outline: 2px solid #FFD23F; border-radius: 6px; background: rgba(255,210,63,.14); }
  .rg-warn p.hi { color: #FFD23F; font-weight: 700; }
  .rg-warnbg { position: absolute; inset: 0; background: rgba(6, 8, 24, .72); display: grid; place-items: center; z-index: 5; padding: 12px; }
  .rg-warn { width: min(360px, 100%); background: linear-gradient(180deg, #3A1630, #1A1030); border: 3px solid #FF5A5F; border-radius: 12px; padding: 14px; text-align: center; box-shadow: 0 6px 0 rgba(0,0,0,.4); }
  .rg-warn .t { display: block; font-family: var(--f-display); font-size: 22px; color: #FFD23F; margin-bottom: 6px; }
  .rg-warn img { width: 48px; height: 48px; image-rendering: pixelated; }
  .rg-warn .nm { font-weight: 700; margin: 4px 0; }
  .rg-warn p { margin: 4px 0; font-size: 13px; line-height: 1.5; }
  .rg-warn .btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 10px; }
  .rg-warn .btns .rg-mini { font-size: 15px; padding: 7px 14px; }
  .rg-detail .grow { flex: 1; min-width: 0; }
  .rg-detail .nm { display: block; font-size: 15px; } .rg-detail .nm.rare { color: #E0C8FF; } .rg-detail .nm small { color: #9AF0B0; font-size: 11px; }
  .rg-detail .ds { display: block; color: #AEB7E0; font-size: 12px; }
  .rg-detail .rg-itdesc { display: block; margin: 4px 0 2px; color: #FFE48A; font-size: 12.5px; line-height: 1.45; }   /* v162 장비 간단 설명 (옵션 위) */
  .rg-detail .cmp { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 12px; margin-top: 3px; }
  .rg-detail em { font-style: normal; } .rg-detail em.up { color: #3DDC84; } .rg-detail em.dn { color: #FF8A8E; }
  .rg-side .panel { margin: 0; }
  /* v60 장비 옵션 · 강화 */
  .rg-icw { position: relative; display: inline-flex; flex: none; }
  .rg-en { position: absolute; right: -4px; top: -6px; background: #FFD23F; color: #1D2340; border: 2px solid #0A0E24; border-radius: 8px; font: 11px/1.2 var(--f-display); padding: 0 4px; }
  .rg-cell .en { position: absolute; left: 2px; top: 0; font-size: 11px; font-family: var(--f-display); color: #FFE45C; text-shadow: 0 0 2px #0A0E24, 0 0 3px #0A0E24; }
  .rg-cell .tb { position: absolute; left: 2px; top: 2px; min-width: 15px; height: 15px; font-size: 11px; line-height: 15px; font-family: var(--f-display); color: #FFD23F; background: #0A0E24; border: 1px solid #FF8AD8; border-radius: 4px; }   /* v241 B 칸 표시 */
  .rg-cell .gd { position: absolute; right: 3px; top: 3px; width: 7px; height: 7px; border-radius: 50%; background: var(--gd); box-shadow: 0 0 0 1px #0A0E24; }
  .rg-opts { display: flex; flex-wrap: wrap; gap: 3px 6px; margin-top: 4px; padding: 0; list-style: none; }
  .rg-opts li { font-size: 12px; background: rgba(255,255,255,.06); border: 1px solid #2A3266; border-radius: 6px; padding: 1px 6px; }
  .rg-opts li.pos { color: #9AF0B0; } .rg-opts li.neg { color: #FF8A8E; }
  .rg-xchg { margin-top: 8px; padding: 12px; border: 2px solid #FFD23F; border-radius: 12px; background: #1D2340; }
  .rg-xchg .t { display: block; color: #FFD23F; font-size: 16px; margin-bottom: 10px; text-align: center; }
  .rg-xgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (max-width: 560px) { .rg-xgrid { gap: 6px; } .rg-xc { padding: 8px 6px; } .rg-xc .h { font-size: 14px; } .rg-xc input { width: 64px; font-size: 15px; } .rg-xc .go { font-size: 13px; padding: 7px 8px; } .rg-xc .qk .rg-mini { padding: 4px 7px; } }
  .rg-xc { border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; align-items: center; text-align: center; }
  .rg-xc.g2p { background: #3A2E0A; border: 2px solid #FFD23F; }
  .rg-xc.p2g { background: #0E2E3E; border: 2px solid #5AD8F5; }
  .rg-xc .h { font-size: 17px; color: #FFFFFF; }
  .rg-xc .h .ar { color: #9AF0B0; }
  .rg-xc .have { margin: 0; color: #9AE6FF; font-size: 13px; }
  .rg-xc .have b { color: #FFFFFF; }
  .rg-xc .num { color: #FFFFFF; font-size: 14px; }
  .rg-xc input { width: 90px; padding: 6px 8px; border-radius: 8px; border: 2px solid #FFD23F; background: #FFF6C2; color: #1D2340; font: inherit; font-size: 17px; text-align: center; }
  .rg-xc .qk { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; }
  .rg-xc .calc { margin: 2px 0; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: center; font-size: 13px; color: #FFE9A8; }
  .rg-xc .calc .out b { color: #FF9AA0; font-size: 15px; } .rg-xc .calc .in b { color: #9AF0B0; font-size: 15px; } .rg-xc .calc .ar { color: #FFFFFF; font-size: 16px; }
  .rg-xc .go { font-size: 15px; padding: 8px 16px; }
  .rg-xc.g2p .go { background: #FFD23F; color: #1D2340; } .rg-xc.p2g .go { background: #5AD8F5; color: #1D2340; }
  .rg-xc .lim { margin: 0; color: #9AF0B0; font-size: 12px; }
  .rg-xchg .ok { color: #9AF0B0; margin: 8px 0 0; text-align: center; }
  .rg-xchg .err { color: #FF9AA0; margin: 8px 0 0; text-align: center; }
  .rg-xchg .note { color: #9AE6FF; font-size: 12px; margin: 8px 0 0; text-align: center; }
  .rg-vanish { margin-top: 12px; padding: 10px 12px; border: 2px solid #FF5A5F; border-radius: 12px; background: #2A1430; text-align: left; }
  .rg-vanish .t { display: block; color: #FF9AA0; font-size: 15px; margin-bottom: 6px; }
  .rg-vanish .ok { color: #9AF0B0; margin: 0; }
  .rg-vanish .rg-list { max-height: 210px; overflow: auto; margin: 0; }
  .rg-vanish .wh { margin-left: 6px; color: #FFD23F; font-size: 12px; }
  .rg-vanish .sub2 { color: #9AE6FF; font-size: 12px; margin: 8px 0 0; }
  .rg-vanish-note { margin-top: 10px; color: #9AF0B0; font-size: 13px; }
  .rg-grade { font-size: 11px; border: 1px solid currentColor; border-radius: 6px; padding: 0 5px; margin-left: 4px; vertical-align: 2px; }
  .rg-forge { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 10px; }
  .rg-forge .rg-list { max-height: 330px; overflow-y: auto; }
  .rg-forge .rg-row.sel { outline: 3px solid #FFD23F; outline-offset: -1px; }
  .rg-anvil { min-height: 300px; background: radial-gradient(circle at 50% 20%, rgba(255,138,61,.22), rgba(20,26,60,.95) 60%); border: 2px solid #0A0E24; border-radius: 12px; padding: 10px 12px; position: relative; overflow: hidden; }
  .rg-anvil .big { display: flex; gap: 10px; align-items: center; }
  .rg-anvil .big .rg-ic { width: 64px; height: 64px; }
  .rg-anvil .ladder { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; margin: 10px 0 6px; }
  .rg-anvil .ladder span { text-align: center; font-size: 11px; border-radius: 5px; padding: 2px 0; background: #141A3C; border: 1px solid #2A3266; color: #C9D0F0; }
  .rg-anvil .ladder span.done { background: #FFD23F; color: #1D2340; border-color: #0A0E24; }
  .rg-anvil .ladder span.next { background: #FF8A3D; color: #1D2340; border-color: #0A0E24; animation: rgShine 1.2s ease-in-out infinite; --g: #FF8A3D; }
  .rg-anvil .go { display: block; width: 100%; margin-top: 8px; font: 18px var(--f-display); padding: 10px; border-radius: 10px; border: 3px solid #0A0E24; background: linear-gradient(180deg, #FFB86B, #FF6A3D); color: #1D2340; cursor: pointer; box-shadow: 0 4px 0 #0A0E24; }
  .rg-anvil .go:disabled { background: #2A325E; color: #AEB7E0; cursor: default; box-shadow: none; }
  .rg-anvil .go.warn { background: linear-gradient(180deg, #FF8A8E, #D2343A); color: #FFFFFF; }
  .rg-anvil .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .rg-anvil .warnbox { margin-top: 8px; background: rgba(210,52,58,.2); border: 2px solid #D2343A; border-radius: 8px; padding: 6px 8px; font-size: 13px; color: #FFD0D2; }
  .rg-res { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; z-index: 2; animation: rgPop .45s cubic-bezier(.2,1.6,.4,1); }
  .rg-res.ok { background: radial-gradient(circle, #6A5A20, #141A3C 70%); }
  .rg-res.bad { background: radial-gradient(circle, #6A2028, #141A3C 70%); }
  .rg-res img { width: 150px; height: 150px; object-fit: contain; animation: rgFloat 1.6s ease-in-out infinite; }
  .rg-res.ok img { filter: drop-shadow(0 0 10px #FFE45C) drop-shadow(0 0 22px #FFB86B); }
  .rg-res.bad img { filter: drop-shadow(0 0 10px #FF5A5F); }
  @keyframes rgFloat { 50% { transform: translateY(-6px); } }
  .rg-res b { display: block; font: 26px var(--f-display); } .rg-res.ok b { color: #FFE45C; } .rg-res.bad b { color: #FF8A8E; }
  .rg-res small { display: block; color: #EEF1FF; font-size: 14px; margin-top: 2px; }
  .rg-res .x2 { margin-top: 8px; }
  .rg-res .ham { font: 64px var(--f-display); line-height: 1; }
  @keyframes rgPop { 0% { transform: scale(.85); } 100% { transform: scale(1); } }
  .rg-defgrid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin-top: 8px; }
  .rg-defgrid div { background: #141A3C; border: 2px solid #0A0E24; border-radius: 8px; padding: 3px 4px; text-align: center; font-size: 11px; }
  .rg-defgrid b { display: block; font: 14px var(--f-display); color: #FFFFFF; }
  /* v146 금테 꾸미기 — 스탯 창·가방 창과 같은 느낌을 다른 창(마법·대장간·약방·서원·이장 댁·역참·저승문·거래·채널 등)에도 (선생님 11/14) */
  .rg-panel.rg-deco { --gold: #C9A24A; --gold2: #F3D27A; --steel: #8FA6C8; border: 3px solid var(--gold); box-shadow: 0 0 0 3px #0A0E24, inset 0 0 0 2px #0A0E24, inset 0 0 0 4px rgba(243,210,122,.22), 0 8px 0 rgba(0,0,0,.35);
    background: radial-gradient(circle at 10px 10px, var(--gold2) 3px, transparent 4px), radial-gradient(circle at calc(100% - 10px) 10px, var(--gold2) 3px, transparent 4px), radial-gradient(circle at 10px calc(100% - 10px), var(--gold2) 3px, transparent 4px), radial-gradient(circle at calc(100% - 10px) calc(100% - 10px), var(--gold2) 3px, transparent 4px),
      radial-gradient(ellipse at 50% 0%, rgba(120,210,230,.16), transparent 55%), linear-gradient(180deg, rgba(23,36,70,.98), rgba(10,16,36,.98)); padding: 14px 18px; }
  .rg-deco h3 { color: var(--gold2); font-size: 24px; text-shadow: 0 2px 0 #0A0E24, 0 0 8px rgba(243,210,122,.35); padding-bottom: 8px; margin-bottom: 8px; position: relative; }
  .rg-deco h3::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 2px; background: linear-gradient(90deg, transparent, #9A6E22 6%, var(--gold2) 50%, #9A6E22 94%, transparent); }
  .rg-deco h3 .x { background: linear-gradient(180deg, #2C3A66, #1A2446); border: 2px solid var(--steel); box-shadow: 0 0 0 1px #0A0E24; font-family: inherit; }
  .rg-deco .sub { color: #C9D0F0; }
  .rg-deco .rg-tabs button { background: linear-gradient(180deg, #2C3A66, #1A2446); color: #FFFFFF; border: 2px solid var(--steel); box-shadow: 0 0 0 1px #0A0E24, inset 0 1px 0 rgba(255,255,255,.2); padding: 6px 14px; font-size: 14px; }
  .rg-deco .rg-tabs button[aria-pressed="true"] { background: linear-gradient(180deg, var(--gold2), #C8922E); color: #1D2340; border-color: #6B4A12; box-shadow: 0 0 0 1px #0A0E24, inset 0 2px 0 rgba(255,255,255,.4), 0 0 8px rgba(243,210,122,.4); font-weight: 700; }
  .rg-deco .rg-tabs .rg-mini:not(.ghost):not(.on) { background: linear-gradient(180deg, var(--gold2), #C8922E); color: #1D2340; border-color: #6B4A12; font-weight: 700; }
  .rg-deco .rg-row { position: relative; --c: var(--gold); background: linear-gradient(90deg, color-mix(in srgb, var(--c) 16%, #141F3C), #0E1530 55%); border: 2px solid var(--c); border-radius: 6px; padding: 8px 12px 8px 14px; box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 1px rgba(0,0,0,.4); }
  .rg-deco .rg-row::before { content: ''; position: absolute; left: -2px; top: 6px; bottom: 6px; width: 4px; border-radius: 2px; background: var(--c); box-shadow: 0 0 8px var(--c); }
  .rg-deco .rg-list > .rg-row:nth-child(even):not([style*="--c"]) { --c: var(--steel); }
  .rg-deco .rg-row:hover { border-color: var(--gold2); }
  .rg-deco .rg-row .nm { font-size: 15px; } .rg-deco .rg-row .ds { color: #DDE2F5; }
  .rg-deco .rg-row.sel { outline: none; border-color: var(--gold2); box-shadow: 0 0 0 2px #0A0E24, 0 0 0 4px rgba(243,210,122,.55), 0 0 14px rgba(243,210,122,.45); }
  .rg-deco .rg-row.ask { --c: #FF5A5F; }
  .rg-deco .rg-row.off { opacity: .6; }
  .rg-deco .rg-mini { border: 2px solid #6B4A12; box-shadow: 0 0 0 1px #0A0E24, inset 0 2px 0 rgba(255,255,255,.4); background: linear-gradient(180deg, var(--gold2), #C8922E); color: #1D2340; font-weight: 700; padding: 6px 12px; }
  .rg-deco .rg-mini.ghost { background: linear-gradient(180deg, #2C3A66, #1A2446); color: #FFFFFF; border-color: var(--steel); box-shadow: 0 0 0 1px #0A0E24, inset 0 1px 0 rgba(255,255,255,.2); font-weight: 400; }
  .rg-deco .rg-mini[disabled] { background: linear-gradient(180deg, #2C3A66, #1A2446); color: #9AE6FF; border-color: #4A5A8A; opacity: 1; box-shadow: 0 0 0 1px #0A0E24; }
  .rg-deco .rg-mini.on { background: linear-gradient(180deg, #8AF5B5, #2FB868); border-color: #135A32; color: #0A2A18; }
  .rg-deco .rg-mini.warn, .rg-deco .rg-mini.duel { background: linear-gradient(180deg, #FF9A9E, #D2343A); border-color: #5A1018; color: #FFFFFF; }
  .rg-deco .rg-sk, .rg-deco .rg-row .rg-ic { border: 2px solid var(--gold); box-shadow: 0 0 0 2px #0A0E24, 0 0 6px rgba(243,210,122,.3); border-radius: 6px; }
  .rg-deco .rg-npc { border: 2px solid var(--gold); border-radius: 6px; background: linear-gradient(90deg, rgba(243,210,122,.14), rgba(14,26,48,.6)); box-shadow: 0 0 0 2px #0A0E24; }
  .rg-deco .rg-npc img { border: 2px solid var(--gold); box-shadow: 0 0 0 2px #0A0E24; background: radial-gradient(circle at 50% 50%, #24566A, #0E2434 78%); }
  .rg-deco .rg-bagup { border: 2px solid var(--gold2); border-radius: 6px; box-shadow: 0 0 0 2px #0A0E24, 0 0 12px rgba(243,210,122,.25); background: linear-gradient(90deg, #2A4A9A, #172A47); }
  .rg-deco .rg-fuse { border: 2px solid #B57BFF; border-radius: 6px; background: linear-gradient(180deg, #2A1F4E, #150F30); box-shadow: 0 0 0 2px #0A0E24; }
  /* 마법 창: 위 = 기본 1~4 · 융합 QWER 두 칸 판 */
  .rg-setbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 2px 0 8px; } .rg-setbar > span { font-weight: 700; color: #FFE27A; font-size: 18px; margin-right: 4px; }   /* v215 마법 세팅 1·2 */
  .rg-setbar button { font-family: inherit; font-size: 21px; font-weight: 700; padding: 10px 34px; min-width: 150px; border-radius: 999px; border: 2px solid #B79CFF; background: #241850; color: #FFFFFF; cursor: pointer; }
  .rg-setbar button[aria-pressed="true"] { background: #FFE27A; border-color: #FFE27A; color: #1D2340; font-weight: 700; } .rg-setbar small { flex-basis: 100%; color: #CFE3FF; font-size: 13px; } .rg-setbar button:hover { border-color: #FFE27A; }
  .rg-skset[data-skf] { cursor: pointer; transition: transform .1s, box-shadow .1s; } .rg-skset[data-skf]:hover { transform: translateY(-2px); }   /* v217 */
  .rg-skset h4 em { float: right; font-style: normal; font-size: 12px; font-family: inherit; color: #CFE3FF; margin-top: 4px; }
  .rg-skset.on { box-shadow: 0 0 0 2px #0A0E24, 0 0 0 5px #FFE27A, 0 0 16px #FFE27A; } .rg-skset.on h4 em { color: #FFE27A; font-weight: 700; }
  .rg-skfnote { margin: 0 0 8px; padding: 6px 12px; border-radius: 8px; background: #FFE27A; color: #1D2340; font-weight: 700; font-size: 14px; }
  .rg-skbar { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 4px 0 12px; }
  .rg-skset { position: relative; border: 2px solid var(--gold); border-radius: 6px; padding: 10px 12px 12px; box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 2px #0A0E24;
    background: radial-gradient(circle at 7px 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at 7px calc(100% - 7px), var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) calc(100% - 7px), var(--gold2) 2px, transparent 3px), linear-gradient(180deg, #172A47, #0E1A30); }
  .rg-skset.fu { --gold: #B57BFF; --gold2: #E7A6FF; background: radial-gradient(circle at 7px 7px, #E7A6FF 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) 7px, #E7A6FF 2px, transparent 3px), radial-gradient(circle at 7px calc(100% - 7px), #E7A6FF 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) calc(100% - 7px), #E7A6FF 2px, transparent 3px), linear-gradient(180deg, #24183F, #120C28); }
  .rg-skset h4 { margin: 0 0 8px; font: 17px var(--f-display); color: var(--gold2); text-shadow: 0 2px 0 #0A0E24; } .rg-skset h4 small { color: #C9D0F0; font-size: 12px; font-family: inherit; margin-left: 4px; }
  .rg-skset .rg-slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0; }
  .rg-deco .rg-slot { position: relative; display: grid; justify-items: center; align-content: start; gap: 4px; padding: 14px 4px 6px; min-height: 92px; text-align: center; font-size: 12px; line-height: 1.2; border: 2px solid var(--gold); border-radius: 6px; background: radial-gradient(circle at 50% 38%, rgba(120,210,230,.25), transparent 60%), #0E1A30; box-shadow: 0 0 0 2px #0A0E24; }
  .rg-deco .rg-slot b { position: absolute; left: 50%; top: -9px; transform: translateX(-50%); min-width: 22px; padding: 1px 6px; border: 2px solid #6B4A12; border-radius: 4px; background: linear-gradient(180deg, var(--gold2), #C8922E); color: #1D2340; font: 13px var(--f-display); box-shadow: 0 0 0 1px #0A0E24; }
  .rg-deco .rg-slot .rg-sk { width: 46px; height: 46px; }
  .rg-deco .rg-slot i { color: #9AE6FF; padding: 14px 0 0; font-size: 12px; }
  .rg-deco .rg-slot i::before { content: '＋'; display: block; font-size: 22px; color: var(--gold2); opacity: .7; }
  .rg-deco .rg-row .keys { display: flex; gap: 6px; } .rg-deco .rg-row .keys .rg-mini { min-width: 38px; height: 36px; padding: 0 8px; font: 15px var(--f-display); }
  /* 대장간 */
  .rg-deco .rg-forge { gap: 14px; }
  .rg-deco .rg-forge > .rg-list { border: 2px solid var(--steel); border-radius: 6px; padding: 10px; background: linear-gradient(180deg, #172A47, #0E1A30); box-shadow: 0 0 0 2px #0A0E24; max-height: 360px; align-content: start; }
  .rg-deco .rg-anvil { border: 2px solid var(--gold); border-radius: 6px; box-shadow: 0 0 0 2px #0A0E24, inset 0 0 0 2px #0A0E24; padding: 12px 14px;
    background: radial-gradient(circle at 7px 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) 7px, var(--gold2) 2px, transparent 3px), radial-gradient(circle at 7px calc(100% - 7px), var(--gold2) 2px, transparent 3px), radial-gradient(circle at calc(100% - 7px) calc(100% - 7px), var(--gold2) 2px, transparent 3px), radial-gradient(circle at 50% 18%, rgba(255,138,61,.3), transparent 60%), linear-gradient(180deg, #2A1E30, #120E22); }
  .rg-deco .rg-forgeh { margin: 0 0 8px; font: 16px var(--f-display); color: var(--gold2); text-shadow: 0 2px 0 #0A0E24; }
  .rg-deco .rg-anvil .big { padding: 10px; border: 2px solid var(--gold); border-radius: 6px; background: rgba(10,14,36,.55); box-shadow: 0 0 0 2px #0A0E24; }
  .rg-deco .rg-anvil .big .rg-ic { width: 72px; height: 72px; }
  .rg-deco .rg-anvil .ladder { gap: 4px; margin: 12px 0 8px; }
  .rg-deco .rg-anvil .ladder span { font-size: 12px; padding: 4px 0; border-radius: 4px; border: 2px solid #2A3A66; background: linear-gradient(180deg, #1C2850, #10183A); box-shadow: 0 0 0 1px #0A0E24; color: #DDE2F5; }
  .rg-deco .rg-anvil .ladder span.done { background: linear-gradient(180deg, var(--gold2), #C8922E); border-color: #6B4A12; color: #1D2340; }
  .rg-deco .rg-anvil .ladder span.next { background: linear-gradient(180deg, #FFB86B, #FF6A3D); border-color: #FFE7A0; color: #1D2340; font-weight: 700; }
  .rg-deco .rg-anvil .ladder span.risk { box-shadow: 0 0 0 1px #0A0E24, inset 0 -4px 0 #FF3A3A; }
  .rg-deco .rg-anvil .go { border: 2px solid #6B4A12; border-radius: 6px; box-shadow: 0 0 0 2px #0A0E24, inset 0 2px 0 rgba(255,255,255,.4), 0 4px 0 #0A0E24; }
  /* 이장 댁 지역 묶음 */
  .rg-deco .rg-region { border: 2px solid var(--steel); border-radius: 6px; padding: 8px 10px 4px; margin-top: 10px; background: linear-gradient(180deg, #172A47, #0E1A30); box-shadow: 0 0 0 2px #0A0E24; }
  .rg-deco .rg-region > b { display: block; font: 16px var(--f-display); color: var(--gold2); margin-bottom: 4px; text-shadow: 0 2px 0 #0A0E24; }
  @media (max-width: 760px) { .rg-setbar button { font-size: 17px; padding: 8px 18px; min-width: 0; flex: 1; } .rg-setbar > span { flex-basis: 100%; } .rg-skset h4 em { float: none; display: block; margin: 2px 0 0; }   /* v217 */
    .rg-skbar { grid-template-columns: 1fr; } .rg-deco .rg-slot { min-height: 80px; } }
  @media (max-width: 640px) { .rg-forge { grid-template-columns: 1fr; } .rg-defgrid { grid-template-columns: repeat(3, 1fr); } }
  @media (max-height: 520px) {   /* 휴대폰 가로: 게임판을 화면 높이에 꽉 차게 */
    .rg-page .cabinet { max-width: min(100%, calc((100svh - 14px) * 1.7778 + 8px)); padding: 3px; border-radius: 8px; border-width: 2px; }
    .rg-page .screen { border-width: 1px; }
    .rg-detailgrid { grid-template-columns: repeat(4, 1fr); }
    .rg-panel { position: fixed; inset: 6px 8% 6px 8%; max-height: none; z-index: 60; }
    .rg-statui .rg-statwin { grid-template-columns: 180px 1fr; } .rg-statui .rg-rkcard { grid-column: 1 / -1; } .rg-statui .rg-rkcard img { width: 64px; height: 64px; } .rg-statui .rg-rkcard .rg-rkbar { width: min(320px, 90%); }   /* v245 휴대폰 가로: 계급 칸은 아래로 */
  }
  @media (max-width: 760px) {
    .rg-inv { grid-template-columns: 1fr; } .rg-grid { grid-template-columns: repeat(6, 1fr); } .rg-srvs { grid-template-columns: repeat(2, 1fr); }
    .rg-statwin { grid-template-columns: 1fr; } .rg-detailgrid { grid-template-columns: repeat(2, 1fr); } .rg-trade { grid-template-columns: 1fr; }
    .rg-statui .rg-statwin { grid-template-columns: 1fr; } .rg-rkcard { grid-template-columns: 76px 1fr; text-align: left; justify-items: start; } .rg-rkcard img { grid-row: span 3; width: 70px; height: 70px; } .rg-statui .rg-detailgrid { grid-template-columns: repeat(2, 1fr); } .rg-statui .rg-defgrid { grid-template-columns: repeat(4, 1fr); } .rg-statui .rg-st .btns .rg-mini { min-width: 42px; height: 38px; }
    .rg-panel { position: fixed; inset: auto 0 0 0; max-height: 72svh; border-radius: 14px 14px 0 0; z-index: 60; }
    .rg-msg { font-size: 12px; }
  }
  /* v149 펫 (이장 댁 뽑기 · 펫 창) — 회색 안 씀 */
  .rg-petshop { display: grid; gap: 10px; }
  .rg-pethead { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; background: linear-gradient(90deg, #3A2A6A, #1A2048); border: 2px solid #FFD23F; border-radius: 10px; padding: 8px 12px; }
  .rg-pethead b { color: #FFD23F; font-size: 17px; }
  .rg-petrates { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .rg-petrates div { display: grid; gap: 2px; text-align: center; padding: 6px 4px; border-radius: 8px; background: #141A3C; border: 2px solid var(--c); }
  .rg-petrates div b { color: var(--c); } .rg-petrates div span { color: #FFFFFF; font-size: 16px; font-weight: 700; } .rg-petrates div small { color: #C9D0F0; font-size: 11px; }
  .rg-petrates div.lock { background: #0E1230; border-style: dashed; } .rg-petrates div em { font-style: normal; font-size: 10px; color: #9AE6FF; }
  .rg-pcard { position: relative; display: grid; justify-items: center; gap: 2px; padding: 8px 6px; border-radius: 10px; background: radial-gradient(circle at 50% 35%, #2A3266, #12183A 75%); border: 2px solid var(--c); text-align: center; min-width: 0; }
  .rg-pcard img { height: 56px; max-width: 100%; object-fit: contain; image-rendering: auto; filter: drop-shadow(0 2px 0 #0A0E24); }
  .rg-pcard b { color: #FFFFFF; font-size: 13px; } .rg-pcard small { font-size: 11px; font-weight: 700; } .rg-pcard em { font-style: normal; font-size: 11px; color: #FFE48A; }
  .rg-pcard .btns { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; margin-top: 2px; }
  .rg-pcard.on { box-shadow: 0 0 0 2px #3DDC84, 0 0 14px #3DDC8488; }
  .rg-pcard.none img { filter: brightness(0) drop-shadow(0 0 1px #5A64A0); opacity: .55; }
  .rg-pcard .q { font-size: 34px; color: #5A64A0; }
  .rg-pgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; margin-top: 8px; }
  .rg-petres { display: grid; justify-items: center; padding: 6px; }
  .rg-petres .rg-pcard { width: 220px; padding: 10px; } .rg-petres .rg-pcard img { height: 70px; } .rg-petres .rg-pcard b { font-size: 18px; } .rg-petres .rg-pcard small { font-size: 14px; }
  .rg-pcard.flip { animation: rgPetFlip .9s cubic-bezier(.2,1.4,.4,1) both; box-shadow: 0 0 22px var(--c); }
  .rg-petres.g3 .rg-pcard, .rg-petres.g4 .rg-pcard { animation: rgPetFlip .9s cubic-bezier(.2,1.4,.4,1) both, rgPetGlow 1.2s ease-in-out .9s infinite; }
  @keyframes rgPetFlip { 0% { transform: perspective(600px) rotateY(180deg) scale(.6); filter: brightness(3); } 60% { transform: perspective(600px) rotateY(-12deg) scale(1.08); } 100% { transform: none; filter: none; } }
  @keyframes rgPetGlow { 50% { box-shadow: 0 0 34px var(--c), 0 0 60px var(--c); } }
  .rg-petgo, .rg-petenh .go { min-width: 240px; font-size: 16px; font-weight: 700; padding: 10px 18px; border-radius: 10px; border: 2px solid #0A0E24; background: linear-gradient(180deg, #FFE48A, #FFB02A); color: #1D2340; cursor: pointer; box-shadow: 0 3px 0 #0A0E24; }
  .rg-petgo:disabled, .rg-petenh .go:disabled { background: #2A325E; color: #9AE6FF; cursor: default; }
  .rg-petenh { position: relative; } .rg-petenh .big { display: flex; gap: 12px; align-items: center; } .rg-petenh .big .rg-pcard { width: 150px; } .rg-petenh .grow { display: grid; gap: 4px; } .rg-petenh .grow b { color: #FFFFFF; } .rg-petenh .grow small { color: #FFE48A; }
  .rg-petenh .up { color: #3DDC84; }
  .rg-soulgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }   /* v312 펫 영혼석 */
  .rg-soul { display: grid; gap: 5px; padding: 9px 10px; border-radius: 10px; background: #1D2340; border: 2px solid var(--c); text-align: center; }
  .rg-soul .bar { height: 10px; border-radius: 5px; background: #0A0E24; overflow: hidden; } .rg-soul .bar i { display: block; height: 100%; background: var(--c); }
  .rg-soul span { color: #FFFFFF; font-weight: 700; }
  @media (max-width: 640px) { .rg-petrates { grid-template-columns: repeat(3, 1fr); } }
  /* v286 휴대폰 가로(낮은 화면): 창 안 여백·제목을 줄이고 '아래로 더 있어요' 띠를 얇게 (마법 칸·가방 칸을 가리지 않게) */
  @media (max-height: 520px) {
    .rg-panel { inset: 4px 4% 4px 4%; padding: 8px 10px; font-size: 13px; }
    .rg-panel h3 { font-size: 18px; margin-bottom: 2px; }
    .rg-panel.rg-more::after { height: 24px; margin: -24px -10px -8px; padding-top: 7px; font-size: 11px; background: linear-gradient(180deg, rgba(12,16,40,0), rgba(12,16,40,.92) 55%); }
  }
  /* v331 선생님 12/14 UI 점검 (추천대로) */
  .rg-eqs small { font-size: 12px; color: #DCE3FF; }   /* 10 장비 칸 이름 크게 */
  .rg-rotate { display: none; }
  @media (pointer: coarse) {
    .rg-panel h3 .x { min-height: 36px; padding: 4px 14px; font-size: 15px; }   /* 6 닫기 버튼 누르기 쉽게 */
  }
  @media (pointer: coarse) and (max-height: 520px) {
    .rg-panel { inset: 4px 2% 4px 2%; }   /* 6 휴대폰 가로: 창을 넓게 */
    .rg-page::before { content: ""; position: fixed; inset: 0; background: radial-gradient(circle at 50% 50%, #1A2148, #0A0E24 70%); z-index: 0; pointer-events: none; }   /* 8 게임 옆 남는 자리 = 어두운 바탕 (16:9 게임판이라 옆은 비어요) */
    .rg-page > * { position: relative; z-index: 1; }
  }
  @media (pointer: coarse) and (orientation: portrait) and (max-width: 760px) {   /* 1 휴대폰 세로 */
    .rg-rotate { display: flex; align-items: center; gap: 10px; margin: 0 0 8px; padding: 10px 12px; border-radius: 12px; background: linear-gradient(90deg, #FFD23F, #FFB02A); color: #1D2340; font-weight: 800; font-size: 14px; line-height: 1.35; border: 2px solid #1D2340; box-shadow: 0 3px 0 #1D2340; }
    .rg-rotate i { font-style: normal; font-size: 26px; display: inline-block; animation: rgRot 2.4s ease-in-out infinite; }
    .rg-rotate button { margin-left: auto; flex: none; border: 2px solid #1D2340; border-radius: 8px; background: #1D2340; color: #FFE45C; font-weight: 800; padding: 6px 10px; font-size: 13px; }
    .rg-panel { max-height: 80svh; min-height: 50svh; }
  }
  @keyframes rgRot { 0%, 30% { transform: rotate(0); } 55%, 85% { transform: rotate(90deg); } 100% { transform: rotate(0); } }`;

  /* ================= 본체 ================= */
  window.GoRPG = {
    render(el, A) {
      BGM.load(GAME);
      const syncSfx = () => { const b = el.querySelector('#rgSfx'); if (b) (b.querySelector('span') || b).textContent = SND.muted ? '효과음 켜기' : '효과음 끄기'; };   // v275
      const syncBgm = () => { const b = el.querySelector('#rgBgm'); if (b) (b.querySelector('span') || b).textContent = BGM.isMuted() ? '음악 켜기' : '음악 끄기'; };   // v73 · v164 아이콘은 두고 글자만
      if (!document.getElementById('rgCss')) { const st = document.createElement('style'); st.id = 'rgCss'; st.textContent = CSS; document.head.appendChild(st); }
      el.innerHTML = `
        <div class="rg-page">
          <div class="play-head"><a class="back" href="#home">← 게임 목록</a><span class="cat">RPG</span><h1>${CFG.name}</h1></div>
          <div class="rg-rotate" id="rgRotate"><i>📱</i><span>휴대폰을 <b>가로로 돌리면</b> 게임 화면이 크게 보여요</span><button type="button" data-rg="full">크게 보기</button></div>
          <div class="rg-wrap">
            <div class="cabinet cab-blue" style="--cw:960px;--ar:1.7778"><div class="screen" id="rgScreen" tabindex="0">
              <canvas id="rgCanvas" aria-label="${CFG.name} 게임 화면"></canvas>
              <div class="rg-msg" id="rgMsg" hidden></div>
              <button type="button" class="rg-guest" id="rgGuest" hidden>⚠ 손님 플레이 중 · 계정에 저장되지 않아요 · 눌러서 로그인</button>
              <button type="button" class="rg-chbtn" id="rgChBtn" hidden aria-label="채널 이동"><span>1채널</span><small>채널 이동</small></button>
              <button type="button" class="rg-full" id="rgFull" aria-label="화면 크게 보기"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
              <div class="rg-panel" id="rgPanel" hidden></div>
              <div class="rg-toon" id="rgToon" hidden></div>
              <div class="rg-title" id="rgTitle">
                <video class="rg-tt-vid" id="rgTitleVid" src="games/action/rpg/vid/title_loop.mp4?v=248" poster="games/action/rpg/vid/title_poster.jpg?v=248" autoplay muted loop playsinline preload="auto"></video>
                <div class="rg-tt-vig"></div>
                <div class="rg-tt-head"><div class="rg-tt-name">Skillcom <span>RPG</span></div>
                  <div class="rg-tt-orn"><i></i><em><b style="--c:#FF5A5F"></b><b style="--c:#FF9A3D"></b><b style="--c:#FFD23F"></b><b style="--c:#3DDC84"></b><b style="--c:#5AB8F5"></b><b style="--c:#6A6CFF"></b><b style="--c:#B36BFF"></b></em><i></i></div>
                  <div class="rg-tt-sub">일곱 구슬의 전설</div></div>
                <button type="button" class="rg-tt-snd" id="rgTitleSnd" aria-label="소리 켜기">🔇</button>
                <button type="button" class="rg-tt-start" id="rgStart">START</button>
                <div class="rg-tt-bar"><b id="rgStartBar"></b></div><div class="rg-tt-pct" id="rgStartPct">준비 0%</div>
              </div>
              <div class="rg-movie" id="rgMovie" hidden><video id="rgMovieVid" playsinline preload="auto"></video><div class="rg-mv-cap" id="rgMovieCap"></div><div class="rg-mv-sub" id="rgMovieSub" hidden></div><button type="button" class="rg-mv-skip" id="rgMovieSkip">건너뛰기 ▶▶</button></div>
            </div></div>
            <div class="rg-bar">
              <button type="button" class="btn rg-mb" data-rg="stat"><i style="--ic:url(games/action/rpg/img/v79/mb_stat.png)"></i><span>스탯</span><kbd>C</kbd></button>
              <button type="button" class="btn rg-mb" data-rg="inv"><i style="--ic:url(games/action/rpg/img/v79/mb_bag.png)"></i><span>가방</span><kbd>I</kbd></button>
              <button type="button" class="btn rg-mb" data-rg="skill"><i style="--ic:url(games/action/rpg/img/v79/mb_magic.png)"></i><span>마법</span><kbd>K</kbd></button>
              <button type="button" class="btn rg-mb" data-rg="pet"><i style="--ic:url(games/action/rpg/img/v79/mb_pet.png)"></i><span>펫</span><kbd>P</kbd></button>
              <button type="button" class="btn rg-mb" data-rg="servers"><i style="--ic:url(games/action/rpg/img/v79/mb_server.png)"></i><span>서버</span></button>
              <button type="button" class="btn rg-mb" data-rg="help"><i style="--ic:url(games/action/rpg/img/v79/mb_help.png)"></i><span>도움말</span></button>
              <button type="button" class="btn rg-mb" data-rg="full"><i style="--ic:url(games/action/rpg/img/v79/mb_full.png)"></i><span>크게 보기</span></button>
              <button type="button" class="btn rg-mb" data-rg="video"><i style="--ic:url(games/action/rpg/img/v79/mb_video.png?v=248)"></i><span>영상</span></button>
              <button type="button" class="btn rg-mb" data-rg="orb" id="rgOrbBtn" hidden><i style="--ic:url(games/action/rpg/img/v79/orb6.png?v=301)"></i><span>구슬</span></button>
              <button type="button" class="btn rg-mb" data-rg="dex"><i style="--ic:url(games/action/rpg/img/v79/mb_dex.png?v=264)"></i><span>장비 도감</span></button>
              <button type="button" class="btn rg-mb" data-rg="party"><i style="--ic:url(games/action/rpg/img/v79/mb_party.png?v=372)"></i><span>파티</span></button>
              <button type="button" class="btn rg-mb rg-mb-rank" data-rg="rank"><i style="--ic:url(games/action/rpg/img/v79/rank6.png?v=245)"></i><span>계급 대전</span></button>
              <button type="button" class="btn rg-mb" data-rg="set"><i style="--ic:url(games/action/rpg/img/v79/mb_set.png?v=351)"></i><span>설정</span></button>
              <button type="button" class="btn rg-mb" data-rg="bgm" id="rgBgm"><i style="--ic:url(games/action/rpg/img/v79/mb_music.png)"></i><span>음악 끄기</span></button>
              <button type="button" class="btn rg-mb" data-rg="sfx" id="rgSfx"><i style="--ic:url(games/action/rpg/img/v79/mb_music.png)"></i><span>효과음 끄기</span></button>
              <button type="button" class="btn rg-mb rg-mb-save" data-rg="save"><i style="--ic:url(games/action/rpg/img/v79/mb_save.png)"></i><span>지금 저장</span></button>
            </div>
            <div class="rg-side">
              <div id="rgPtChat" class="panel chat-panel rg-ptchat" hidden><h3>🤝 파티 대화 <small>파티원에게만 보여요</small></h3><ul class="rg-ptlog" id="rgPtLog"></ul><form class="rg-ptform" id="rgPtForm"><input type="text" maxlength="60" placeholder="파티원에게 할 말 (60자)" autocomplete="off"><button type="submit" class="btn btn-sm">보내기</button></form></div>
              <div id="rgChatBox"></div>
              <div class="panel"><h3>레벨 랭킹</h3><ol class="rank" id="rgRank"><li class="empty">불러오는 중…</li></ol><p class="small" id="rgMine"></p></div>
            </div>
          </div>
          <div class="rg-cm">${window.GoSocial ? window.GoSocial.commentsHTML(CFG.name) : ''}</div>
        </div>`;
      const $ = s => el.querySelector(s);
      const canvas = $('#rgCanvas'), screenEl = $('#rgScreen'), panel = $('#rgPanel'), msgEl = $('#rgMsg'), toonEl = $('#rgToon');
      if (panel) { panel.addEventListener('scroll', () => moreChk(), { passive: true }); addEventListener('resize', () => moreChk()); }
      let ctx = window.GoPixel.setup(canvas, W, H);
      const onResize = () => { ctx = window.GoPixel.setup(canvas, W, H); };
      window.addEventListener('resize', onResize);

      let S = null, alive = true, raf = 0, last = 0, loadingText = '';
      const mgG = id => { const g = (S && S.mgGrade && S.mgGrade[id]) | 0; return g > 0 && g <= 4 ? g : 0; };   // v361 마법 등급 0~4
      const mgShow = o => { tab.mgRes = Object.assign({ at: Date.now() }, o); };   // v361 등급 뽑기 결과 (도술 서원 창 위에 카드)
      const mgMul = (id, slot, sk) => Math.max(0.1, 1 + mgG(id) * (isHealK(sk) ? 0.05 : 0.1) + (slot != null ? dVal(slot) || 0 : 0) * 0.1);   // v361 등급 + 칸 숫자 (더하기)
      const gTag = id => { const g = MGR[mgG(id)]; return `<span class="mk-gtag" style="background:${g.c}">${g.n} +${mgG(id) * (isHealK(skill(id)) ? 5 : 10)}%</span>`; };
      const dVal = i => { const f = ((S && S.slotDice) || [])[i]; return f ? f - 3 : null; };
      const G = { map: null, px: 0, py: 0, fx: 1, fy: 0, face: 1, walk: 0, moving: false, mons: [], shots: [], fxs: [], texts: [], pools: [],
        atkCd: 0, cds: {}, inv: 0, shield: null, dash: null, lastHit: 99, dead: false, paused: true, saveT: 0, srvT: 0, dirty: false,
        keys: {}, touch: false, joy: null, btnDown: {}, onDoor: null, lastSubmit: 0, playMark: 0, shake: 0, hurt: 0, flash: 0, hitstop: 0, title: null };
      Fx.onBoom = n => { G.shake = Math.max(G.shake, n); };

      /* ---------- 능력치 ---------- */
      // 능력치 = 레벨 기본 + 스탯(힘·민첩·지혜·체력·저항) + 장비(강화 포함) + 장비 옵션(%).  part = 창에서 '기본 + 스탯 + 장비 + 옵션' 으로 나눠 보여 줄 때
      //  v60 pdef = 물리 방어 %, edefs[원소] = 속성 방어 % (저항 0.5%/포인트 + 옵션, 최대 75%)
      function stats(part) {
        const F = D.F, T = D.STAT, lv = S.lv, pb = petBonus(S), a = {}; T.keys.forEach(q => { a[q] = ((S.stat || {})[q] || 0) + pb; });   // v149 펫 올스탯
        const base = { atk: F.atk(lv), mag: F.mag(lv), def: F.def(lv), hp: F.hp(lv), mp: F.mp(lv), spd: 0, dmg: 0, mpRegen: 100, crit: T.baseCrit, pdef: 0, edef: 0 };
        const sta = { dmg: (a.str || 0) * T.str.dmg, spd: (a.dex || 0) * T.dex.spd, mpRegen: (a.int || 0) * T.int.mpRegen, hp: Math.round(base.hp * (a.vit || 0) * T.vit.hpPct / 100), pdef: (a.res || 0) * T.res.pdef, edef: (a.res || 0) * T.res.edef };
        const gear = {}, opt = {};
        Object.values(S.eq).forEach(id => { const it = ITEMS[id]; if (!it) return; if (it.st) Object.keys(it.st).forEach(k => { gear[k] = (gear[k] || 0) + it.st[k]; }); (it.op || []).forEach(o => { opt[o[0]] = r1((opt[o[0]] || 0) + o[1]); }); });
        const setN = {}; Object.values(S.eq).forEach(id => { const sk = setOf(ITEMS[id]); if (sk) setN[sk] = (setN[sk] || 0) + 1; });   // v252 세트 개수
        if (part) return { base, sta, gear, opt, pb };
        const st = {}, o = q => opt[q] || 0; Object.keys(base).forEach(k => { st[k] = base[k] + (sta[k] || 0) + (gear[k] || 0); });
        { const w = ITEMS[S.eq.weapon], wl = w && (w.look || (ITEMS[w.base] || {}).look); st.swordOn = wl === 'sword'; if (st.swordOn && w.st && w.st.atk) st.mag += w.st.atk * D.STAT.sword.magK; }   // v237 선생님 11/29: 검 = 공격력 60% 가 마법에도 · 쿨 −20% · 받는 피해 −15%
        st.atk *= 1 + o('atkP') / 100; st.mag *= 1 + o('magP') / 100; st.hp *= 1 + o('hpP') / 100; st.mp *= 1 + o('mpP') / 100;
        st.spd = Math.min(T.spdMax || 100, r1(st.spd + o('spdP')));   /* v149 이동 속도 최대 +100% */ st.crit = r1(st.crit + o('crit')); st.dmg = r1(st.dmg + o('dmg')); st.mpRegen = r1(st.mpRegen + o('mpReg'));
        st.goldP = o('goldP'); st.expP = o('expP'); st.undy = o('undy'); st.psnHeal = o('psnHeal'); st.glyph = o('glyph');   /* v310 천자문 책갑 */   /* v302 붉은 조복 */   // v224 진주성의 무한 갑옷
        st.critD = Math.round(((T.critDmg || 1.6) + o('critD') / 100) * 100) / 100;   // v286 고침: v224 부터 주석 안에 들어가 '치명타 피해' 옵션이 안 먹고 스탯 창이 ×NaN 이던 것
        const cap = v => clamp(r1(v), -50, T.defCap);
        st.pdef = cap(st.pdef + o('pdef')); st.edefs = {}; Object.keys(ELEM).forEach(e => { st.edefs[e] = cap(st.edef + o('e_all') + o('e_' + e)); });
        ['atk', 'mag', 'def', 'hp', 'mp'].forEach(k => { st[k] = Math.max(1, Math.round(st[k])); });
        st.atkCd = T.atkCd;
        st.swordOn = !!st.swordOn;
        st.setN = setN; st.setDr = 0; st.setRefl = 0; st.setShield = 0; st.setSpd = 0; st.setGust = 0; st.setTail = 0; st.setMpReg = 0; st.setCdCut = 0; st.setSage = 0; st.setLowDmg = 0; st.setKillHeal = 0; st.setRally = 0; st.setNote = 0; st.setNoteDr = 0; st.setTan = 0; st.setTile = 0; st.setStand = 0; st.setCtr = 0; st.setEva = 0; st.setEvaAtk = 0; st.setMem = 0;   /* v310 흑의장군 */   /* v302 동래성 수성 */   /* v272 가야금 */ // v261 현자 · v262 의병   // v252 세트 효과 (2·3·5개) · v255 바람 사냥꾼 setSpd·setGust·setTail
        Object.keys(setN).forEach(sk => { const SS = D.SETS[sk]; if (SS) SS.fx.forEach(f => { if (setN[sk] >= f.n) st[f.key] += f.v; }); });
        if (st.setSpd) st.spd = Math.min(T.spdMax || 100, r1(st.spd + st.setSpd));
        if (st.setMpReg) st.mpRegen = r1(st.mpRegen + st.setMpReg);   // v261 현자 ① 마나 회복   // v255 ① 이동 속도 (대전에서는 움직일 때 절반 뺌)
        return st;
      }
      /* v176 무적 아이디 (선생님 11/22): 관리자 + 닉네임 '파워복복' 만 · 어디서든 피해 0 · 스탯 창에서 켜고 끌 수 있음(S.godOff) */
      const godAcct = () => !!(Hub.user && Hub.isAdmin && Hub.isAdmin() && Hub.user.nickname === '파워복복');
      const godOn = () => godAcct() && !S.godOff;
      function fightCard() {   // v174 Skillcom Fight 용: 지금 능력치(장비·옵션·강화·펫·스탯 다 반영) + 마법 8칸(1~4 · QWER)
        const K = ['id', 'name', 'el', 'els', 'lv', 'kind', 'pow', 'mp', 'cd', 'count', 'radius', 'len', 'w', 'dur', 'pierce', 'speed'];
        const sl = S.slots.concat(S.fslots).map(id => { const sk = skill(id); if (!sk) return null; const o = {}; K.forEach(k => { if (sk[k] != null) o[k] = sk[k]; }); return o; });
        const st = {}; ['atk', 'mag', 'def', 'hp', 'mp', 'spd', 'dmg', 'mpRegen', 'crit', 'critD', 'pdef', 'edefs'].forEach(k => { st[k] = ST[k]; });
        const sl2 = (S.alt && Array.isArray(S.alt.s) && Array.isArray(S.alt.f) ? S.alt.s.concat(S.alt.f) : []).map(id => { const sk = skill(id); if (!sk) return null; const o = {}; K.forEach(k => { if (sk[k] != null) o[k] = sk[k]; }); return o; });   // v215 세팅 2
        const one = S.setNo === 2 ? sl2 : sl, two = S.setNo === 2 ? sl : sl2;   // Fight 에서도 번호가 RPG 와 같게 (slots = 1번 · slots2 = 2번 · setNo = 마지막에 쓴 세팅)
        return { v: 1, lv: S.lv, reb: S.reb || 0, st, slots: one, slots2: two.some(Boolean) ? two : null, setNo: S.setNo === 2 && two.some(Boolean) ? 2 : 1, at: Date.now() };
      }
      let ST = null; const restat = () => { ST = stats(); S.hp = clamp(S.hp, 0, ST.hp); S.mp = clamp(S.mp, 0, ST.mp); };

      /* ---------- 가방 ---------- */
      const count = id => (S.inv.find(x => x.id === id) || { n: 0 }).n;
      const bagMax = () => D.BAG.base + D.BAG.step * Math.min(D.BAG.max, S.bagUp || 0);   // v72 가방 칸 (약방에서 늘림)
      function addItem(id, n) {
        n = n || 1;
        if (/^g:/.test(id)) { const u = id.slice(2); if (FRESH_U.has(u)) { FRESH_U.delete(u); const t = dgTierRaw(), g = S.gear[u]; if (t >= 1 && !(t === 1 && dgKeyOf(G.map.M) === 'hell') && g && !g.dt && ITEMS[id] && ITEMS[id].legend && !G.trade) { g.dt = t; regGear(u, g); } } }   // v358 던전 Lv2·3 에서 얻은 전설 = 성능↑ · 환생 10·20 착용
        const e = S.inv.find(x => x.id === id);
        if (e) { e.n += n; return true; }
        if (S.inv.length >= bagMax()) { say(`가방이 가득 찼어요! (${bagMax()}칸) 약방에서 가방을 늘릴 수 있어요`); return false; }
        S.inv.push({ id, n }); return true;
      }
      /* ---------- v149 펫 ---------- */
      const PG = D.PET_GRADE, petCache = {};
      const petDef = id => { const P = PETBY[id]; if (!P) return null; if (P.art) return { name: 'pet:' + P.name, img79: P.art, h: P.ph || 72 }; const F = D.MAPS.find(m => m.kind === 'field' && m.mon && m.mon.name === P.mon); return F ? F.mon : null; };
      function petSpr(id) {   // 몬스터 그림(작게 줄이기 전) — Meshy 그림이 늦게 오면 다시 받음
        const c = petCache[id]; if (c && !c.wait) return c;
        const m = petDef(id); if (!m) return null;
        return (petCache[id] = monSprite(m, 3));
      }
      let petRe = 0;
      const petUrl = id => { const sp = petSpr(id); if (!sp || sp.wait) { if (!petRe) petRe = setTimeout(() => { petRe = 0; if (pane === 'pet' || pane === 'chief') renderPanel(); }, 600); return ''; } try { return sp.img ? sp.img.toDataURL() : ''; } catch (e) { return ''; } };   // 그림이 아직이면 조금 뒤 다시 그림
      const petOpenOf = g => !g.lock || (S.petOpen && S.petOpen[g.lock]);
      /* v328 요괴 펫 잠김: 저장된 petOpen 또는 지금 기록으로 판단 (cj1~3 충주 장군 · cjB 이무기 · tg1~3 시간의 틈 맵 보스 · tgK 요괴왕 · tgK3 요괴왕 3번 · gift = 뽑기에 안 나옴) */
      const plockOk = k => { if (!k) return true; if (k === 'gift') return false; const O = S.petOpen || {}; if (O[k]) return true;
        const cjB = !!((S.cjAt || 0) > 0 || (S.cjWin || 0) > 0);
        if (k === 'cjB') return cjB; if (/^cj[1-3]$/.test(k)) return cjB || !!(S.cjg || [])[+k[2]];
        if (/^tg[1-7]$/.test(k)) return !!(S.tgb || [])[+k[2]]; if (k === 'tgK') return !!S.tgEnd; if (k === 'tgK3') return (S.tgKWin || 0) >= 3; return false; };
      function petRates() {   // 잠긴 등급 확률은 열린 등급에 비율대로 나눔 (선생님 (가))
        const open = PG.map((g, i) => ({ i, g, on: petOpenOf(g) })), tot = open.filter(o => o.on).reduce((a, o) => a + o.g.rate, 0);
        return open.map(o => ({ i: o.i, g: o.g, on: o.on, p: o.on ? o.g.rate / tot * 100 : 0 }));
      }
      function petRoll() {
        const R = petRates(); let r = Math.random() * 100, gi = R.filter(x => x.on).slice(-1)[0].i;
        for (const x of R) { if (!x.on) continue; if (r < x.p) { gi = x.i; break; } r -= x.p; }
        const list = D.PETS.filter(p => p.g === gi && plockOk(p.plock)); return list[Math.floor(Math.random() * list.length)];   // v182 펫마다 잠김(거북선·이순신)
      }
      function petDraw() {
        if (S.gold < D.PET.price) { say('골드가 모자라요 (' + fmtN(D.PET.price) + ' G 필요)'); return; }
        const P = petRoll(), u = newUid();
        S.gold -= D.PET.price; S.pets.push({ u, id: P.id, en: 0 }); if (!S.petOn) S.petOn = u;
        tab.petRes = { id: P.id, t: performance.now(), dup: S.pets.filter(p => p.id === P.id).length > 1, soul: petSoulize(S) > 0 };   // v312 이미 +10 인 펫이면 바로 영혼석
        restat(); markDirty(true); petNet();
        if (P.g >= 2) Fx.levelUp && Fx.levelUp(G.px, G.py);
      }
      function petEnh(u) {   // 같은 펫 1마리를 재료로 +1 · 골드 안 씀 · 실패해도 부서지지 않음 (유지 또는 −1)
        const t = S.pets.find(p => p.u === u); if (!t || t.en >= D.PET.max) return;
        const mats = S.pets.filter(p => p.id === t.id && p.u !== u).sort((a, b) => a.en - b.en); if (!mats.length) { say('같은 펫이 한 마리 더 있어야 강화할 수 있어요'); return; }
        const m = mats[0]; S.pets.splice(S.pets.indexOf(m), 1); if (S.petOn === m.u) S.petOn = u;
        const i = t.en, ok = Math.random() * 100 < D.PET.rate[i], keep = !ok && Math.random() < D.PET.keep(i);
        if (ok) t.en++; else if (!keep) t.en = Math.max(0, t.en - 1);
        tab.petEnhRes = { ok, keep, en: t.en, id: t.id, soul: t.en >= D.PET.max ? petSoulize(S) : 0 };   // v312 +10 이 되면 남은 같은 펫은 영혼석
        restat(); markDirty(true); petNet();
      }
      const petBoxList = g => D.PETS.filter(p => p.g === g && plockOk(p.plock) && !S.pets.some(q => q.id === p.id && q.en >= D.PET.max));   // v312 선택 상자: 그 등급 · 잠긴 펫 빼고 · 이미 +10 인 펫 빼고
      function petBoxOpen(g, id) {
        const P = PETBY[id]; if (!P || P.g !== g || !(S.petBox[g] > 0) || !petBoxList(g).includes(P)) return;
        const u = newUid(); S.petBox[g]--; S.pets.push({ u, id, en: 0 }); if (!S.petOn) S.petOn = u;
        tab.petBoxRes = { id, t: performance.now() }; tab.petBoxG = null;
        restat(); markDirty(true); petNet(); if (g >= 2) Fx.levelUp && Fx.levelUp(G.px, G.py);
      }
      setTimeout(() => D.PETS.forEach(p => petSpr(p.id)), 2000);   // 펫 그림 미리 받기
      const petNet = () => { if (net && net.joined) net.retrack(); };   // 다른 사람 화면의 내 펫 바꾸기
      function drawPetAt(c, id, x, y, face, now, ph) {
        const sp = petSpr(id); if (!sp || !sp.img) return;
        const H0 = 30, k = H0 / sp.h, w = sp.w * k, h = H0, bob = Math.sin(now / 260 + (ph || 0)) * 3;
        c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(x, y, w * 0.32, 3.5, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(Math.round(x), Math.round(y - 6 + bob)); if (face < 0) c.scale(-1, 1);
        c.imageSmoothingEnabled = true; c.drawImage(sp.img, -w / 2, -h, w, h); c.restore();
        const P = PETBY[id]; if (P && P.g >= 3) { c.save(); c.globalAlpha = 0.35 + 0.2 * Math.sin(now / 200); c.fillStyle = PG[P.g].color; c.beginPath(); c.arc(x, y - 6 - h / 2 + bob, w * 0.55, 0, Math.PI * 2); c.fill(); c.restore(); }   // 영웅·전설은 빛
      }
      function petFollow(o, tx, ty, dt) { if (!o.pp) o.pp = { x: tx, y: ty }; const k = 1 - Math.exp(-dt * 5); o.pp.x += (tx - o.pp.x) * k; o.pp.y += (ty - o.pp.y) * k; if (Math.hypot(tx - o.pp.x, ty - o.pp.y) > 400) { o.pp.x = tx; o.pp.y = ty; } return o.pp; }
      const myPetId = () => { const p = S.pets.find(q => q.u === S.petOn); return p ? p.id : ''; };

      // v222 창고 옮기기: put = 가방 → 창고 · get = 창고 → 가방 (장비는 1칸 = 1개 · 쌓이는 물건은 tab.stOne 이면 1개, 아니면 그 칸 전부)
      function storeMove(dir, id) {
        if (G.trade) { say('거래 중에는 창고를 쓸 수 없어요', 2); return; }
        const it = ITEMS[id]; if (!it) return;
        const from = dir === 'put' ? S.inv : S.store, to = dir === 'put' ? S.store : S.inv, max = dir === 'put' ? STORE_MAX : bagMax();
        const e = from.find(x => x.id === id); if (!e) return;
        const n = it.slot ? 1 : tab.stOne ? 1 : e.n, t = to.find(x => x.id === id);
        if (!t && to.length >= max) { say(dir === 'put' ? `창고가 가득 찼어요 (${STORE_MAX}칸)` : `가방이 가득 찼어요 (${bagMax()}칸)`, 2.2); return; }
        e.n -= n; if (e.n <= 0) from.splice(from.indexOf(e), 1);
        if (t && !it.slot) t.n += n; else to.push({ id, n });
        markDirty(true);
      }
      function takeItem(id, n) { n = n || 1; const e = S.inv.find(x => x.id === id); if (!e || e.n < n) return false; e.n -= n; if (!e.n) S.inv.splice(S.inv.indexOf(e), 1); return true; }

      /* ---------- 글자 띄우기 ---------- */
      let msgT = 0;
      let msgAt = 0; function say(t, sec) { msgEl.textContent = t; msgEl.hidden = false; msgT = sec || 2.4; msgAt = performance.now(); }
      window.GoRPGGuard = () => say('⚠ 서버에 더 진행된 내 캐릭터가 있어서 저장을 멈췄어요. 새로고침(F5) 해 주세요!', 8);   // v168 덮어쓰기 막음 알림
      const float = (x, y, text, color, big) => { if (G.texts.length >= 40) { const i = G.texts.findIndex(t => !t.big); G.texts.splice(i < 0 ? 0 : i, 1); } G.texts.push({ x, y, text, color: color || '#FFFFFF', t: 0, big }); };   // v174 렉: 떠오르는 글자 최대 40개

      /* ---------- 지도 들어가기 ---------- */
      /* v183 보스 방 앞 가방 가득 참 경고 */
      function bagFull() { return S.inv.length >= bagMax(); }
      function bagWarn() { if (bagFull()) say(`⚠️ 가방이 가득 차있어서 아이템을 얻을 수 없습니다. (가방 ${bagMax()}칸이 가득 찼어요)`, 7); }
      /* v245 계급 대전 찾는 중 보스·장수 방 경고 (선생님 11/30): 싸우는 중 대결자가 잡히면 결투장으로 가서 보스·장수를 다시 잡아야 할 수 있음 */
      const rkBossMap = M => !!M && !!(M.boss || M.bossMon || M.hell || M.cj === 'gen' || M.cj === 'boss' || M.dr === 'gate' || M.dr === 'boss' || M.bs === 'floor' || M.bs === 'boss' || ['cr', 'jj', 'bh', 'hm', 'all', 'king'].includes(M.sx) || ['gen', 'all', 'boss'].includes(M.ys) || ['gen', 'boss'].includes(M.jj));
      function rkBossBack() { const m = G.map, b = 40, edge = G.py < b + 30 || G.py > m.h * TS - b - 30 || G.px < b + 30 || G.px > m.w * TS - b - 30; sxPush(); if (!edge) G.py += 90; G.keys = {}; G.btnDown = {}; G.joy = null; }
      function enter(id, side, quiet) {
        if (performance.now() - msgAt > 1500) { msgEl.hidden = true; msgT = 0; }   // v318 (막 띄운 '문을 지켜야…' 같은 안내는 그대로) 앞 맵의 안내(넋 대사 등)가 다른 던전까지 남지 않게
        const M = MAPBY[id]; if (!M) return;
        if (G.party && ptDgIn(M)) { say('⚠ 파티 던전·저승은 아직 준비 중이에요. 메뉴 → 파티에서 파티를 풀고 혼자 들어가 주세요', 4); if (G.map) { sxPush(); G.py += 30; } return; }   // v372 6단계 전까지
        if (G.rq && !G.rkPass && rkBossMap(M) && G.map && !rkBossMap(G.map.M)) { if (pane !== 'rkBoss') openPanel('rkBoss', { id, side, quiet, name: M.name }); return; }
        G.rkPass = false;
        const map = getMap(id); G.ysNav = null; G.bfx = []; G.dmark = null; G.stackN = 0; G.slideV = null;
        window.GoRPGKingRoom = M.sx === 'king';   // v150 왕을 죽인 검 아이콘: 전당 안에서만 화려한 그림
        G.bossT0 = M.sx === 'king' || M.ys === 'boss' || M.jj === 'boss' ? Date.now() : 0;   // v256 보스 빨리 잡기 시계 (방에 들어간 때부터)
        G.map = map; S.map = id; G.room = null; G.npcs = M.kind === 'village' ? villagers(map).concat(smithNpc(map), stationNpc(map), hellNpc(map), storeNpc(map)) : []; if (map.paintV) G.npcs.forEach(n => { if (n.chest || n.stall || !solidAt(map, n.x, n.y - 4)) return; const tx0 = Math.floor(n.x / TS), ty0 = Math.floor(n.y / TS); for (let r = 1; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = (tx0 + dx + 0.5) * TS, y = (ty0 + dy + 0.8) * TS; if (!solidAt(map, x, y - 4) && !solidAt(map, x, y - 20)) { n.x = x; n.y = y; if (n.home) { n.home.x = x; n.home.y = y; } if (n.hx != null) { n.hx = x; n.hy = y; } return; } } });   /* v233 그림 마을: 건물·숲 안에 선 사람은 가까운 빈칸으로 */ G.hellRun = null; G.hellWait = null; G.onNpc = null; G.pst = null; G.shots = []; G.fxs = []; G.pools = []; G.texts = []; Fx.reset(); G.hpGhost = null;
        if (!quiet) G.title = { t: 0, text: M.kind === 'village' ? M.name : M.name, sub: dgTier() ? `${DGT.dg[dgKeyOf(M)].name} Lv${dgTier()} · 몬스터 Lv.${DGT.t[dgTier()].mob[0]}~${DGT.t[dgTier()].mob[1]}${M.boss || M.hell ? ' · 보스' : ''}` /* v372 단계 던전은 단계 레벨로 */ : M.custom ? `특별 지역 · 권장 Lv.${M.lvMin < M.rec ? M.lvMin + '~' + M.rec : M.rec}${M.boss ? ' · 보스' : ''}${M.test ? ' · 🔒 시험 중 (관리자만)' : ''}` : M.hell ? `저승 ${M.gate}관문 · 몬스터 Lv.${100 + (M.gate - 1) * 5 + M.stage}${M.stage >= 5 ? ' · 대왕 Lv.' + M.rec : M.stage >= 3 ? ` · ${D.HELL.kills}마리 뒤 ${M.stage === 3 ? '옥졸' : '판관'}` : ` · ${D.HELL.kills}마리 잡으면 통과`}` : M.kind === 'village' ? (M.region === D.REGIONS.length - 1 ? '마지막 마을 · 부산진성 도원수' : `마을 ${M.region + 1}${D.REGIONS[M.region].castle ? ' · 성' : ''}`) : `사냥터 ${M.no} · 권장 Lv.${M.rec}${M.boss ? ' · 보스' : ''}` };
        const p = side && typeof side === 'object' ? (side.from != null ? arrivePos(map, side.from) || map.startL : side) : side === 'R' ? map.startR : side === 'door' ? doorFront(map) : side === 'pos' && S.x ? { x: S.x, y: S.y } : map.startL;
        G.px = p.x; G.py = p.y;
        if (solidAt(map, G.px, G.py)) { const q = map.startL; G.px = q.x; G.py = q.y; }
        if (!canStand(map, G.px, G.py)) { const x0 = G.px, y0 = G.py; let best = null;   // v319 선생님 12/12: 남원·통영처럼 도착 자리 발이 막힌 칸에 걸리면 위로만 움직이던 것 → 가장 가까운 설 수 있는 자리로
          for (let r = 4; r <= 160 && !best; r += 4) for (let dy = -r; dy <= r && !best; dy += 4) for (const dx of [r - Math.abs(dy), Math.abs(dy) - r]) { const x = x0 + dx, y = y0 + dy; if (x > TS && y > TS && x < map.w * TS - TS && y < map.h * TS - TS && canStand(map, x, y)) { best = { x, y }; break; } }
          if (best) { G.px = best.x; G.py = best.y; } }
        if (!S.visited.includes(id)) S.visited.push(id);
        if (M.kind === 'village') { S.home = id; spawnNone(); }
        else { spawnAll(); if (!M.hell && !dgKeyOf(M) && M.rec > S.lv + 6) say(`권장 Lv.${M.rec} — 지금 레벨로는 위험해요!`, 3); }
        dgGuards();   // v358
        if ((M.sx === 'king' && S.sasinAll) || (M.ys === 'boss' && (!S.ysMural || S.ysAll))) bagWarn();   // v183 보스 방에 들어갈 때 가방이 가득 차 있으면 경고
        tgOnEnter(M);   // v321 시간의 틈 (화이트홀 · 장영실)
        G.onDoor = null; markDirty(!quiet); netRoom();
      }
      // v41 건물 안: 문으로 걸어 들어가면 실내 지도 · 아래 가운데 문으로 나가면 그 건물 문 앞
      function enterRoom(b) {
        const vmap = G.map, back = { x: (b.door.x + 0.5) * TS, y: (b.door.y + 1.9) * TS }, room = getRoom(b.type, vmap.M.region);
        G.map = room; G.room = { type: b.type, back, village: S.map }; G.npcs = room.npcs.map(n => Object.assign({}, n)); G.onNpc = null;
        G.mons = []; G.shots = []; G.fxs = []; G.pools = []; G.texts = []; Fx.reset(); G.hpGhost = null;
        G.px = room.startL.x; G.py = room.startL.y; G.fx = 0; G.fy = -1; G.onDoor = null; G.keys = {};
        if (room.M.train) { trainStart(room); return; }   // v144 훈련장
        const main = G.npcs.find(n => !n.guard);
        G.title = null; say(main ? `${main.def.name}에게 가까이 가면 이야기할 수 있어요` : room.M.name, 2.6);
        netRoom();
      }
      /* ---------- v42 온라인 (net.js) ---------- */
      const roomKey = () => (G.room ? (G.room.duel ? 'duel-' + G.room.id : 'r-' + G.room.type + '-' + G.map.M.region) : G.map && G.map.M.solo ? 'solo-' + Hub.clientId : S.map);   // v150 사신의 땅 = 나 혼자 채널   // v143 결투장 = 두 사람만의 채널
      const netRoom = () => { if (net && net.joined) net.setRoom(roomKey()); };
      let net = null;
      const baseEq = () => { const o = {}; Object.keys(S.eq).forEach(k => { const it = ITEMS[S.eq[k]]; if (it) o[k] = it.base || it.id; }); return o; };   // v60 다른 사람에게는 기본 장비 id 만 (그림용)
      function makeNet() {
        net = window.GoRPGNet.create({
          me: () => ({ nick: Hub.user ? Hub.user.nickname : '손님', title: myTitle(), lv: S.lv, av: Hub.user ? Hub.user.avatar : AV.normalize({}), eq: baseEq(), rk: S.rkOff ? -1 : G.rk ? G.rk.tier : 0, wen: (S.eq.weapon && ITEMS[S.eq.weapon] && ITEMS[S.eq.weapon].en) || 0, hide: S.hide, pet: myPetId(), x: G.px, y: G.py }),   /* v241 wen = 무기 강화 (아우라용) */
          onPeers: () => {},
          onFx: (m, p) => { if (p) p.poseUntil = performance.now() + 380; peerFx(m, p); },   // v79 다른 사람이 마법 쓰면 팔 들기
          onTrade: (m, p) => onTrade(m, p),
          onLeave: cid => {
            if (G.trade && G.trade.with === cid) { say('상대가 떠나서 거래가 취소됐어요', 2.6); endTrade(false); }
            if (G.dreq && G.dreq.with === cid) G.dreq = null;   // v143 결투 신청한 상대가 떠남
            if (G.dpend && G.dpend.with === cid) { S.gold += G.dpend.bet; G.dpend = null; say('상대가 떠나서 결투가 취소됐어요', 2.6); }
            if (pane === 'duelIn' && paneArg && paneArg.cid === cid) { pane = null; panel.hidden = true; G.paused = false; }
          },
          onKick: why => { say(why === 'full' ? '서버 인원이 가득 차서 나왔어요. 다른 서버를 골라 주세요' : '서버 연결이 끊겼어요. 다시 골라 주세요', 4); if (!pane) openPanel('servers'); }
        });
      }
      /* ---------- v44 1:1 거래 ----------
       *  같은 지도에 있는 사람을 누르거나(F 키: 가까운 사람) → 거래 신청 → 상대가 수락 → 서로 아이템·골드를 올림
       *  둘 다 '확인'을 누르면 교환. 올린 것이 바뀌면 확인이 풀림. 입고 있는 장비는 못 올림(가방에 있는 것만)
       *  확인은 '두 사람이 올린 것 전체'를 글자로 만든 열쇠(key)로 맞춰 봄 → 둘이 본 내용이 같을 때만 교환 */
      const offerOf = o => ({ items: Object.keys(o.items).filter(id => o.items[id] > 0).sort().map(id => [id, o.items[id]]), gold: o.gold | 0 });
      const tradeKey = () => { const T = G.trade, a = JSON.stringify(offerOf(T.mine)), b = JSON.stringify(offerOf(T.theirs)); return Hub.clientId < T.with ? a + '|' + b : b + '|' + a; };
      function cleanOffer(m) {
        // v60 장비(g:uid)는 장비 정보(defs)도 함께 받음 → 확인해서 ITEMS 에 등록 (내 장비와 번호가 같으면 무시)
        const items = {}, defs = {}, md = m.defs && typeof m.defs === 'object' ? m.defs : {};
        (Array.isArray(m.items) ? m.items : []).slice(0, 12).forEach(x => {
          if (!Array.isArray(x)) return; const id = String(x[0]);
          if (id.startsWith('g:')) { const u = id.slice(2), g = /^[a-z0-9]{4,16}$/.test(u) && !S.gear[u] && validGear(md[u]); if (!g) return; defs[u] = g; regGear(u, g); items[id] = 1; return; }
          if (ITEMS[id] && ITEMS[id].stack) items[id] = clamp(Math.floor(+x[1] || 0), 0, 999);
        });
        return { items, defs, gold: clamp(Math.floor(+m.gold || 0), 0, 1e9) };
      }
      function askTrade(pp) {
        if (!net || !net.joined) return;
        if (G.trade) { say('이미 거래 중이에요', 2); return; }
        openPanel('tradeAsk', { pp });
      }
      function sendOffer() { const T = G.trade; T.myOk = false; T.theirOk = false; const o = offerOf(T.mine), defs = {}; o.items.forEach(x => { if (x[0].startsWith('g:') && S.gear[x[0].slice(2)]) defs[x[0].slice(2)] = S.gear[x[0].slice(2)]; }); net.trade({ k: 'offer', to: T.with, items: o.items, gold: o.gold, defs }); }
      function startTrade(cid, nick) {
        G.trade = { with: cid, nick, state: 'open', mine: { items: {}, gold: 0 }, theirs: { items: {}, defs: {}, gold: 0 }, myOk: false, theirOk: false };
        tab.trSel = null; openPanel('trade');
      }
      function endTrade(tell) {
        const T = G.trade; if (!T) return;
        if (tell) net.trade({ k: 'cancel', to: T.with });
        G.trade = null; if (pane === 'trade' || pane === 'tradeIn') { pane = null; panel.hidden = true; G.paused = false; }
      }
      function roomFor(theirs, mine) {   // 받을 물건이 가방 40칸에 들어가나
        let slots = S.inv.length;
        Object.keys(mine.items).forEach(id => { if (mine.items[id] > 0 && mine.items[id] >= count(id)) slots--; });
        Object.keys(theirs.items).forEach(id => { if (theirs.items[id] > 0 && !(count(id) - (mine.items[id] || 0) > 0)) slots++; });
        return slots <= bagMax();
      }
      function applyTrade() {
        const T = G.trade; if (!T) return;
        const ok = Object.keys(T.mine.items).every(id => count(id) >= T.mine.items[id]) && S.gold >= T.mine.gold;
        if (!ok) { say('가방이 바뀌어서 거래를 할 수 없어요', 3); endTrade(true); return false; }
        Object.keys(T.mine.items).forEach(id => { if (T.mine.items[id] > 0) takeItem(id, T.mine.items[id]); });
        S.gold -= T.mine.gold;
        Object.keys(T.mine.items).forEach(id => { if (id.startsWith('g:') && !count(id)) delete S.gear[id.slice(2)]; });
        Object.keys(T.theirs.items).forEach(id => {
          const n = T.theirs.items[id]; if (!(n > 0)) return;
          if (id.startsWith('g:')) { const u = id.slice(2), g = T.theirs.defs && T.theirs.defs[u]; if (!g || S.gear[u]) return; S.gear[u] = g; regGear(u, g); S.inv.push({ id, n: 1 }); return; }
          const e = S.inv.find(x => x.id === id); if (e) e.n += n; else S.inv.push({ id, n });
        });
        S.gold += T.theirs.gold;
        const nick = T.nick; G.trade = null; save(true); markDirty(true);
        if (pane === 'trade') { pane = null; panel.hidden = true; G.paused = false; }
        say(`${nick}님과 거래 완료!`, 3); Fx.coins(G.px, G.py - 30, 8);
        return true;
      }
      /* v146 거래 마무리 2단계 (복사 버그 고침 — 전에는 먼저 확인한 쪽이 바로 바꾸고 상대에게 알렸는데, 그 사이 상대가 올린 것을 바꾸거나 물건을 쓰면
       *  상대만 실패해서 물건이 두 배가 됐음)
       *  ① 번호가 작은 쪽: 바로 바꾸지 않고 commit(열쇠)만 보내고 잠금(T.pend) — 잠긴 동안 올리기·빼기·확인 풀기·취소 막음
       *  ② 받은 쪽: 내 확인 + 열쇠 같음 + 내 가방에 물건이 그대로면 먼저 바꾸고 done(열쇠) · 아니면 abort
       *  ③ 번호가 작은 쪽: done 을 받으면 그때 바꿈 · abort 나 8초 동안 답이 없으면 잠금을 풀고 '다시 확인' */
      function tradeCommit() {
        const T = G.trade; if (!T || T.pend) return;
        T.pend = tradeKey(); T.pendT = 0; net.trade({ k: 'commit', to: T.with, key: T.pend });
        if (pane === 'trade') renderPanel();
      }
      function tradeUnlock(msg) {
        const T = G.trade; if (!T) return;
        T.pend = null; T.myOk = false; T.theirOk = false; if (msg) say(msg, 3);
        if (pane === 'trade') renderPanel();
      }
      const tradeLocked = () => { if (G.trade && G.trade.pend) { say('교환하는 중이에요… 잠시만 기다려 주세요', 1.6); return true; } return false; };
      function onTrade(m, p) {
        const T = G.trade, nick = p.nick || '상대';
        if (DUEL_MSG.includes(m.k)) { onDuel(m, p); return; }   // v143 결투
        if (PT_MSG.includes(m.k)) { ptOnTrade(m, p); return; }   // v372 파티
        if (m.k === 'req') {
          if (T || pane || G.dead || G.duel || G.dreq || G.dpend) { net.trade({ k: 'busy', to: m.cid }); return; }
          openPanel('tradeIn', { cid: m.cid, nick }); return;
        }
        if (!T || T.with !== m.cid) return;
        if (m.k === 'busy' || m.k === 'no') { say(m.k === 'busy' ? `${nick}님은 지금 다른 일을 하고 있어요` : `${nick}님이 거래를 거절했어요`, 2.6); G.trade = null; return; }
        if (m.k === 'yes' && T.state === 'wait') { startTrade(m.cid, nick); return; }
        if (m.k === 'cancel') { say(`${nick}님이 거래를 취소했어요`, 2.6); endTrade(false); return; }
        if (m.k === 'offer') { T.theirs = cleanOffer(m); T.myOk = false; T.theirOk = false; if (pane === 'trade') renderPanel(); return; }
        if (m.k === 'ok') { T.theirOk = m.key === tradeKey(); if (T.myOk && T.theirOk && Hub.clientId < T.with) { tradeCommit(); return; } if (pane === 'trade') renderPanel(); return; }
        if (m.k === 'unok') { T.theirOk = false; if (pane === 'trade') renderPanel(); return; }
        if (m.k === 'commit') {   // v146 받은 쪽이 먼저 바꾸고 done
          const cid = T.with;
          if (T.myOk && m.key === tradeKey() && !T.pend) { if (applyTrade()) net.trade({ k: 'done', to: cid, key: m.key }); }
          else { net.trade({ k: 'abort', to: cid }); tradeUnlock('거래 내용이 바뀌어서 다시 확인해 주세요'); }
          return;
        }
        if (m.k === 'done') { if (T.pend && m.key === T.pend) { T.pend = null; applyTrade(); } return; }
        if (m.k === 'abort') { tradeUnlock('거래 내용이 바뀌어서 다시 확인해 주세요'); return; }
      }
      /* ---------- v143 1:1 결투 (선생님 11/13 "두 캐릭이 서로 결투 신청 · 동의하면 결투장으로 이동 · 3초 뒤 결투 · 골드 배팅 · 승자가 다 가져감 · 승패 기록") ----------
       *  거래처럼 사람을 누르거나(F) → 거래·결투 창에서 '결투 신청' (배팅 골드 = 둘 다 같은 금액, 0 = 친선전)
       *  흐름: A dreq → B 수락 dyes (B 배팅금 먼저 맡김) → A dgo(결투 번호) → 둘 다 결투장(G.room.duel, 채널 'duel-번호')으로 이동
       *        A 왼쪽 · B 오른쪽 → 둘이 서로 보이면 3초 세고 결투 → HP 0 이 된 사람이 dend → 이긴 사람이 배팅금 2배 + 기록(rpg_duels)
       *        결투 중 상대가 나가면(5초 넘게 안 보이면) 이긴 것으로 · 끝나면 3초 뒤 원래 자리로, HP·MP 는 결투 전 그대로
       *  규칙: HP·MP 가득 · 물약 2개까지(v247) · 귀환·주문서 못 씀 · 져도 아이템·경험치 안 잃음 · HP 저절로 안 참 · 시간 제한 없음
       *  피해: 공격하는 쪽이 '맞혔다'(dhit, 방어 전 피해) → 맞은 쪽이 내 방어·속성 방어·보호막으로 줄여서 받고 남은 HP 를 알려 줌(dhp) */
      const DUEL_POT = 2;   // v247 대전에서 쓸 수 있는 물약 수 (체력·마나 합쳐)
      const DCFG = Object.assign({ dmgMul: 0.1, rankMul: 0.1, countSec: 3, waitSec: 15, backSec: 3, goneSec: 5, voidSec: 15, voidPerDay: 3 }, CFG.duel || {});   // v357 voidSec = 계급 대전 시작 뒤 이 초 안에 포기·나가면 무효 · voidPerDay = 하루 무효 포기 횟수
      const DUEL_MSG = ['dreq', 'dyes', 'dno', 'dbusy', 'dgo', 'dhit', 'dhp', 'dend', 'dvoid'];   // v357 dvoid = 계급 대전 15초 안 포기(무효)
      let arenaMap = null;
      function getArena() {
        if (arenaMap) return arenaMap;
        const AW = 30, AH = 17, t = new Uint8Array(AW * AH).fill(2), at = (x, y) => (x < 0 || y < 0 || x >= AW || y >= AH ? 2 : t[y * AW + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < AW && y < AH) t[y * AW + x] = v; };
        // 걸을 수 있는 바닥 (줄마다 칸 범위) — 그림의 용암·가시 철창·바위·화로는 막힘
        [[3, 12, 17], [4, 10, 19], [5, 9, 20], [6, 8, 23], [7, 6, 24], [8, 5, 24], [9, 5, 24], [10, 5, 24], [11, 5, 24], [12, 5, 23], [13, 6, 22], [14, 9, 20]].forEach(([y, a, b]) => { for (let x = a; x <= b; x++) set(x, y, 0); });
        const M = { id: 'duel', kind: 'field', arena: true, region: 8, name: '결투장', rec: 1 };
        const map = { id: 'duel', M, R: D.REGIONS[8], w: AW, h: AH, t, at, set, mid: 9, buildings: [], doors: [], spawns: [], objs: [], water: [], gates: [], glows: [], fx: [], npcs: [], exitL: null, exitR: null, exit: { x0: -9, x1: -9, y: 99 } };
        [[11.6, 3.1], [18.4, 3.1], [12.6, 14.6], [17.4, 14.6]].forEach(([x, y]) => { map.glows.push({ x: x * TS, y: y * TS, r: 90, col: '#FF9A3D' }); map.fx.push({ type: 'flame', x: x * TS, y: y * TS - 6 }); });
        const [gc, gx] = P.mk(AW * TS, AH * TS);
        const paint = () => { const im = img79('duel_arena'); gx.fillStyle = '#2A1410'; gx.fillRect(0, 0, AW * TS, AH * TS); if (im) { gx.imageSmoothingEnabled = true; gx.imageSmoothingQuality = 'high'; gx.drawImage(im, 0, 0, AW * TS, AH * TS); } };
        paint(); if (!img79('duel_arena')) img79('duel_arena', paint);
        map.ground = gc; map.mini = gc; map.pic = true;
        map.startL = { x: 8.5 * TS, y: 9.7 * TS }; map.startR = { x: 21.5 * TS, y: 9.7 * TS };
        return (arenaMap = map);
      }
      img79('duel_arena');   // 미리 불러 둠
      const duelBusy = () => !!(G.trade || G.duel || G.dreq || G.dpend || G.dead || G.hellRun);
      function askDuel(pp, bet) {
        if (!net || !net.joined) return;
        bet = clamp(Math.floor(+bet || 0), 0, 1e9);
        if (duelBusy()) { say('지금은 결투를 신청할 수 없어요', 2); return; }
        if (bet > S.gold) { say('골드가 모자라요', 2); return; }
        G.dreq = { with: pp.cid, nick: pp.nick, bet, t: 0 };
        net.trade({ k: 'dreq', to: pp.cid, bet });
        say(`${pp.nick}님에게 결투를 신청했어요… (배팅 ${fmtN(bet)}G)`, 3);
      }
      function startDuel(id, opp, nick, bet, side) {
        const pp = net.peers.get(opp);
        const origin = { map: S.map, back: G.room ? G.room.back : { x: G.px, y: G.py } };
        S.gold -= bet; save(true);   // 배팅금은 결투장에 들어가며 맡김 (이기면 2배로 돌아옴)
        G.duel = { id, opp, nick, bet, side, st: 'join', t: 0, origin, hp0: S.hp, mp0: S.mp, oppHp: 1, oppLv: pp ? pp.lv : 1, oppUid: pp ? pp.uid : '', gone: 0, hpT: 0, hpLast: 1 };
        G.dreq = null; G.dpend = null;
        if (pane) { pane = null; panel.hidden = true; G.paused = false; }
        const map = getArena(), p = side === 'L' ? map.startL : map.startR;
        G.map = map; G.room = { type: 'duel', duel: true, id, back: origin.back, village: origin.map };
        G.npcs = []; G.onNpc = null; G.mons = []; G.shots = []; G.fxs = []; G.pools = []; G.texts = []; Fx.reset(); G.hpGhost = null; G.pst = null; G.shield = null; G.dash = null;
        G.px = p.x; G.py = p.y; G.fx = side === 'L' ? 1 : -1; G.fy = 0; G.face = side === 'L' ? 1 : -1; G.view = 's'; G.onDoor = null; G.keys = {};
        restat(); S.hp = ST.hp; S.mp = ST.mp;   // 결투는 HP·MP 가득으로
        G.title = { t: 0, text: '⚔ 결투장', sub: `${nick}님과 결투 · 배팅 ${fmtN(bet)}G${bet ? ` (이기면 ${fmtN(bet * 2)}G)` : ' (친선전)'}` };
        net.fast = true; netRoom();
      }
      function duelDummy() {   // 상대를 '몬스터 자리'로 둬서 내 마법·공격이 원래대로 맞게 함 (그림은 사람으로 그림 · 움직임은 상대 위치)
        const pp = net.peers.get(G.duel.opp);
        return { pvp: true, cid: G.duel.opp, x: pp ? pp.x : 0, y: pp ? pp.y : 0, r: 14, spr: { w: 32, h: 56 }, lvl: G.duel.oppLv, mdef: 0, hp: 1, max: 1, dead: false, def: { colors: {} }, name: G.duel.nick, flash: 0, cd: 9, hx: 0, hy: 0 };
      }
      function duelHit(m, base, els, opt) {   // 내가 상대를 맞힘 → 방어 전 피해를 보냄 (상대 게임이 방어를 빼고 받음)
        const D2 = G.duel; if (!D2 || D2.st !== 'fight') return 0;
        if (m.hitCd > 0) return 0; m.hitCd = 0.12;   // 한 번에 여러 갈래가 맞으면 하나만
        let raw = base * rand(0.9, 1.1) * (1 + ((ST.dmg || 0) + uiDmg(true) + gyDmg(true) + bkAtk(true)) / 100);   // v262 의병 ①③ (대전 절반)
        if ((els || []).some(e => ELEM[e].fx === 'heavy')) raw *= 1.2;
        const crit = Math.random() < ST.crit / 100; if (crit) raw *= ST.critD || D.STAT.critDmg;
        raw = Math.max(1, Math.round(raw * (D2.rank ? DCFG.rankMul : DCFG.dmgMul)));   // v263 선생님 12/1: 계급 대전 피해 감소 50% → 75% · v265 → 90% · v266 친선 결투도 90% (dmgMul 0.5 → 0.1)
        const el = (els || []).find(e => ELEM[e]) || '';
        net.trade({ k: 'dhit', to: D2.opp, d: raw, el, lv: S.lv, c: crit ? 1 : 0, x: Math.round(G.px), y: Math.round(G.py) });
        Fx.hit(m.x, m.y - m.spr.h / 2, els, crit); m.flash = 0.12;
        if (crit) { G.shake = Math.max(G.shake, 4); G.hitstop = 0.05; }
        gustTry(m, opt, true);   // v255 돌풍 (대전은 확률 절반)
        if (els && els.length) gyNote(m, opt);   // v272 가야금 음표 (대전: 피해 절반 · 탄금 없음)
        if ((els || []).some(e => ELEM[e].fx === 'holy')) S.hp = Math.min(ST.hp, S.hp + Math.max(1, Math.round(raw * 0.03)));
        return raw;
      }
      function duelLose(why) {   // 내 HP 가 0 → 짐
        const D2 = G.duel; if (!D2 || D2.st === 'end') return;
        S.hp = 0; D2.st = 'end'; D2.t = 0; D2.win = false; D2.why = why || 'ko';
        net.trade({ k: 'dend', to: D2.opp, id: D2.id });
        S.duel = S.duel || { w: 0, l: 0 }; S.duel.l++;
        D2.winner = D2.nick; D2.sub = D2.bet ? `배팅 ${fmtN(D2.bet)}G 를 잃었어요` : '친선전';   // v146
        if (D2.rank) rankEnd(D2, false, D2.why);   // v245 결과 창(drawDuelHud)에 승리자 · 3초 뒤 복귀 안내
        G.title = null;
        G.shake = 8; G.flash = 0.3; markDirty(true);
      }
      function duelWin(why) {
        const D2 = G.duel; if (!D2 || D2.st === 'end') return;
        D2.st = 'end'; D2.t = 0; D2.win = true; D2.why = why;
        S.gold += D2.bet * 2; S.duel = S.duel || { w: 0, l: 0 }; S.duel.w++;
        D2.winner = (Hub.user ? Hub.user.nickname : '나'); D2.sub = (why === 'left' ? `${D2.nick}님이 결투장을 나갔어요` : `${D2.nick}님을 이겼어요`) + (D2.bet ? ` · +${fmtN(D2.bet * 2)}G` : '');   // v146
        G.title = null;
        Fx.levelUp(G.px, G.py); Fx.coins(G.px, G.py - 30, D2.bet ? 12 : 4); G.flash = 0.3;
        save(true); recordDuel(D2, why);
        if (D2.rank) rankEnd(D2, true, why);   // v245
      }
      async function recordDuel(D2, why) {   // 승패 기록 (아직 화면에는 안 보임 · 선생님 11/13 "기록만 해놓자")
        if (!(Hub.mode === 'online' && Hub._sb && Hub.user)) return;
        const row = { duel_id: String(D2.id).slice(0, 40), winner: Hub.user.id, loser: /^[0-9a-f-]{36}$/.test(D2.oppUid || '') ? D2.oppUid : null, winner_nick: String(Hub.user.nickname || '').slice(0, 20), loser_nick: String(D2.nick || '').slice(0, 20), winner_lv: S.lv, loser_lv: D2.oppLv | 0, bet: D2.bet | 0, reason: why === 'left' ? 'left' : 'ko' };
        try { await Hub._sb.from('rpg_duels').insert(row); } catch (e) { /* 표가 아직 없으면 그냥 넘어감 */ }
      }
      function duelBack() {   // 결투장 → 원래 자리 (HP·MP 는 결투 전 그대로)
        const D2 = G.duel; if (!D2) return;
        G.duel = null; net.fast = false;
        const o = D2.origin, M = MAPBY[o.map] ? o.map : S.home;
        enter(M, o.back && MAPBY[o.map] ? { x: o.back.x, y: o.back.y } : 'door', true);
        restat(); S.hp = clamp(D2.hp0, 1, ST.hp); S.mp = clamp(D2.mp0, 0, ST.mp);
        say(D2.res === 'cancel' ? '결투가 취소됐어요' : '원래 자리로 돌아왔어요', 2.4); markDirty(true);
      }
      function duelCancel(msg) {   // 상대가 결투장에 오지 않음 → 맡긴 배팅금 돌려받고 돌아감
        const D2 = G.duel; if (!D2) return; if (D2.rank && !msg) msg = '상대가 결투장에 오지 않아 대전이 취소됐어요 (점수 변화 없음)';
        S.gold += D2.bet; D2.res = 'cancel'; say(msg || '상대가 오지 않아 결투가 취소됐어요', 3); duelBack(); save(true);
      }
      /* ---------- v245 계급 대전 (선생님 11/30 "롤처럼 · 포트리스 계급 · 메뉴 탭에서 대전 → '대결자 찾는 중' → 선수 소개 + 5초 → 결투장") ----------
       *  서버: supabase/rpg_rank_v245.sql (rpg_rank_find 1.5초마다 · rpg_rank_cancel · rpg_rank_end · rpg_rank_me · rpg_rank_top)
       *  체험 모드(Supabase 없음): 같은 브라우저 localStorage 로 같은 규칙 (탭 두 개로 시험)
       *  짝이 정해지면 바로 두 사람만의 채널('rpg-rank-duel-<판>')로 옮겨 상대 아바타를 받고 → 소개 5초 → 결투장(예전 결투 그대로, 배팅 없음) → 결과는 두 사람 모두 서버에 알림(한 번만 계산) */
      const RK = D.RANK;
      const rkLive = () => Hub.mode === 'online' && Hub._sb && Hub.user;
      const rkDemo = {
        load() { try { return JSON.parse(localStorage.getItem('gogo.rpgRankDemo') || '') || { rank: {}, q: {}, match: {} }; } catch (e) { return { rank: {}, q: {}, match: {} }; } },
        put(db) { try { localStorage.setItem('gogo.rpgRankDemo', JSON.stringify(db)); } catch (e) { /* noop */ } },
        rng: w => (w >= 60 ? 1e9 : 50 + 20 * w),
        find(nick) {
          const db = this.load(), now = Date.now(), uid = Hub.user.id;
          Object.keys(db.q).forEach(k => { const q = db.q[k]; if ((!q.match && q.seen < now - 8000) || q.seen < now - 60000) delete db.q[k]; });
          let me = db.q[uid];
          if (me && me.match) { const m = db.match[me.match]; delete db.q[uid]; this.put(db); return m ? { match: m.id, side: me.side, ranked: m.ranked, opp: { uid: m.a, nick: m.a_nick, lv: m.a_lv, pts: m.a_pts } } : { wait: true, waited: 0, range: 50, n: 0 }; }
          const rk = S.lv >= RK.minLv, pts = (db.rank[uid] || {}).pts || 0;
          if (!me) me = db.q[uid] = { uid, since: now };
          Object.assign(me, { nick: String(nick || '').slice(0, 20), lv: S.lv, pts, ranked: rk, seen: now });
          const w = (now - me.since) / 1000, r = this.rng(w);
          const day0 = new Date(now + 9 * 3600e3).setUTCHours(0, 0, 0, 0) - 9 * 3600e3, met = o2 => Object.values(db.match).filter(m => m.at >= day0 && ((m.a === uid && m.b === o2) || (m.a === o2 && m.b === uid))).length;   // v249 같은 상대는 하루(한국 시간) 5번까지
          const cands = Object.values(db.q).filter(q => q.uid !== uid && !q.match && q.ranked === rk && q.seen > now - 6000 && met(q.uid) < RK.perDay && Math.abs(q.pts - pts) <= Math.max(r, this.rng((now - q.since) / 1000)))
            .sort((a, b) => Math.abs(a.pts - pts) - Math.abs(b.pts - pts) || a.since - b.since);
          if (!cands.length) { this.put(db); return { wait: true, waited: Math.round(w), range: w >= 60 ? -1 : Math.round(r), n: Object.values(db.q).filter(q => q.ranked === rk && !q.match && q.seen > now - 6000).length }; }
          const o = cands[0], id = 'r' + now.toString(36) + Math.random().toString(36).slice(2, 6);
          db.match[id] = { id, ranked: rk, a: uid, b: o.uid, a_nick: me.nick, b_nick: o.nick, a_lv: me.lv, b_lv: o.lv, a_pts: pts, b_pts: o.pts, winner: null, a_delta: 0, b_delta: 0, at: now };
          o.match = id; o.side = 'R'; delete db.q[uid]; this.put(db);
          return { match: id, side: 'L', ranked: rk, opp: { uid: o.uid, nick: o.nick, lv: o.lv, pts: o.pts } };
        },
        cancel() { const db = this.load(), me = db.q[Hub.user.id]; if (me && me.match) return { ok: false, match: me.match }; delete db.q[Hub.user.id]; this.put(db); return { ok: true }; },
        end(id, win, why) {
          const db = this.load(), uid = Hub.user.id, m = db.match[id]; if (!m) throw new Error('없는 판');
          if (!m.winner) {
            const W2 = win ? uid : (uid === m.a ? m.b : m.a), L2 = W2 === m.a ? m.b : m.a, wn = W2 === m.a ? m.a_nick : m.b_nick, ln = W2 === m.a ? m.b_nick : m.a_nick;
            let g = 0, l = 0;
            if (m.ranked) {
              const rw = db.rank[W2] || (db.rank[W2] = { pts: 0, w: 0, l: 0, upd: 0 }), rl = db.rank[L2] || (db.rank[L2] = { pts: 0, w: 0, l: 0, upd: 0 });
              const e = 1 / (1 + Math.pow(10, (rl.pts - rw.pts) / 400)); g = Math.max(2, Math.round(40 * (1 - e))); l = Math.min(rl.pts, g);
              rw.pts += g; rw.w++; rw.nick = wn; rw.upd = Date.now(); rl.pts -= l; rl.l++; rl.nick = ln; rl.upd = Date.now();
            }
            m.winner = W2; m.a_delta = W2 === m.a ? g : -l; m.b_delta = W2 === m.b ? g : -l; m.reason = why || 'ko'; this.put(db);
          }
          return { ranked: m.ranked, win: m.winner === uid, delta: uid === m.a ? m.a_delta : m.b_delta, pts: (db.rank[uid] || {}).pts || 0 };
        },
        me() { const db = this.load(), r = db.rank[Hub.user.id]; if (!r) return { pts: 0, w: 0, l: 0, pos: 0 }; const pos = r.pts >= RK.crownMin ? Object.values(db.rank).filter(o => o.pts > r.pts || (o.pts === r.pts && o.upd < r.upd)).length + 1 : 0; return { pts: r.pts, w: r.w, l: r.l, pos }; },
        top(n) { const db = this.load(); return Object.entries(db.rank).filter(([k, r]) => r.w + r.l > 0).map(([k, r]) => ({ user_id: k, nick: r.nick || '', pts: r.pts, w: r.w, l: r.l })).sort((a, b) => b.pts - a.pts || a.upd - b.upd).slice(0, n); }
      };
      const rkSqlErr = e => /rpg_rank|schema cache|does not exist/i.test(String(e && e.message || e));
      const rkApi = {
        async find(nick) { if (!rkLive()) return rkDemo.find(nick); const { data, error } = await Hub._sb.rpc('rpg_rank_find', { p_nick: nick }); if (error) throw error; return data; },
        async cancel() { if (!rkLive()) return rkDemo.cancel(); const { data, error } = await Hub._sb.rpc('rpg_rank_cancel'); if (error) throw error; return data; },
        async end(id, win, why) { if (!rkLive()) return rkDemo.end(id, win, why); const { data, error } = await Hub._sb.rpc('rpg_rank_end', { p_match: id, p_win: !!win, p_reason: why || 'ko' }); if (error) throw error; return data; },
        async me() { if (!rkLive()) return rkDemo.me(); const { data, error } = await Hub._sb.rpc('rpg_rank_me'); if (error) throw error; return data; },
        async top(n) { if (!rkLive()) return rkDemo.top(n); const { data, error } = await Hub._sb.rpc('rpg_rank_top', { p_n: n }); if (error) throw error; return data || []; }
      };
      G.rk = { pts: 0, w: 0, l: 0, pos: 0, tier: 0 };
      async function rankLoad() {
        if (!Hub.user || G.rkReq) return; G.rkReq = true;
        try { const r = await rkApi.me(); G.rk = { pts: +r.pts || 0, w: +r.w || 0, l: +r.l || 0, pos: +r.pos || 0, tier: RK.of(r.pts, +r.pos || 0) }; G.rkOk = true; net && net.joined && net.ch && net.ch.track && (net.lastKey = ''); }
        catch (e) { G.rkOk = false; if (rkSqlErr(e)) G.rkSql = true; }
        G.rkReq = false; G.rkLoaded = true; if (pane === 'rank' || pane === 'stat') renderPanel();
      }
      async function rankTopLoad() { try { G.rkTop = await rkApi.top(10); } catch (e) { G.rkTop = []; if (rkSqlErr(e)) G.rkSql = true; } if (pane === 'rank') renderPanel(); }
      const rkName = i => RK.tiers[Math.max(0, Math.min(8, i | 0))].name;
      const rkSrc = i => 'games/action/rpg/img/v79/' + RK.img(i) + '.png?v=245';
      function rankStart() {
        if (!Hub.user) { say('로그인해야 계급 대전을 할 수 있어요', 2.4); return; }
        if (!net || !net.joined) { say('서버에 들어가야 계급 대전을 할 수 있어요 (메뉴 → 서버)', 2.6); return; }
        if (G.party) { say('파티 중에는 계급 대전 찾기를 할 수 없어요. 먼저 파티에서 나와 주세요 (메뉴 → 파티)', 3.5); return; }   // v372 선생님 12/16
        if (G.rkSql) { say('계급 대전 준비가 아직 안 됐어요 (관리자: rpg_rank_v245.sql)', 3); return; }
        if (G.duel || G.trade || G.dead || G.hellRun || G.rintro) { say('지금은 대전을 찾을 수 없어요', 2); return; }
        G.rq = { t: 0, poll: 9, busy: false, waited: 0, range: 50, n: 0 };
        if (pane) closePanel(); G.menuOpen = false;   // v263 선생님 12/1: 누르면 바로 게임 화면으로 — 찾는 동안 사냥·마을 다니기 (위에 '대결자 찾는 중 O초' · 잡히면 바로 선수 소개)
        say('대결자를 찾기 시작했어요 · 찾는 동안 자유롭게 다녀도 돼요', 2.6);
      }
      async function rankStop(quiet) {
        if (!G.rq) return; G.rq = null; if (pane === 'rank') renderPanel();
        try { const r = await rkApi.cancel(); if (r && r.match) { const m = await rkApi.find(Hub.user.nickname); if (m && m.match) rankMatched(m); return; } } catch (e) { /* noop */ }
        if (!quiet) say('대결자 찾기를 그만뒀어요', 2);
      }
      function rankMatched(r) {
        if (G.duel || G.rintro) return;
        G.rq = null; if (pane) closePanel(); G.menuOpen = false; G.keys = {}; G.btnDown = {}; G.joy = null;
        G.rintro = { t: 0, match: String(r.match), side: r.side === 'R' ? 'R' : 'L', ranked: !!r.ranked, opp: { uid: String((r.opp || {}).uid || ''), nick: String((r.opp || {}).nick || '상대').slice(0, 20), lv: +(r.opp || {}).lv || 1, pts: +(r.opp || {}).pts || 0 } };
        if (net && net.joined) net.setRoom('duel-' + G.rintro.match);   // 두 사람만의 채널로 먼저 옮김 (상대 아바타·계급을 받아 소개 화면에)
      }
      const rkPeer = uid => { let f = null; if (net) net.peers.forEach(p => { if (!f && uid && p.uid === uid) f = p; }); if (!f && net && net.peers.size === 1) net.peers.forEach(p => { f = p; }); return f; };
      function rankGo() {
        const I = G.rintro; if (!I) return; G.rintro = null;
        const pp = rkPeer(I.opp.uid);
        startDuel(I.match, pp ? pp.cid : null, I.opp.nick, 0, I.side);
        const D2 = G.duel; if (!D2) return;
        D2.rank = { match: I.match, ranked: I.ranked, oppPts: I.opp.pts, before: G.rk.tier, beforePts: G.rk.pts }; D2.oppUid = I.opp.uid; D2.oppLv = I.opp.lv;
        G.title = { t: 0, text: '⚔ 계급 대전', sub: I.ranked ? `이기면 점수를 얻어요 · ${I.opp.nick}님 ${I.opp.pts}점` : '연습 대전 (레벨 100부터 점수가 걸려요)' };
      }
      async function rankEnd(D2, win, why) {
        const R = D2.rank; if (!R || R.sent) return; R.sent = true;
        D2.sub = '결과를 기록하는 중…';
        try {
          const r = await rkApi.end(R.match, win, why);
          const before = R.before; G.rkReq = false; await rankLoad(); const after = G.rk.tier;
          if (!r.ranked) D2.sub = '연습 대전 · 레벨 100부터 점수가 걸려요';
          else { const dl = Math.abs(+r.delta || 0); D2.sub = (win ? `+${dl}점 → ${G.rk.pts}점` : dl ? `−${dl}점 → ${G.rk.pts}점` : `패배 · 0점이라 더 내려가지 않아요`) + (after > before ? ` · ${rkName(before)} → ${rkName(after)} 승급!` : after < before ? ` · ${rkName(after)}(으)로 내려갔어요` : ` · ${rkName(after)}`); D2.rkUp = after > before; }
        } catch (e) { D2.sub = rkSqlErr(e) ? '점수 기록 준비가 아직 안 됐어요' : '점수를 기록하지 못했어요 (잠시 뒤 다시 확인)'; }
      }
      function rankTick(dt) {
        if (!G.rkLoaded && !G.rkReq && Hub.user) rankLoad();
        const Q = G.rq;
        if (Q) {
          Q.t += dt; Q.poll += dt;
          if (G.duel || G.dead || G.trade || !net || !net.joined) { rankStop(true); }
          else if (Q.poll >= RK.pollSec && !Q.busy) {
            Q.poll = 0; Q.busy = true;
            rkApi.find(Hub.user.nickname).then(r => {
              Q.busy = false; if (!r) return;
              if (r.match) { rankMatched(r); return; }
              if (G.rq === Q) { Q.waited = +r.waited || 0; Q.range = +r.range; Q.n = +r.n || 0; }
            }).catch(e => { Q.busy = false; if (rkSqlErr(e)) { G.rkSql = true; G.rq = null; say('계급 대전 준비가 아직 안 됐어요 (관리자: rpg_rank_v245.sql)', 3); } });
          }
          if (pane === 'rank' && (Q.rt = (Q.rt || 0) + dt) > 1) { Q.rt = 0; renderPanel(); }
        }
        const I = G.rintro;
        if (I) { I.t += dt; if (I.t >= RK.introSec) rankGo(); }
      }
      const rkSecTxt = t => { const n = Math.floor(t); return n < 60 ? `${n}초` : `${Math.floor(n / 60)}분 ${n % 60}초`; };   // v263 '대결자 찾는 중 O초'
      function rkIcon(c, tier, x, y, s) { const im = img79(RK.img(tier)); if (im) c.drawImage(im, Math.round(x), Math.round(y), s, s); return !!im; }
      function drawRankHud(c) {   // 찾는 중 띠 (화면 위 가운데)
        const Q = G.rq; if (!Q || G.rintro) return;
        const m = Math.floor(Q.t / 60), sec = Math.floor(Q.t % 60), txt = `⚔ 대결자 찾는 중 ${rkSecTxt(Q.t)}`, sub = (Q.range < 0 ? '아무나와 만나요' : `내 점수 ±${Q.range}점 · 기다리는 사람 ${Math.max(0, Q.n - 1)}명`) + ' · 그만: 메뉴 → 대전';   // v263 'O초'
        c.save(); const w = 360, x = W / 2 - w / 2, y = 52, pul = 0.5 + 0.5 * Math.sin(performance.now() / 260);
        c.fillStyle = 'rgba(10,14,36,.86)'; rr(c, x, y, w, 50, 12); c.fill(); c.lineWidth = 2; c.strokeStyle = `rgba(255,210,63,${0.5 + 0.5 * pul})`; rr(c, x, y, w, 50, 12); c.stroke();
        rkIcon(c, G.rk.tier, x + 10, y + 9, 32);
        c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = '17px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFD23F'; c.fillText(txt, x + 50, y + 18);
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#9AE6FF'; c.fillText(sub, x + 50, y + 36); c.restore();
      }
      function drawRankIntro(c) {   // 선수 소개 + 5초 (화면 맨 위에)
        const I = G.rintro; if (!I) return;
        const t = I.t, left = Math.max(1, Math.ceil(RK.introSec - t)), ap = Math.min(1, t / 0.5);
        const pp = rkPeer(I.opp.uid), meAv = Hub.user ? Hub.user.avatar : AV.normalize({});
        const me = { nick: Hub.user ? Hub.user.nickname : '나', lv: S.lv, pts: G.rk.pts, tier: G.rk.tier, img: avatarSprite(meAv, S.eq, S.hide, 0, 'f') };
        const op = { nick: I.opp.nick, lv: I.opp.lv, pts: I.opp.pts, tier: pp && (pp.rk | 0) >= 0 ? (pp.rk | 0) : RK.of(I.opp.pts, 0), img: pp && pp.av ? avatarSprite(AV.normalize(pp.av), pp.eq || {}, pp.hide, 0, 'f') : null };
        const Lp = I.side === 'L' ? me : op, Rp = I.side === 'L' ? op : me;
        c.save();
        const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#1A3A8A'); g.addColorStop(0.5, '#0A0E24'); g.addColorStop(1, '#8A1A2A'); c.globalAlpha = 0.94 * ap; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
        c.strokeStyle = 'rgba(255,210,63,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2 + 40, 0); c.lineTo(W / 2 - 40, H); c.stroke();
        const side = (P2, cx, dir, mine) => {
          const slide = (1 - ap) * 200 * dir, x = cx + slide;
          c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, H * 0.7, 90, 18, 0, 0, Math.PI * 2); c.fill();
          if (P2.img && P2.img.width) { const k = 230 / P2.img.height, w = P2.img.width * k; c.imageSmoothingEnabled = false; c.save(); c.translate(x, 0); if (dir > 0) c.scale(-1, 1); c.drawImage(P2.img, -w / 2, H * 0.7 - 230 + 6, w, 230); c.restore(); c.imageSmoothingEnabled = true; }
          else { c.font = '120px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.4)'; c.fillText('?', x, H * 0.5); }
          rkIcon(c, P2.tier, x - 30, H * 0.74, 60);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#0A0E24';
          c.font = '26px "Jua", "Malgun Gothic", sans-serif'; c.strokeText(P2.nick, x, H * 0.74 + 82); c.fillStyle = mine ? '#FFE45C' : '#FFFFFF'; c.fillText(P2.nick, x, H * 0.74 + 82);
          c.font = '15px "Jua", "Malgun Gothic", sans-serif'; const s2 = `${rkName(P2.tier)} · ${P2.pts}점 · Lv.${P2.lv}${mine ? ' (나)' : ''}`; c.lineWidth = 4; c.strokeText(s2, x, H * 0.74 + 108); c.fillStyle = '#9AE6FF'; c.fillText(s2, x, H * 0.74 + 108);
        };
        side(Lp, W * 0.24, -1, Lp === me); side(Rp, W * 0.76, 1, Rp === me);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#0A0E24';
        c.font = '22px "Jua", "Malgun Gothic", sans-serif'; const hd = I.ranked ? '⚔ 계급 대전' : '⚔ 연습 대전 (점수 없음)'; c.strokeText(hd, W / 2, 46); c.fillStyle = '#FFD23F'; c.fillText(hd, W / 2, 46);
        c.font = '40px "Jua", "Malgun Gothic", sans-serif'; c.strokeText('VS', W / 2, H * 0.34); c.fillStyle = '#FFFFFF'; c.fillText('VS', W / 2, H * 0.34);
        const f = 1 - (t % 1), sz = 110 + 50 * f;
        c.font = `${Math.round(sz)}px "Jua", "Malgun Gothic", sans-serif`; c.lineWidth = 10; c.strokeText(String(left), W / 2, H * 0.56); c.fillStyle = '#FFD23F'; c.fillText(String(left), W / 2, H * 0.56);
        c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeText('곧 결투장으로 이동해요', W / 2, H * 0.56 + 92); c.fillStyle = '#FFFFFF'; c.fillText('곧 결투장으로 이동해요', W / 2, H * 0.56 + 92);
        c.restore();
      }
      function rankCard(small) {   // 스탯 창 오른쪽 · 계급 대전 창 위 (계급·점수·전적)
        const R = G.rk, n = R.w + R.l, rate = n ? Math.round(R.w / n * 100) : 0, nx = RK.next(R.pts), cur = RK.tiers[Math.min(6, R.tier)];
        const pct = nx ? Math.max(0, Math.min(100, (R.pts - cur.min) / (nx.min - cur.min) * 100)) : 100;
        return `<section class="rg-rkcard${small ? ' sm' : ''}"><b class="tt">계급</b><img src="${rkSrc(R.tier)}" alt="${rkName(R.tier)}"><b class="nm" style="color:${RK.tiers[R.tier].col}">${rkName(R.tier)}</b><span class="pt">${fmtN(R.pts)}점${R.pos ? ` · ${R.pos}위` : ''}</span>`
          + `<div class="rg-rkbar"><i style="width:${pct.toFixed(0)}%"></i></div><small>${nx ? `${nx.name}까지 ${fmtN(nx.min - R.pts)}점` : R.tier >= 7 ? '왕관 — 금메달 중 순위 1~3위' : '금메달 중 1~3위면 왕관!'}</small>`
          + `<div class="rg-rkrec"><b>전적</b><span>${n}전 <em class="w">${R.w}승</em> <em class="l">${R.l}패</em></span><span>승률 <b>${rate}%</b></span></div>${S.lv < RK.minLv ? `<small class="lo">레벨 ${RK.minLv}부터 점수가 걸린 계급 대전 (지금은 연습 대전)</small>` : ''}${small ? '' : `<label class="rg-check rg-rkoff"><input type="checkbox" data-rkoff ${S.rkOff ? 'checked' : ''}> 계급 표시 끄기</label><small>${S.rkOff ? '이름 앞 계급 그림을 숨겼어요 (다른 사람에게도 안 보여요)' : '게임 화면 아이디 앞에 계급 그림이 보여요'}</small>`}</section>`;
      }
      /* ---------- v357 선생님 12/15: 계급 대전 '경기 포기하기' (skillcom RPG 만) ----------
       *  화면 위 체력 막대 바로 밑 버튼 → 한 번 더 눌러야 포기(실수 막기, 3초 안)
       *  싸움 시작 뒤 15초(DCFG.voidSec) 안 = 무효: 두 사람 점수·승패 그대로 (rpg_rank_end 를 부르지 않음 → 판은 winner 없이 남음)
       *  15초 뒤 = 포기한 사람 패배 · 상대 승리 (예전 '상대가 나가면 내 승리'와 같음)
       *  무효 포기는 하루(한국 시간) 3번까지 · 4번째부터는 15초 안이라도 패배 · 상대가 15초 안에 나가 버려도(창 닫기 등) 무효 */
      const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const rkVoidLeft = () => { const v = S.rkVoid && S.rkVoid.d === kstDay() ? S.rkVoid.n | 0 : 0; return Math.max(0, DCFG.voidPerDay - v); };
      const rkFightSec = D2 => (D2.st === 'fight' ? D2.t : 0);
      const rkCanVoid = D2 => D2.st === 'count' || (D2.st === 'fight' && D2.t < DCFG.voidSec);
      function duelVoid(sub) {   // 무효로 끝냄 (점수 기록 안 함)
        const D2 = G.duel; if (!D2 || D2.st === 'end') return;
        D2.st = 'end'; D2.t = 0; D2.win = false; D2.void = true; D2.why = 'void'; D2.sub = sub; G.title = null; G.ffAsk = 0;
        if (D2.rank) D2.rank.sent = true;   // 혹시 늦게 온 결과로 점수가 바뀌지 않게
        markDirty(true);
      }
      function rankForfeit() {
        const D2 = G.duel; if (!D2 || !D2.rank || (D2.st !== 'fight' && D2.st !== 'count')) return;
        if (!(G.ffAsk > 0)) { G.ffAsk = 3; say(rkCanVoid(D2) && rkVoidLeft() > 0 ? '한 번 더 누르면 포기해요 · 지금은 무효(점수 변화 없음)' : '한 번 더 누르면 포기해요 · 지금 포기하면 패배예요', 2.6); return; }
        G.ffAsk = 0;
        if (rkCanVoid(D2) && rkVoidLeft() > 0) {
          const td = kstDay(); if (!S.rkVoid || S.rkVoid.d !== td) S.rkVoid = { d: td, n: 0 }; S.rkVoid.n++;
          if (net && D2.opp) { const msg = { k: 'dvoid', to: D2.opp, id: D2.id }; net.trade(msg); setTimeout(() => { try { net.trade(msg); } catch (e) { /* noop */ } }, 400); }
          duelVoid(`${DCFG.voidSec}초 안에 포기 · 점수 변화 없음 · 오늘 무효 포기 ${rkVoidLeft()}번 남음`);
          save(true); return;
        }
        if (rkCanVoid(D2)) say(`오늘 무효 포기 ${DCFG.voidPerDay}번을 다 써서 패배로 기록돼요`, 3.4);
        duelLose('ff');
      }
      function drawForfeitBtn(c) {   // 체력 막대 바로 밑 가운데
        const D2 = G.duel; G.ffBtn = null; if (!D2 || !D2.rank || (D2.st !== 'fight' && D2.st !== 'count')) return;
        const bw = 150, bh = 28, x = W / 2 - bw / 2, y = 86 + 52, can = rkCanVoid(D2) && rkVoidLeft() > 0, ask = G.ffAsk > 0;
        c.save(); c.fillStyle = ask ? 'rgba(200,40,50,.95)' : 'rgba(120,20,30,.88)'; rr(c, x, y, bw, bh, 8); c.fill(); c.lineWidth = 2; c.strokeStyle = ask ? '#FFD23F' : '#FF8A8E'; rr(c, x, y, bw, bh, 8); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFFFFF'; c.fillText(ask ? '한 번 더 누르면 포기' : '🏳 경기 포기하기', W / 2, y + bh / 2 + 1);
        const tip = can ? `지금 포기하면 무효 (${Math.max(1, Math.ceil(DCFG.voidSec - rkFightSec(D2)))}초)` : '지금 포기하면 패배';
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText(tip, W / 2, y + bh + 11); c.fillStyle = can ? '#9AE6FF' : '#FF8A8E'; c.fillText(tip, W / 2, y + bh + 11);
        c.restore(); G.ffBtn = { x, y, w: bw, h: bh };
      }
      function duelTick(dt) {
        if (G.ffAsk > 0) G.ffAsk = Math.max(0, G.ffAsk - dt);
        if (G.dreq && (G.dreq.t += dt) > 30) { G.dreq = null; }   // 답이 없으면 신청 취소
        if (G.dpend && (G.dpend.t += dt) > 10) { S.gold += G.dpend.bet; G.dpend = null; say('결투가 시작되지 않아 배팅금을 돌려받았어요', 2.6); }
        const D2 = G.duel; if (!D2) return;
        D2.t += dt;
        if (!D2.opp && D2.rank && net) { const f = rkPeer(D2.oppUid); if (f) D2.opp = f.cid; }   // v245 계급 대전: 상대를 계정으로 찾음
        const pp = net && D2.opp ? net.peers.get(D2.opp) : null;
        if (D2.st === 'join') {
          if (pp) { D2.st = 'count'; D2.t = 0; G.title = null; D2.oppLv = pp.lv; if (pp.uid) D2.oppUid = pp.uid; G.mons = [duelDummy()]; }
          else if (D2.t > DCFG.waitSec) duelCancel();
          return;
        }
        if (D2.st === 'count' || D2.st === 'fight') {
          if (!pp) { if ((D2.gone += dt) > DCFG.goneSec) { if (D2.rank && (D2.st === 'count' || D2.t - D2.gone < DCFG.voidSec)) duelVoid(`${D2.nick}님이 ${DCFG.voidSec}초 안에 나감 · 점수 변화 없음`); else duelWin('left'); } }   // v357 15초 안에 나가면 무효
          else { D2.gone = 0; const m = G.mons[0]; if (m && m.pvp) { m.x = pp.x; m.y = pp.y; m.hitCd = Math.max(0, (m.hitCd || 0) - dt); m.flash -= dt; } }
        }
        if (D2.st === 'count' && D2.t >= (D2.rank ? 1 : DCFG.countSec)) { D2.st = 'fight'; D2.t = 0; G.title = { t: 1.6, text: '결투 시작!', sub: '' }; G.shake = 5; }
        if (D2.st === 'fight' && (D2.hpT += dt) > 0.5) {   // 회복 마법 등으로 HP 가 바뀌면 알려 줌
          D2.hpT = 0; const r = S.hp / ST.hp; if (Math.abs(r - D2.hpLast) > 0.01) { D2.hpLast = r; net.trade({ k: 'dhp', to: D2.opp, hp: +r.toFixed(3) }); }
        }
        if (D2.st === 'end' && D2.t >= (D2.rank ? 6 : DCFG.backSec)) duelBack();   // v245 계급 대전은 결과를 6초 보여 줌
      }
      function onDuel(m, p) {
        const nick = p.nick || '상대';
        if (m.k === 'dreq') {
          { net.trade({ k: 'dbusy', to: m.cid }); return; }   // v245 선생님 11/30: 사람을 눌러 하는 배팅 결투는 없앰 (대전은 메뉴 → 계급 대전)
          openPanel('duelIn', { cid: m.cid, nick, lv: p.lv, bet: clamp(Math.floor(+m.bet || 0), 0, 1e9) }); return;
        }
        if (m.k === 'dno' || m.k === 'dbusy') {
          if (G.dreq && G.dreq.with === m.cid) { say(m.k === 'dbusy' ? `${nick}님은 지금 다른 일을 하고 있어요` : `${nick}님이 결투를 거절했어요`, 2.6); G.dreq = null; }
          if (G.dpend && G.dpend.with === m.cid) { S.gold += G.dpend.bet; G.dpend = null; say(`${nick}님이 결투를 취소했어요 (배팅금은 돌려받았어요)`, 2.6); }
          return;
        }
        if (m.k === 'dyes') {   // 신청한 내가 받음 → 결투 번호를 정해서 함께 출발
          const R = G.dreq; if (!R || R.with !== m.cid) return;
          if (S.gold < R.bet || G.dead) { net.trade({ k: 'dno', to: m.cid }); G.dreq = null; say('골드가 모자라 결투가 취소됐어요', 2.6); return; }
          const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          net.trade({ k: 'dgo', to: m.cid, id, bet: R.bet });
          startDuel(id, m.cid, R.nick || nick, R.bet, 'L'); return;
        }
        if (m.k === 'dgo') {
          const Q = G.dpend; if (!Q || Q.with !== m.cid || +m.bet !== Q.bet || !/^[a-z0-9]{4,40}$/.test(String(m.id))) return;
          S.gold += Q.bet;   // 맡긴 것을 풀고 startDuel 에서 다시 맡김
          startDuel(String(m.id), m.cid, Q.nick || nick, Q.bet, 'R'); return;
        }
        const D2 = G.duel; if (!D2 || D2.opp !== m.cid) return;
        if (m.k === 'dhit' && D2.st === 'fight') {
          const el = ELEM[m.el] ? m.el : null, raw = clamp(+m.d || 0, 0, 1e7);
          const d = hitPlayer(raw, clamp(+m.lv || 1, 1, 200), el, { x: +m.x || G.px, y: +m.y || G.py, pvp: 1 });
          if (d && G.duel && G.duel.st === 'fight') { D2.hpLast = S.hp / ST.hp; net.trade({ k: 'dhp', to: D2.opp, hp: +D2.hpLast.toFixed(3), d, c: m.c ? 1 : 0 }); }
          return;
        }
        if (m.k === 'dhp') {
          D2.oppHp = clamp(+m.hp || 0, 0, 1);
          const mm = G.mons[0]; if (m.d && mm && mm.pvp) G.texts.push({ x: mm.x + rand(-8, 8), y: mm.y - 62, text: (m.c ? '치명! ' : '') + m.d, color: m.c ? '#FFD23F' : '#FFFFFF', t: 0, big: !!m.c, dmg: true });
          return;
        }
        if (m.k === 'dend' && (D2.st === 'fight' || D2.st === 'count')) { D2.oppHp = 0; duelWin('ko'); }
        if (m.k === 'dvoid' && D2.rank && String(m.id) === String(D2.id) && rkCanVoid(D2)) duelVoid(`${D2.nick}님이 ${DCFG.voidSec}초 안에 포기 · 점수 변화 없음`);   // v357 (15초가 지난 뒤 온 무효는 받지 않음)
      }
      function drawDuelHud(c) {   // 결투 중: 위 가운데 두 사람 HP 막대 · 3초 세기
        G.ffBtn = null; const D2 = G.duel; if (!D2) return;
        const me = S.hp / ST.hp, bw = 170, y = 86;
        const bar2 = (x, r, name, col, right) => {
          c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(x - 4, y - 4, bw + 8, 34);
          c.fillStyle = '#3A1418'; c.fillRect(x, y + 12, bw, 12);
          c.fillStyle = col; const w = Math.round(bw * clamp(r, 0, 1)); c.fillRect(right ? x + bw - w : x, y + 12, w, 12);
          c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = right ? 'right' : 'left'; c.fillStyle = '#FFFFFF'; c.fillText(name, right ? x + bw : x, y + 8);
        };
        const L = D2.side === 'L', myName = (Hub.user ? Hub.user.nickname : '나') + ' (나)';
        bar2(W / 2 - bw - 40, L ? me : D2.oppHp, L ? myName : D2.nick, L ? '#3DDC84' : '#FF5A5F', false);
        bar2(W / 2 + 40, L ? D2.oppHp : me, L ? D2.nick : myName, L ? '#FF5A5F' : '#3DDC84', true);
        c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText('VS', W / 2, y + 22); c.fillStyle = '#FFD23F'; c.fillText('VS', W / 2, y + 22);
        if (D2.st === 'fight' || D2.st === 'count') { const lf = Math.max(0, DUEL_POT - (D2.pot || 0)), pt = `물약 ${lf}/${DUEL_POT}`; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText(pt, W / 2, y + 44); c.fillStyle = lf ? '#9AE6FF' : '#FF8A8E'; c.fillText(pt, W / 2, y + 44); }   // v247 남은 물약
        if (D2.bet) { c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.strokeText(`배팅 ${fmtN(D2.bet)}G × 2`, W / 2, y + 44); c.fillStyle = '#FFE9A8'; c.fillText(`배팅 ${fmtN(D2.bet)}G × 2`, W / 2, y + 44); }
        if (D2.st === 'end') {   // v146 결투 결과: 승리자 · 3초 뒤 원래 자리로 (선생님 11/14)
          const left = Math.max(1, Math.ceil((D2.rank ? 6 : DCFG.backSec) - D2.t)), bw2 = Math.min(W - 40, 440), bh2 = 150, bx = W / 2 - bw2 / 2, by = H * 0.36 - bh2 / 2;
          c.save(); c.fillStyle = 'rgba(10,14,36,.45)'; c.fillRect(0, 0, W, H);
          panelBox(c, bx, by, bw2, bh2, 10);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#0A0E24';
          c.font = '34px "Jua", "Malgun Gothic", sans-serif'; const head = D2.void ? '무효' : D2.win ? '🏆 승리!' : '패배…';   // v357 무효
          c.strokeText(head, W / 2, by + 30); c.fillStyle = D2.void ? '#CFE2FF' : D2.win ? '#FFD23F' : '#FF8A8E'; c.fillText(head, W / 2, by + 30);
          c.font = '20px "Jua", "Malgun Gothic", sans-serif'; const wl = D2.void ? '이번 판은 기록되지 않아요' : `승리자 : ${D2.winner || ''}`;
          c.strokeText(wl, W / 2, by + 66); c.fillStyle = '#FFFFFF'; c.fillText(wl, W / 2, by + 66);
          c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeText(D2.sub || '', W / 2, by + 92); c.fillStyle = '#FFE9A8'; c.fillText(D2.sub || '', W / 2, by + 92);
          c.font = '16px "Jua", "Malgun Gothic", sans-serif'; const bk = `${left}초 뒤 원래 자리로 돌아가요`;
          c.strokeText(bk, W / 2, by + 122); c.fillStyle = '#9AE6FF'; c.fillText(bk, W / 2, by + 122);
          c.restore(); return;
        }
        drawForfeitBtn(c);   // v357
        let big = null;
        if (D2.st === 'join') big = '상대를 기다리는 중…';
        else if (D2.st === 'count') big = D2.rank ? '싸워라!' : String(Math.max(1, Math.ceil(DCFG.countSec - D2.t)));
        if (big) {
          c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = (D2.st === 'count' ? (D2.rank ? '64px' : '96px') : '30px') + ' "Jua", "Malgun Gothic", sans-serif';
          c.lineWidth = 8; c.strokeStyle = '#0A0E24'; c.strokeText(big, W / 2, H * 0.36); c.fillStyle = D2.st === 'count' ? '#FFD23F' : '#FFFFFF'; c.fillText(big, W / 2, H * 0.36); c.restore();
        }
      }
      // 화면 좌표(캔버스) → 그 자리에 있는 다른 플레이어
      /* ---------- v372 파티 사냥 (선생님 12/15 21:32 · 12/16 09:32 · 작업지시서 9장) ----------
       *  최대 2명(방장 + 파티원) · 같은 서버끼리만 · 누구나 만들 수 있음 · 방장 = 추방 · 파티원 = 탈퇴
       *  맺는 법: ① 상대 캐릭터를 눌러 '파티 맺기' ② 메뉴 → 파티 → 파티 찾기(모집 중인 파티 목록 → 신청 → 방장이 수락)
       *  화면 왼쪽(내 체력 창 아래)에 파티원 이름·레벨·체력·마나·있는 곳
       *  같은 지도에 있으면 출구는 두 사람이 다 와야 넘어감: 먼저 온 사람 "잠시만 파티원을 기다려주세요" · 다른 사람 "파티원이 동쪽에서 기다리고 있어요"
       *    둘이 서로 다른 출구에 서 있으면 먼저 도착한 쪽 출구로 둘 다 넘어감 · 파티원이 쓰러져 있으면 기다리지 않음
       *  연결이 끊기면 20초 기다림 (선생님 12/16) → 돌아오지 않으면 파티에서 빠짐 (새로고침은 같은 파티로 다시 들어감: sessionStorage)
       *  ※ 몬스터 같이 보기·경험치 나누기·드롭·부활·던전은 다음 단계 */
      const PT = Object.assign({ goneSec: 20, invCd: 60, trackSec: 0.6, recruit: true, lvGap: 30 }, CFG.party || {});   // lvGap: 선생님 12/16 10:57 레벨 차이 최대 30
      const ptGapOk = lv => Math.abs((+lv || 1) - S.lv) <= PT.lvGap;
      const PT_MSG = ['pinv', 'pyes', 'pno', 'pbusy', 'pfull', 'pgap'];
      const SIDE_KO = { l: '서쪽', r: '동쪽', u: '북쪽', d: '남쪽' };
      const ptMate = () => (G.party && G.party.mate) || null;
      const ptLead = () => !!G.party && G.party.lead === Hub.clientId;
      const ptSameMap = () => { const m = ptMate(); return !!(m && !m.goneAt && m.room === roomKey()); };
      const ptNoInv = () => { try { return localStorage.getItem('gogogogo.rpg.pnoinv') === '1'; } catch (e) { return false; } };
      const ptSafe = s => String(s || '').replace(/[<>&"]/g, '').slice(0, 12);
      function ptMapName() { if (!G.map) return ''; const M = G.map.M; return G.room ? (MAPBY[S.map] ? MAPBY[S.map].name : '') + ' 건물 안' : M.kind === 'field' && !M.hell && !M.custom && M.no ? `사냥터 ${M.no}. ${M.name}` : M.name; }
      function ptState() {
        const P = G.party;
        return { cid: Hub.clientId, uid: Hub.user ? Hub.user.id : '', nick: Hub.user ? Hub.user.nickname : '손님', lv: S.lv, reb: S.reb || 0, hp: Math.max(0, Math.round(S.hp)), hpM: Math.round(ST.hp), mp: Math.max(0, Math.round(S.mp)), mpM: Math.round(ST.mp),
          room: roomKey(), mn: ptMapName(), ch: net ? net.chNo : 0, dead: !!G.dead || !!G.ptDown, down: !!G.ptDown, rv: P ? Math.floor(P.revT || 0) : 0, lead: P ? P.lead : '', gk: P && P.gw ? P.gw.key : '', gl: P && P.gw ? P.gw.label : '', ga: P && P.gw ? P.gw.at : 0, x: Math.round(G.px), y: Math.round(G.py) };
      }
      function ptKeep() { try { if (G.party) sessionStorage.setItem('gogogogo.rpg.party', JSON.stringify({ id: G.party.id, lead: G.party.lead, me: Hub.clientId, srv: net ? net.server : 0, at: Date.now() })); else sessionStorage.removeItem('gogogogo.rpg.party'); } catch (e) { /* noop */ } }
      function ptJoin(id, lead) {
        if (!net || !net.joined) return false;
        G.party = { id, lead, mate: null, gw: null, trT: 9, lastKey: '', since: Date.now(), srv: net.server };
        net.pJoin(id, { onPeers: ptOnPeers, onMsg: ptOnMsg });
        ptTrack(true); ptKeep(); ptFindSync(); ptChatShow(); return true;
      }
      function ptCreate() {
        if (G.party) return true;
        if (!net || !net.joined) { say('서버에 들어가야 파티를 만들 수 있어요 (메뉴 → 서버)', 3); return false; }
        if (G.duel || (G.room && G.room.duel)) { say('결투 중에는 파티를 만들 수 없어요', 2.6); return false; }
        if (G.rq) { say('계급 대전 찾기 중에는 파티를 할 수 없어요. 찾기를 멈춰 주세요', 3); return false; }
        if (G.map && !G.room && ptDgMap(G.map.M)) { say('던전·저승 안에서는 파티를 맺을 수 없어요', 3); return false; }
        const id = Hub.clientId.slice(1, 7) + Date.now().toString(36).slice(-5);
        return ptJoin(id, Hub.clientId);
      }
      function ptEnd(msg) {   // 내 쪽 파티를 끝냄 (채널 나가기)
        if (!G.party) return;
        if (net) { net.pLeave(); }
        G.party = null; ptKeep(); ptFindSync(); ptChatShow();
        if (msg) say(msg, 3.5);
        if (G.ptDown) dieNow();   // 쓰러져 기다리던 중이면 원래 쓰러짐
        if (pane === 'party') renderPanel();
      }
      function ptLeave() {   // 탈퇴(파티원) · 해산(방장)
        if (!G.party) return;
        const m = ptMate(); if (net) net.pSend({ t: 'bye', lead: ptLead() });
        ptEnd(ptLead() ? (m ? '파티를 해산했어요' : '파티를 없앴어요') : '파티에서 나왔어요');
      }
      function ptKick() {
        const m = ptMate(); if (!m || !ptLead()) return;
        net.pSend({ t: 'kick', to: m.cid });
        G.party.mate = null; G.party.kicked = m.cid; say(`${m.nick}님을 파티에서 내보냈어요`, 3); ptTrack(true); ptFindSync();
        if (pane === 'party') renderPanel();
      }
      function ptTrack(now) { if (!G.party || !net) return; const st = ptState(), key = JSON.stringify(st); if (key === G.party.lastKey) return; if (!now && G.party.trT < PT.trackSec) return; G.party.trT = 0; G.party.lastKey = key; net.pTrack(st); }
      function ptOnPeers(list) {
        const P = G.party; if (!P) return;
        const st = list.find(s => s && s.cid && s.cid !== Hub.clientId && !(Hub.user && s.uid === Hub.user.id));
        if (list.filter(s => s && s.cid !== Hub.clientId).length > 1 && st && P.mate && st.cid !== P.mate.cid) { /* 세 번째 사람 = 무시 */ }
        if (st && P.kicked === st.cid) return;   // 내보낸 사람이 아직 채널에 남아 있음
        if (st && (!P.mate || P.mate.cid === st.cid || P.mate.goneAt)) {
          const fresh = !P.mate || P.mate.cid !== st.cid, back = P.mate && P.mate.goneAt;
          const m = P.mate && P.mate.cid === st.cid ? P.mate : { cid: st.cid };
          Object.assign(m, { uid: String(st.uid || ''), nick: ptSafe(st.nick) || '파티원', lv: +st.lv || 1, reb: +st.reb || 0, hp: +st.hp || 0, hpM: Math.max(1, +st.hpM || 1), mp: +st.mp || 0, mpM: Math.max(1, +st.mpM || 1), room: String(st.room || ''), mn: String(st.mn || '').slice(0, 30), ch: +st.ch || 0, dead: !!st.dead, down: !!st.down, rv: +st.rv || 0, gk: String(st.gk || ''), gl: String(st.gl || '').slice(0, 20), ga: +st.ga || 0, x: +st.x || 0, y: +st.y || 0, goneAt: 0 });
          if (fresh && P.mate && P.mate.goneAt && P.mate.uid && P.mate.uid === m.uid) { /* 같은 사람이 새로고침해서 돌아옴 */ }
          P.mate = m;
          if (fresh && !back) { say(`🤝 ${m.nick}님과 파티가 되었어요!`, 3); SND && sfxCast && 0; P.lastKey = ''; ptTrack(true); }
          else if (back) say(`${m.nick}님이 다시 연결됐어요`, 2.4);
          if (st.lead && st.lead !== P.lead && st.lead === st.cid) { /* 상대가 방장이라고 함 (내가 늦게 들어옴) */ P.lead = st.lead; ptKeep(); }
          ptFindSync(); ptGateCheck();
          if (pane === 'party' && (fresh || back)) renderPanel();
        } else if (!st && P.mate && !P.mate.goneAt) { P.mate.goneAt = Date.now(); P.mate.gk = ''; }
      }
      function ptOnMsg(m) {
        const P = G.party; if (!P) return;
        if (m.to && m.to !== Hub.clientId) return;
        if (m.t === 'ms' || m.t === 'mr' || m.t === 'mq' || m.t === 'mh' || m.t === 'mk') { ptSyncMsg(m); return; }   // 3·4단계 몬스터 같이 보기
        if (m.t === 'rev') { ptRevived(); return; }   // 5단계
        if (m.t === 'chat') { const tx = String(m.x || '').slice(0, 60), nk = (P.mate && P.mate.nick) || ptSafe(m.n) || '파티원'; if (!tx) return; ptChatAdd(nk, tx, false); const F = window.GoFilter; say(`🤝 ${nk}: ${F && F.has && F.has(tx) ? '(가려진 말)' : tx}`, 3); return; }   // 7단계 파티 대화
        if (m.t === 'kick') { ptEnd('방장이 파티에서 내보냈어요'); return; }
        if (m.t === 'bye') { const mt = P.mate, nick = mt ? mt.nick : '파티원'; if (m.lead) ptEnd(`${nick}님(방장)이 파티를 해산했어요`); else { P.mate = null; P.kicked = m.cid;   /* 나간 사람의 남은 presence 무시 */ say(`${nick}님이 파티에서 나갔어요`, 3); ptTrack(true); ptFindSync(); if (pane === 'party') renderPanel(); } return; }
        if (m.t === 'go') { const mt = ptMate(); if (mt && P.gw && m.room === roomKey()) { const k = String(m.key || ''); P.gw = null; ptGoKey(k); } else if (mt && m.room === roomKey()) say(`${mt.nick}님이 먼저 넘어갔어요 (${String(m.label || '출구')})`, 3); return; }
      }
      // 출구에서 기다리기: true = 지금은 넘어가지 않음
      function ptGateHold(key, label) {
        const P = G.party, m = ptMate();
        if (!P || !m || !ptSameMap() || m.dead || G.dead) { if (P && P.gw) { P.gw = null; ptTrack(true); } return false; }
        if (!P.gw || P.gw.key !== key) { P.gw = { key, label, at: Date.now() }; ptTrack(true); }
        if (!m.gk) { if (!P.gwSaid || performance.now() - P.gwSaid > 2600) { P.gwSaid = performance.now(); say('⏳ 잠시만 파티원을 기다려주세요', 2.8); } return true; }
        return !ptGateCheck();
      }
      // 두 사람 모두 출구에 섰으면: 먼저 도착한 사람 쪽 출구로 둘 다 넘어감 (true = 넘어감)
      function ptGateCheck() {
        const P = G.party, m = ptMate(); if (!P || !P.gw || !m || !m.gk || !ptSameMap()) return false;
        const mineFirst = P.gw.at < m.ga || (P.gw.at === m.ga && Hub.clientId < m.cid), key = mineFirst ? P.gw.key : m.gk, label = mineFirst ? P.gw.label : m.gl;
        net.pSend({ t: 'go', key, label, room: roomKey() });
        P.gw = null; ptGoKey(key); return true;
      }
      function ptGateStop() { const P = G.party; if (P && P.gw) { P.gw = null; ptTrack(true); } }
      // 출구 열쇠 → 실제로 넘어가기 (update 의 출구 넘기와 같은 방법)
      function ptGoKey(key) {
        const map = G.map; if (!map || G.room) return;
        const [k, side, to] = key.split('|');
        if (k === 'g') {
          const gt = (map.gates || []).find(g => g.side === side && g.to === to); const T = gt && MAPBY[gt.to]; if (!T) return;
          const how = T.kind === 'village' && !map.M.ys && !map.M.sx && !map.M.jj ? 'door' : gt.legacy ? (gt.side === 'l' ? 'R' : 'L') : { from: map.id };
          G.ptPass = true; if (dgAsk(gt.to, how)) { G.ptPass = false; return; } G.ptPass = false; enter(gt.to, how); return;
        }
        if (k === 'd') { const dg = (map.dgs || []).find(d => d.to === to), T = dg && MAPBY[dg.to]; if (!T) return; const how = T.kind === 'village' ? 'door' : { from: map.id }; if (dgAsk(dg.to, how)) { G.py += 30; return; } enter(dg.to, how); }
      }
      const gateLabel = gt => SIDE_KO[gt.side] || '출구';
      function ptResume() {   // 새로고침·다시 들어옴: 20초 안이면 같은 파티 채널로
        if (G.party || !net || !net.joined) return;
        let o = null; try { o = JSON.parse(sessionStorage.getItem('gogogogo.rpg.party') || 'null'); } catch (e) { o = null; }
        if (!o || !o.id || o.srv !== net.server || Date.now() - (+o.at || 0) > PT.goneSec * 1000) { ptKeep(); return; }
        ptJoin(String(o.id), o.lead === o.me ? Hub.clientId : String(o.lead || '')); if (G.party && o.lead === o.me) G.party.lead = Hub.clientId;
      }
      function ptTick(dt) {
        const P = G.party; if (!P) return;
        if (!net || !net.joined) { ptEnd('서버 연결이 끊겨 파티가 끝났어요'); return; }
        if (P.srv && P.srv !== net.server) { ptLeave(); return; }   // 다른 서버로 옮기면 파티에서 나옴 (같은 서버끼리만)
        if (!P.keepT || performance.now() - P.keepT > 4000) { P.keepT = performance.now(); ptKeep(); }
        P.trT += dt; ptTrack(false); ptSyncTick(dt); ptReviveTick(dt); ptChatShow();
        const m = P.mate;
        if (m && m.goneAt && Date.now() - m.goneAt > PT.goneSec * 1000) { P.mate = null; say(`${m.nick}님이 ${PT.goneSec}초 동안 돌아오지 않아 파티에서 빠졌어요`, 4); if (!ptLead()) { ptEnd(); return; } ptTrack(true); ptFindSync(); if (pane === 'party') renderPanel(); }
        // 같은 지도인데 채널(5명씩)이 다르면 → 파티원(방장 아닌 쪽)이 방장 채널로 옮김
        if (m && !m.goneAt && m.room === roomKey() && m.ch && net.chNo && m.ch !== net.chNo && !ptLead() && !G.room && (!P.chT || performance.now() - P.chT > 5000)) { P.chT = performance.now(); net.moveCh(m.ch).then(r => { if (r && !r.ok && r.reason !== 'same') say('파티원 채널이 가득 차서 같은 화면에서 못 만나요', 3); }); }
        // 파티원이 출구에서 기다림 → 나에게 알림
        if (m && m.gk && ptSameMap() && !P.gw && (!P.waitSaid || performance.now() - P.waitSaid > 3200)) { P.waitSaid = performance.now(); say(`🚩 파티원이 ${m.gl || '출구'}에서 기다리고 있어요`, 3); }
      }
      // 화면 왼쪽: 파티원 창
      function drawPartyHud(c, now) {
        const P = G.party; if (!P) return; G.ptBox = null;
        const x = 8, y = G.touch ? 200 : 172, w = 210, m = P.mate;   // 채널 이동 버튼(위 18.5%) 아래
        if (!m) {
          const t = ptLead() ? '🎉 파티원 모집 중…' : '파티'; c.save(); panelBox(c, x, y, w, 30, 8); c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#FFE48A'; c.fillText(t + ' (누르면 파티 창)', x + 10, y + 15); c.restore(); G.ptBox = { x, y, w, h: 30 }; return;
        }
        const h = 66; c.save(); panelBox(c, x, y, w, h, 8);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
        const lead = P.lead === m.cid; c.fillStyle = m.dead ? '#FF8A8E' : '#7CFFB2'; c.fillText(`${lead ? '👑 ' : '🤝 '}${m.nick}`, x + 10, y + 13);
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'right'; c.fillStyle = '#FFE48A'; c.fillText(`Lv.${m.lv}${m.reb ? ' · 환생 ' + m.reb : ''}`, x + w - 8, y + 13);
        if (m.goneAt) { const left = Math.max(0, PT.goneSec - Math.floor((Date.now() - m.goneAt) / 1000)); c.textAlign = 'center'; c.fillStyle = Math.floor(now / 400) % 2 ? '#FF8A8E' : '#FFFFFF'; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.fillText(`📡 연결 끊김 · ${left}초 기다리는 중`, x + w / 2, y + 40); c.restore(); G.ptBox = { x, y, w, h }; return; }
        bar(c, x + 10, y + 26, w - 20, 12, m.hp / m.hpM, m.dead ? ['#C8404A', '#6A1A20'] : ['#FF7A7E', '#D2343A'], m.dead ? '쓰러짐' : `${fmtN(m.hp)} / ${fmtN(m.hpM)}`);
        bar(c, x + 10, y + 43, w - 20, 7, m.mp / m.mpM, ['#7FA0FF', '#2F55D9']);
        c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.fillStyle = m.room === roomKey() ? '#9AF0B0' : '#9AE6FF'; c.fillText(m.room === roomKey() ? (m.gk ? `🚩 ${m.gl || '출구'}에서 기다리는 중` : '📍 같은 곳에 있어요') : `📍 ${m.mn || '다른 곳'}`, x + 10, y + 60);
        c.restore(); G.ptBox = { x, y, w, h };
      }
      // 파티 찾기 (메뉴 → 파티): 모집 중인 방장 = 'rpg-pfind-<서버>' 채널에 파티를 알림 · 창을 연 사람만 그 채널을 들음
      function ptFindSync() {
        if (!net || !net.joined) return;
        const P = G.party, want = (P && ptLead() && !P.mate && P.recruit !== false) || pane === 'party';
        if (want && !net.find) net.fJoin({ onPeers: l => { const k = JSON.stringify(l.map(x => [x.cid, x.pid, x.lv, x.mn])); G.ptList = l; if (k === G.ptListK && net.find && G.ptListK != null) return; G.ptListK = k; if (pane === 'party') renderPanel(); }, onMsg: ptFindMsg });   // 목록이 바뀔 때만 다시 그림
        if (!want && net.find) { net.fLeave(); G.ptList = null; G.ptListK = null; return; }
        if (net.find) net.fTrack(P && ptLead() && !P.mate && P.recruit !== false ? { cid: Hub.clientId, uid: Hub.user ? Hub.user.id : '', pid: P.id, nick: Hub.user ? Hub.user.nickname : '손님', lv: S.lv, reb: S.reb || 0, mn: ptMapName() } : null);
      }
      function ptFindMsg(m) {
        const P = G.party;
        if (m.t === 'apply') { if (G.rq) { net.fSend({ t: 'deny', to: m.cid, why: 'busy' }); return; } if (!ptGapOk(m.lv)) { net.fSend({ t: 'deny', to: m.cid, why: 'gap' }); return; } if (!P || !ptLead() || P.mate) { net.fSend({ t: 'deny', to: m.cid, why: 'full' }); return; } if (pane && pane !== 'party') { net.fSend({ t: 'deny', to: m.cid, why: 'busy' }); return; } openPanel('partyApply', { cid: m.cid, nick: ptSafe(m.nick), lv: +m.lv || 1, reb: +m.reb || 0, mn: String(m.mn || '').slice(0, 30) }); return; }
        if (m.t === 'accept') { if (G.party && G.party.mate) return; if (G.map && !G.room && ptDgMap(G.map.M)) { say('던전·저승 안이라 파티에 들어가지 못했어요', 3); return; } if (G.party) ptEnd(); if (ptJoin(String(m.pid), String(m.lead))) say('파티 신청이 받아들여졌어요!', 3); return; }
        if (m.t === 'deny') { G.ptApplied = null; say(m.why === 'gap' ? `레벨 차이가 ${PT.lvGap}보다 커서 들어갈 수 없어요` : m.why === 'full' ? '그 파티는 이미 가득 찼어요' : m.why === 'busy' ? '방장이 지금 다른 일을 하고 있어요. 조금 뒤에 다시 신청해 주세요' : '방장이 신청을 거절했어요', 3); if (pane === 'party') renderPanel(); }
      }
      // 상대 캐릭터를 눌러서 파티 맺기 (같은 지도 채널의 1:1 메시지)
      function ptInvite(pp) {
        if (!net || !net.joined) return;
        if (G.party && G.party.mate) { say('파티는 2명까지예요. 먼저 지금 파티에서 나와 주세요', 3); return; }
        if (!ptGapOk(pp.lv)) { say(`레벨 차이가 ${PT.lvGap}보다 커서 파티를 맺을 수 없어요 (${pp.nick} Lv.${pp.lv} · 나 Lv.${S.lv})`, 3.5); return; }
        const cd = (G.ptCd || {})[pp.cid]; if (cd && Date.now() < cd) { say(`${pp.nick}님은 방금 거절했어요. ${Math.ceil((cd - Date.now()) / 1000)}초 뒤에 다시 초대할 수 있어요`, 3); return; }
        if (!ptCreate()) return;
        G.ptInv = { to: pp.cid, nick: pp.nick, at: Date.now() }; if (G.party.kicked === pp.cid) G.party.kicked = null;
        net.trade({ k: 'pinv', to: pp.cid, pid: G.party.id, lead: G.party.lead, lv: S.lv, reb: S.reb || 0 });
        say(`${pp.nick}님에게 파티를 신청했어요…`, 3);
      }
      function ptOnTrade(m, p) {
        const nick = ptSafe(p.nick) || '상대';
        if (m.k === 'pinv') {
          if (!ptGapOk(p.lv)) { net.trade({ k: 'pgap', to: m.cid }); return; }
          if (ptNoInv() || (G.party && G.party.mate)) { net.trade({ k: ptNoInv() ? 'pno' : 'pfull', to: m.cid }); return; }
          if (pane || G.dead || G.duel || G.trade || G.rq || (G.map && !G.room && ptDgMap(G.map.M))) { net.trade({ k: 'pbusy', to: m.cid }); return; }
          openPanel('partyIn', { cid: m.cid, nick, lv: p.lv, reb: +m.reb || 0, pid: String(m.pid || ''), lead: String(m.lead || '') }); return;
        }
        const I = G.ptInv; if (!I || I.to !== m.cid) return; G.ptInv = null;
        if (m.k === 'pyes') return;   // 상대가 파티 채널에 들어오면 ptOnPeers 가 알려 줌
        if (m.k === 'pno') { (G.ptCd = G.ptCd || {})[m.cid] = Date.now() + PT.invCd * 1000; say(`${nick}님이 파티를 거절했어요`, 3); return; }
        if (m.k === 'pbusy') { say(`${nick}님은 지금 다른 일을 하고 있어요`, 3); return; }
        if (m.k === 'pgap') { say(`레벨 차이가 ${PT.lvGap}보다 커서 파티를 맺을 수 없어요`, 3); return; }
        if (m.k === 'pfull') { say(`${nick}님은 이미 다른 파티에 있어요`, 3); return; }
      }
      // 7단계 파티 대화: 파티 채널로만 주고받음 (저장 안 함 · 비속어는 모자이크)
      function ptChatShow() { const box = $('#rgPtChat'); if (!box) return; const on = !!G.party; if (box.hidden === on) box.hidden = !on; if (!on && G.ptChat && G.ptChat.length) { G.ptChat = []; const L = $('#rgPtLog'); if (L) L.innerHTML = ''; } }
      function ptChatAdd(nick, text, mine) {
        G.ptChat = (G.ptChat || []).concat([{ nick, text, mine }]).slice(-40);
        const L = $('#rgPtLog'); if (!L) return; const F = window.GoFilter, esc = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
        L.innerHTML = G.ptChat.map(c => `<li${c.mine ? ' class="me"' : ''}><b>${esc(c.nick)}</b>${F && F.html ? F.html(c.text) : esc(c.text)}</li>`).join(''); L.scrollTop = L.scrollHeight;
      }
      function ptChatSend(text) {
        text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (!text || !G.party) return;
        if (G.ptChatAt && Date.now() - G.ptChatAt < 800) { say('조금 천천히 보내 주세요', 1.6); return; } G.ptChatAt = Date.now();
        net.pSend({ t: 'chat', x: text, n: Hub.user ? Hub.user.nickname : '손님' }); ptChatAdd(Hub.user ? Hub.user.nickname : '나', text, true);
      }
      function ptPanelHtml() {
        const P = G.party, m = ptMate(), me = Hub.user ? Hub.user.nickname : '손님';
        let h = head('🤝 파티', '2명까지 같이 사냥해요 · 같은 서버끼리만 · 1~100 사냥터·저승·던전 (시간의 틈은 혼자만)');
        if (!net || !net.joined) return h + '<div class="rg-fuse">서버에 들어가야 파티를 할 수 있어요. (메뉴 → 서버)</div>';
        if (P) {
          const row = (nick, lv, lead, mine, x) => `<li class="rg-ptrow${mine ? ' me' : ''}"><b>${lead ? '👑' : '🤝'} ${nick}</b><span>Lv.${lv}</span>${x || ''}</li>`;
          h += `<ul class="rg-ptlist">${row(ptSafe(me), S.lv, ptLead(), true, `<em>${ptMapName()}</em>`)}${m ? row(m.nick, m.lv, P.lead === m.cid, false, `<em>${m.goneAt ? '📡 연결 끊김' : m.dead ? '💀 쓰러짐' : m.mn}</em>${ptLead() ? `<button type="button" class="rg-mini ghost" data-ptkick>추방</button>` : ''}`) : '<li class="rg-ptrow empty">빈자리 — 다른 사람을 눌러 \'파티 맺기\' 하거나, 아래 파티 찾기에서 신청을 기다려요</li>'}</ul>`;
          if (ptLead() && !m) h += `<label class="rg-ptck"><input type="checkbox" data-ptrec ${P.recruit !== false ? 'checked' : ''}> 파티 찾기 목록에 내 파티 보이기 (모집 중)</label>`;
          h += `<div class="rg-srvact"><button type="button" class="rg-mini ghost" data-ptleave>${ptLead() ? (m ? '파티 해산' : '파티 없애기') : '파티 탈퇴'}</button></div>`;
        } else {
          h += `<div class="rg-srvact"><button type="button" class="rg-mini" data-ptmake>🎉 파티 만들기</button></div>`;
          const L = (G.ptList || []).filter(s => s && s.pid);
          h += `<p class="sub" style="margin:12px 0 6px">🔎 파티 찾기 — 모집 중인 파티 (${net.name(net.server)})</p>`;
          h += !net.find ? '<p class="sub">불러오는 중…</p>' : !L.length ? '<div class="rg-fuse">지금 모집 중인 파티가 없어요. 직접 파티를 만들면 다른 사람 목록에 보여요.</div>'
            : `<ul class="rg-ptlist">${L.slice(0, 20).map(s => `<li class="rg-ptrow"><b>👑 ${ptSafe(s.nick)}</b><span>Lv.${+s.lv || 1}${+s.reb ? ' · 환생 ' + (+s.reb) : ''}</span><em>${String(s.mn || '').replace(/[<>&"]/g, '').slice(0, 30)}</em><button type="button" class="rg-mini" data-ptapply="${String(s.cid).replace(/[^a-z0-9]/gi, '')}" ${G.ptApplied || !ptGapOk(s.lv) ? 'disabled' : ''}>${G.ptApplied === s.cid ? '신청함…' : ptGapOk(s.lv) ? '신청' : `레벨 차이 ${PT.lvGap} 넘음`}</button></li>`).join('')}</ul>`;
        }
        h += `<label class="rg-ptck"><input type="checkbox" data-ptnoinv ${ptNoInv() ? 'checked' : ''}> 파티 초대 받지 않기</label>`;
        h += `<ul class="rg-rkrule"><li>경험치·골드 = 몬스터에게 준 피해만큼 나눠요 (다음 단계)</li><li>파티로 잡으면 아이템이 1.5배 잘 나오고, 나온 아이템은 번갈아 가져요 (다음 단계)</li><li>같은 지도에서는 <b>두 사람이 같은 출구에 서야</b> 다음 지도로 넘어가요</li><li>레벨 차이가 <b>${PT.lvGap}</b>보다 크면 파티를 맺을 수 없어요</li><li>쓰러진 파티원 곁에 10초 가만히 있으면 살릴 수 있어요 (다음 단계)</li></ul>`;
        return h;
      }
      /* ---------- v372 파티 5단계: 쓰러진 파티원 살리기 ----------
       *  같은 사냥터에서 파티원이 살아 있으면 쓰러져도 바로 '쓰러짐' 창이 아니라 기다림 (경험치·장비 잃지 않음)
       *  다른 파티원이 곁(80px)에 가서 10초 가만히 서 있으면 체력·마나 50% 로 살아남 · 움직이면 처음부터
       *  60초가 지나면 '부활 장소로 가기' 버튼 (누르면 원래 쓰러짐 = 경험치 5% 등) · 둘 다 쓰러지거나 파티원이 떠나면 원래 쓰러짐 */
      const PTR = { sec: 10, r: 80, wait: 60, hp: 0.5 };
      function ptCanDown() { const m = ptMate(); return !!(G.party && m && !m.goneAt && !m.dead && ptSameMap() && G.map && ptMapOk(G.map.M) && !G.room); }
      function ptReviveTick(dt) {
        const P = G.party; if (!P) { if (G.ptDown) dieNow(); return; }
        const m = ptMate();
        if (G.ptDown) {   // 내가 쓰러져 있음
          if (!m || m.goneAt || m.dead || !ptSameMap()) { say(m && m.dead ? '두 사람 모두 쓰러졌어요…' : '파티원이 곁에 없어 부활 장소로 가요', 3); dieNow(); return; }
          return;
        }
        if (m && m.down && ptSameMap() && !G.dead && !G.ptDown) {   // 파티원이 쓰러져 있음 → 곁에서 10초
          const q = ptMatePos(), near = q && Math.hypot(G.px - q.x, G.py - q.y) < PTR.r;
          if (near && !G.moving) { P.revT = (P.revT || 0) + dt; if (P.revT >= PTR.sec) { P.revT = 0; net.pSend({ t: 'rev', to: m.cid }); say(`💚 ${m.nick}님을 살렸어요!`, 3); Fx.levelUp(q.x, q.y); } }
          else { if (P.revT > 0.5 && !near) {} P.revT = 0; }
          if (!P.revSaid || performance.now() - P.revSaid > 5000) { P.revSaid = performance.now(); if (!near) say(`💀 ${m.nick}님이 쓰러졌어요! 곁에 가서 10초 가만히 있으면 살릴 수 있어요`, 3.5); }
        } else P.revT = 0;
      }
      function ptRevived() { if (!G.ptDown) return; G.ptDown = null; restat(); S.hp = Math.max(1, Math.round(ST.hp * PTR.hp)); S.mp = Math.round(ST.mp * PTR.hp); G.hpGhost = null; Fx.levelUp(G.px, G.py); G.flash = 0.3; say('💚 파티원이 살려 줬어요! (체력·마나 50%)', 3); ptTrack(true); }
      function drawDownHud(c, now) {   // 내가 쓰러져 기다리는 중
        const D0 = G.ptDown; G.ptDownBtn = null; if (!D0) return;
        const m = ptMate(), t = (now - D0.at) / 1000, rv = m ? Math.min(PTR.sec, +m.rv || 0) : 0;
        c.save(); c.fillStyle = 'rgba(10,14,36,.45)'; c.fillRect(0, 0, W, H);
        const bw = 440, bx = W / 2 - bw / 2, by = H * 0.3; panelBox(c, bx, by, bw, t >= PTR.wait ? 150 : 104, 12);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FF8A8E'; c.fillText('💀 쓰러졌어요', W / 2, by + 24);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFF4D0'; c.fillText(`${m ? m.nick : '파티원'}님이 곁에 와서 10초 가만히 있으면 살아나요`, W / 2, by + 52);
        bar(c, bx + 30, by + 70, bw - 60, 14, rv / PTR.sec, ['#7CFFB2', '#2EAA6E'], rv > 0 ? `살리는 중 ${rv} / ${PTR.sec}초` : '파티원을 기다리는 중…');
        if (t >= PTR.wait) { const b = { x: W / 2 - 150, y: by + 100, w: 300, h: 36 }; c.fillStyle = '#F3C23A'; rr(c, b.x, b.y, b.w, b.h, 9); c.fill(); c.fillStyle = '#1D2340'; c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.fillText('🏠 부활 장소로 가기 (경험치 5% 잃음)', W / 2, b.y + b.h / 2 + 1); G.ptDownBtn = b; }
        else { c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#9AE6FF'; c.fillText(`${Math.ceil(PTR.wait - t)}초 뒤에 '부활 장소로 가기'를 고를 수 있어요`, W / 2, by + 94); }
        c.restore();
      }
      /* ---------- v372 파티 3·4단계: 같은 몬스터 보기 · 피해량 비례 경험치·골드 · 드롭 1.5배 번갈아 ----------
       *  두 사람이 같은 사냥터(1~100 · 특별 지역)에 있으면 방장 컴퓨터 = 몬스터 주인(host), 파티원 = 방장 몬스터를 그대로 그림(guest)
       *   host: 몬스터 생성·움직임·체력·죽음·다시 나옴 · 0.25초마다 몬스터 자리·체력을 보냄('ms') · 몬스터는 가까운 사람을 쫓아감
       *   guest: 방장 몬스터 목록('mr')으로 똑같은 몬스터를 만들고 자리는 방장 것으로 · 내가 준 피해를 모아 0.15초마다 보냄('mh')
       *          몬스터 공격(박치기·탄·보스 기술)은 각자 컴퓨터에서 자기에게 맞는지 계산 (보스 기술 그림은 서로 조금 다를 수 있음)
       *   죽음: 방장만 정함 → 피해 비율로 경험치·골드를 나눔(파티원 몫은 'mk' 로, 레벨 차·보너스는 각자 계산)
       *   드롭: 기본 확률 × 1.5 로 굴리고, 나온 것을 한 개씩 번갈아 (방장 → 파티원 → 방장 …) · 파티원 몫 장비는 파티원 컴퓨터에서 만들어짐
       *  던전·저승은 다음 단계 (지금은 파티여도 각자 따로) */
      const PTS = { snap: 0.25, dmg: 0.15 };
      const ptDgMap = M => !!M && M.kind === 'field' && !ptMapOk(M) && !M.arena && !M.train;   // 던전·저승·시간의 틈
      const ptDgIn = M => ptDgMap(M) && !(G.map && !G.room && ptDgMap(G.map.M));   // 밖 → 던전으로 들어가는 것
      const ptMapOk = M => !!M && M.kind === 'field' && !M.hell && !M.arena && !M.solo && !M.sx && !M.ys && !M.jj && !M.cj && !M.dr && !M.bs && !M.tg && !dgKeyOf(M);
      function ptSync() {   // 'host' | 'guest' | ''
        const P = G.party, m = ptMate(); if (!P || !m || m.goneAt || G.room || !G.map || !ptMapOk(G.map.M) || m.room !== roomKey()) return '';
        return ptLead() ? 'host' : 'guest';
      }
      function ptDefs(M) {   // 이 지도에서 나올 수 있는 몬스터 종류 (두 컴퓨터에서 같은 순서)
        const L = [M.mon, M.mon2, M.bossMon]; if (M.boss) { const mi = D.MAPS.find(q => q.kind === 'field' && q.no === M.no - 1); if (mi) L.push(mi.mon); }
        (M.monList || []).forEach(e => L.push(e.mon)); return L;
      }
      const ptMatePos = () => { const m = ptMate(); if (!m) return null; const pp = net && net.peers.get(m.cid); return pp ? { x: pp.x, y: pp.y } : { x: m.x, y: m.y }; };
      function ptRoster() { const L = ptDefs(G.map.M); return G.mons.map(m => [L.indexOf(m.def), m.lvl0 || m.lvl, m.boss ? 1 : 0]); }
      function ptSnap() { return G.mons.map(m => [Math.round(m.x), Math.round(m.y), Math.max(0, Math.round(m.hp)), (m.dead ? 1 : 0) | (m.aggro ? 2 : 0), Math.round(m.max)]); }
      function ptSyncTick(dt) {
        const P = G.party, mode = ptSync(); if (!P) return;
        if (mode !== P.sync) {   // 바뀜
          const was = P.sync; P.sync = mode; P.snapT = 0; P.rq = 0;
          if (was === 'guest' && G.map && !G.room && !G.dead) { G.mons.forEach(m => { m.ptR = false; m.noRespawn = false; }); spawnAll(); }   // 방장이 떠남 → 내 몬스터로
          if (mode === 'host') { P.hostSeq = (P.hostSeq || 0) + 1; net.pSend({ t: 'mr', r: roomKey(), L: ptRoster() }); }
        }
        if (mode === 'host') { if ((P.snapT += dt) >= PTS.snap) { P.snapT = 0; net.pSend({ t: 'ms', r: roomKey(), L: ptSnap() }); } }
        if (mode === 'guest') {
          if (!P.gotR && (P.rq -= dt) <= 0) { P.rq = 1; net.pSend({ t: 'mq', r: roomKey() }); }
          if ((P.dmgT = (P.dmgT || 0) + dt) >= PTS.dmg && P.out && P.out.length) { P.dmgT = 0; net.pSend({ t: 'mh', r: roomKey(), L: P.out }); P.out = []; }
        } else if (P.gotR) P.gotR = false;
      }
      function ptSyncMsg(m) {   // ptOnMsg 에서
        const P = G.party; if (!P || m.r !== roomKey()) return;
        const mode = ptSync();
        if (m.t === 'mq' && mode === 'host') { net.pSend({ t: 'mr', r: roomKey(), L: ptRoster() }); return; }
        if (m.t === 'mr' && mode === 'guest') {   // 방장 몬스터 목록 → 똑같이 만들기
          const L = ptDefs(G.map.M);
          G.mons = (Array.isArray(m.L) ? m.L : []).slice(0, 80).map(r => { const def = L[+r[0]]; if (!def) return { def: L[0] || {}, dead: true, noRespawn: true, ptR: true, ptNo: true, x: -999, y: -999, hp: 0, max: 1, spr: { w: 1, h: 1 }, r: 1 }; const q = makeMon(def, +r[1] || 1, !!r[2]); q.ptR = true; q.noRespawn = true; q.lastHp = q.hp; return q; });
          P.gotR = true; return;
        }
        if (m.t === 'ms' && mode === 'guest' && P.gotR) {
          const L = Array.isArray(m.L) ? m.L : []; if (L.length !== G.mons.length) { P.gotR = false; P.rq = 0; return; }
          const now = performance.now();
          L.forEach((s, i) => {
            const q = G.mons[i]; if (!q || q.ptNo) return; const dead = !!(s[3] & 1);
            if (q.dead && !dead) { const n = makeMon(q.def, q.lvl0 || q.lvl, q.boss); Object.assign(q, n, { ptR: true, noRespawn: true, kb: null, pend: 0 }); q.x = q.hx = s[0]; q.y = q.hy = s[1]; q.max = Math.max(1, +s[4] || q.max); q.hp = +s[2]; q.lastHp = q.hp; q.tx = s[0]; q.ty = s[1]; return; }   // 다시 나옴
            if (!q.dead && dead) { q.dead = true; q.pend = 0; return; }
            q.tx = s[0]; q.ty = s[1]; if (s[3] & 2) q.aggro = true; q.max = Math.max(1, +s[4] || q.max);
            if (+s[2] < q.hp || now - (q.hitAt || 0) > 1200) { q.hp = +s[2]; q.lastHp = q.hp; if (q.pend && q.hp > 0 && now - q.pend > 1500) q.pend = 0; }   // 방장 체력이 더 낮으면 그대로 · 내 피해가 아직 안 닿았을 수 있으니 1.2초는 내 쪽을 믿음
          });
          return;
        }
        if (m.t === 'mh' && mode === 'host') {   // 파티원이 준 피해
          (Array.isArray(m.L) ? m.L : []).slice(0, 200).forEach(e => { const q = G.mons[+e[0]]; const d = Math.max(0, Math.min(1e12, Math.round(+e[1] || 0))); if (!q || q.dead || !d) return; q.hp -= d; q.pd = (q.pd || 0) + d; q.aggro = true; q.flash = 0.12; G.texts.push({ x: q.x + rand(-8, 8), y: q.y - q.spr.h - 4, text: String(d), color: '#7CFFB2', t: 0, dmg: true }); if (q.hp <= 0) killMon(q); });
          return;
        }
        if (m.t === 'mk' && mode === 'guest') {   // 방장이 몬스터를 잡음 → 내 몫
          const q = G.mons[+m.i]; if (q) { if (!q.dead) Fx.death(q.x, q.y - q.spr.h / 2, q.def.colors, q.boss); q.dead = true; q.pend = 0; }
          ptReward(m, q); return;
        }
      }
      // 파티원(guest) 쪽: 방장 자리로 옮기고 · 내가 깎은 체력을 모아 보냄 (몬스터 루프 다음에 부름)
      function ptAfterMons(dt) {
        const P = G.party; if (!P || P.sync !== 'guest' || !P.gotR) return;
        const k = Math.min(1, dt * 12); P.out = P.out || [];
        G.mons.forEach((q, i) => {
          if (!q.ptR || q.ptNo) return;
          if (q.tx != null) { const ox = q.x; q.x = (q.px0 == null ? q.x : q.px0) + (q.tx - (q.px0 == null ? q.x : q.px0)) * k; q.y = (q.py0 == null ? q.y : q.py0) + (q.ty - (q.py0 == null ? q.y : q.py0)) * k; q.px0 = q.x; q.py0 = q.y; if (Math.abs(q.x - ox) > 0.3) q.face = q.x < ox ? -1 : 1; }
          if (q.lastHp != null && q.hp < q.lastHp) { const d = Math.round(q.lastHp - q.hp); if (d > 0) { const e = P.out.find(x => x[0] === i); if (e) e[1] += d; else P.out.push([i, d]); q.hitAt = performance.now(); } }
          q.lastHp = q.hp;
        });
      }
      // 방장(host) 쪽: 몬스터가 쫓을 사람 (가까운 쪽 · 쓰러진 사람은 빼고)
      function ptTarget(m) {
        if (!G.party || G.party.sync !== 'host') return null;
        const mt = ptMate(); if (!mt || mt.dead) return null; const q = ptMatePos(); if (!q) return null;
        const dm = G.dead || G.ptDown ? 1e9 : Math.hypot(G.px - m.x, G.py - m.y), dq = Math.hypot(q.x - m.x, q.y - m.y);
        return dq < dm ? q : null;
      }
      // 방장: 잡았을 때 내 몫 비율 (1 = 다 내 것)
      function ptShare(m) { if (!G.party || G.party.sync !== 'host' || !(m.pd > 0)) return 1; const all = Math.max(m.max, m.pd); return clamp(1 - m.pd / all, 0, 1); }
      // 파티원: 받은 몫 (경험치·골드·드롭)
      function ptReward(m, q) {
        const e = Math.max(0, +m.e || 0), g = Math.max(0, +m.g || 0), lvl = +m.lv || 1;
        if (e > 0 || g > 0) {
          S.kills++;
          const low = lvl < S.lv - 10 ? 0.2 : 1;
          gainExp(Math.round(e * low * (1 + (ST.expP || 0) / 100) * earlyExpK()));
          const gold = Math.round(g * (1 + (ST.goldP || 0) / 100)); S.gold += gold; if (q && gold) float(q.x, q.y - q.spr.h - 18, `+${fmtN(gold)}G`, '#FFD23F');
          if (m.b && G.map) { S.bosses[G.map.M.id] = (S.bosses[G.map.M.id] || 0) + 1; const bk = q && q.def && q.def.name; if (bk) { const W = S.bossWon || (S.bossWon = {}); W[bk] = Math.max(W[bk] || 0, lvl); } bossReward(); if (q) G.title = { t: 0, text: '보스 처치!', sub: q.name + ' (파티)' }; }
        }
        const drops = [];
        (Array.isArray(m.d) ? m.d : []).slice(0, 12).forEach(sp => { const id = ptDropMake(sp); if (id) drops.push(id); });
        drops.forEach((id, i) => { const it = ITEMS[id]; if (addItem(id, 1) && q) setTimeout(() => float(q.x, q.y - q.spr.h - 34 - i * 14, '획득: ' + it.name + (it.grade != null ? ` (${GRADE[it.grade].name})` : '') + ' (파티)', it.grade != null ? GRADE[it.grade].color : '#9AE6FF', it.grade === 4), i * 150); });
        if (drops.some(id => ITEMS[id].legend)) { G.title = { t: 0, text: '전설 장비!', sub: drops.map(id => ITEMS[id]).find(it => it.legend).name }; G.flash = 0.4; Fx.levelUp(G.px, G.py); }
        if (drops.some(id => ITEMS[id].slot)) say('파티 몫으로 장비를 얻었어요! 가방(I)에서 옵션을 보고 입어 보세요');
        markDirty(drops.length > 0 || e > 0);
      }
      // 드롭 한 가지 만들기: 'hp3' 같은 아이템 이름 · ['g', rare, boss, 단계] = 새 장비 (옵션은 받는 사람 컴퓨터에서)
      function ptDropMake(sp) {
        if (typeof sp === 'string') return ITEMS[sp] && ITEMS[sp].stack ? sp : null;
        if (!Array.isArray(sp) || sp[0] !== 'g') return null;
        const tt = clamp(Math.floor(+sp[3] || 0), 0, 9), rare = !!sp[1], boss = !!sp[2];
        const ids = D.GEAR_BASE.filter(id => { const it = ITEMS[id]; return it.tier === tt && (tt >= 9 || it.rare === rare); }); if (!ids.length) return null;
        const u = newUid(); S.gear[u] = { b: pick(ids), en: 0, q: rollQ(), op: rollOpts(tt, optCount(rare, boss, tt >= 9)) }; return regGear(u, S.gear[u]);
      }
      // 파티 드롭 굴리기: 확률 p 짜리 하나 → 파티면 1.5p 개 (1을 넘으면 1개 + 남은 확률)
      const ptRollN = p => { const k = G.party && G.party.sync === 'host' ? 1.5 : 1, x = p * k; return Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); };
      function peerAt(q) {
        if (!net || !net.peers.size) return null;
        const wx = q.x + cam.x, wy = q.y + cam.y; let best = null, bd = 40;
        net.peers.forEach(pp => { if (wy < pp.y - 70 || wy > pp.y + 8) return; const d = Math.abs(wx - pp.x); if (d < bd) { bd = d; best = pp; } });
        return best;
      }
      // 다른 사람이 쓴 마법: 그림만 (피해 없음)
      function peerFx(m, p) {
        const sk = skill(m.id); if (!sk || SET.peerFx === 'off') return;   // v351 다른 사람 마법 효과
        if (SET.peerFx === 'low') { Fx.castCircle(p.x, p.y, sk.els, !!sk.fusion); return; }
        const els = sk.els, x = m.x, y = m.y, dx = m.dx || 1, dy = m.dy || 0, col = ELEM[els[0]].color, col2 = ELEM[els[els.length - 1]].light;
        Fx.castCircle(p.x, p.y, els, !!sk.fusion); Fx.use(sk.fusion ? null : sk.id); if (sk.fusion && Fx.useV) { if (Fx.fuAt) Fx.fuAt(p.x, p.y); Fx.useV('f:' + sk.name, els); }
        if (sk.kind === 'bolt') { const n = sk.count || 1, sp = 430 * (sk.speed || 1); for (let i = 0; i < n; i++) { const a = Math.atan2(dy, dx) + (i - (n - 1) / 2) * 0.18; G.shots.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.1, dmg: 0, els, pierce: true, hit: new Set(), r: 9, color: col, color2: col2, mine: false, ghost: true, sid: sk.fusion ? null : sk.id, vid: sk.fusion ? 'f:' + sk.name : sk.id }); } }
        else if (sk.kind === 'nova') Fx.nova(x, y, sk.radius || 120, els);
        else if (sk.kind === 'beam') Fx.beam(x, y, dx, dy, sk.len || 300, sk.w || 30, els);
        else if (sk.kind === 'rain') { for (let i = 0; i < (sk.count || 5); i++) Fx.fall(x + dx * 160 + rand(-90, 90), y + dy * 160 + rand(-60, 60), sk.radius || 60, els, i * 0.1); }
        else if (sk.kind === 'pool') Fx.nova(x + dx * 120, y + dy * 120, (sk.radius || 90) * 0.7, els);
        else if (sk.kind === 'heal') Fx.heal(p.x, p.y - 28, sk.pow > 0.4);
        else if (sk.kind === 'dash') Fx.dash(p.x, p.y - 22, dx, dy, sk.len || 220);
        else if (sk.kind === 'shield' && !Fx.shieldCast(p.x, p.y - 28, sk.id)) Fx.burst(p.x, p.y - 28, 16, Fx.pal(els[0]), { min: 60, max: 140, shape: 'star', lmin: 0.4, lmax: 0.7 });
        Fx.use(null);
      }
      /* ---------- v144 훈련장: 가운데 허수아비를 때려 '지난 10초 평균 딜량'(합 ÷ 10) 을 잼 ----------
       *  허수아비 = G.mons 안의 몬스터 자리(m.dummy) → 마법·평타·불타기 피해가 그대로 들어옴 · 체력 안 줄고 죽지 않음
       *  내 최고값 S.dpsBest (최대 10조) → 랭킹 기록 extra.dps (메인 카드 '10초 딜 1위') */
      const DPS_WIN = 10, DPS_MAX = 1e13;
      function trainStart(room) {
        G.room.train = true;
        const d = room.dummy;
        G.mons = [{ dummy: true, def: { name: '허수아비', colors: { d: '#FFD23F' } }, name: '허수아비', lvl: S.lv, x: d.x, y: d.y, hx: d.x, hy: d.y, r: 18, spr: { w: 48, h: 84 }, mdef: 0, hp: 1, max: 1,
          dead: false, flash: 0, cd: 99, wx: 0, wy: 0, wob: 0, wobV: 0, burn: null, slow: 0, stun: 0, curse: 0, kind: 'dummy' }];
        G.dps = { hits: [], cur: 0, first: 0, best0: S.dpsBest || 0, dirty: false, lastUp: 0, top: G.dpsTop || null };
        G.title = { t: 0, text: '🎯 훈련장', sub: '허수아비를 때려 10초 평균 딜량을 재 보세요' };
        say('마법·평타로 허수아비를 때려 보세요 · 지난 10초 동안 준 피해 ÷ 10 = 10초 평균 딜량', 4);
        if (Hub.extraTop) Hub.extraTop(GAME, 'dps').then(t => { if (G.dps) G.dps.top = t; }).catch(() => {});
        netRoom();
      }
      function dpsAdd(dmg) {
        const P2 = G.dps; if (!P2) return;
        const t = performance.now() / 1000; if (!P2.hits.length && !P2.first) P2.first = t;
        P2.hits.push([t, dmg]);
      }
      function dpsTick() {   // 매 프레임: 10초 지난 타격 빼고 평균 · 최고값 바뀌면 저장
        const P2 = G.dps; if (!P2) return;
        const t = performance.now() / 1000;
        while (P2.hits.length && t - P2.hits[0][0] > DPS_WIN) P2.hits.shift();
        if (!P2.hits.length) P2.first = 0;
        const sum = P2.hits.reduce((a, h) => a + h[1], 0);
        P2.cur = Math.min(DPS_MAX, Math.round(sum / DPS_WIN));
        if (P2.cur > (S.dpsBest || 0)) { S.dpsBest = P2.cur; P2.dirty = true; P2.lastUp = t; G.dirty = true; }
        if (P2.dirty && t - P2.lastUp > 5) { P2.dirty = false; save(true); submitRank(0, true); }   // 5초 동안 안 오르면 기록
      }
      function dummyHit(m, dmg, crit, weakHit, els) {
        m.flash = 0.12; m.wobV += (m.x < G.px ? -1 : 1) * (crit ? 7 : 4);
        dpsAdd(dmg);
        const elc = els && els.length ? Fx.pal(els[0])[1] : '#FFFFFF';
        G.texts.push({ x: m.x + rand(-10, 10), y: m.y - m.spr.h - 4, text: (crit ? '치명! ' : '') + fmtN(dmg), color: crit ? '#FFD23F' : elc, t: 0, big: crit, dmg: true });
        Fx.hit(m.x, m.y - m.spr.h / 2, els, crit);
        (els || []).forEach(e => { const fx = ELEM[e].fx; if (fx === 'burn') m.burn = { t: 3, dps: dmg * 0.12, tick: 0.5 }; else if (fx === 'slow') m.slow = 2.5; else if (fx === 'curse') m.curse = 4; else if (fx === 'holy') S.hp = Math.min(ST.hp, S.hp + Math.max(1, Math.round(dmg * 0.03))); });
        return dmg;
      }
      function dummyTick(m, dt) {
        m.flash -= dt; if (m.curse > 0) m.curse -= dt; if (m.slow > 0) m.slow -= dt; m.stun = 0;
        m.wobV += -m.wob * 60 * dt; m.wobV *= Math.pow(0.02, dt); m.wob += m.wobV * dt * 6; m.wob = clamp(m.wob, -14, 14);   // 맞으면 흔들흔들
        if (m.burn) { m.burn.t -= dt; m.burn.tick -= dt; if (m.burn.tick <= 0) { m.burn.tick = 0.5; const bd = Math.max(1, Math.round(m.burn.dps * 0.5)); dpsAdd(bd); float(m.x, m.y - m.spr.h, fmtN(bd), '#FF9A3D'); } if (m.burn.t <= 0) m.burn = null; }
        dpsTick();
      }
      function drawDummy(c, m, now) {   // 나무 기둥 + 짚 몸통 + 자루 머리 + 가슴 과녁 (맞으면 하얗게 번쩍 · 흔들림)
        const x = m.x, y = m.y, K2 = '#1D2340', fl = m.flash > 0;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y, 26, 8, 0, 0, 7); c.fill();
        c.fillStyle = K2; c.fillRect(x - 20, y - 8, 40, 10); c.fillStyle = '#7A4A28'; c.fillRect(x - 18, y - 6, 36, 6);   // 받침
        c.save(); c.translate(x, y - 6); c.rotate(m.wob * Math.PI / 180);
        const R = (a, b, w, h, col) => { c.fillStyle = fl ? '#FFFFFF' : col; c.fillRect(a, b, w, h); };
        R(-4, -80, 8, 80, K2); R(-2, -78, 4, 78, '#9A6338');   // 기둥
        R(-30, -62, 60, 8, K2); R(-28, -60, 56, 4, '#B07A48');   // 팔
        [-30, 26].forEach(a => { R(a - 2, -66, 8, 16, K2); R(a, -64, 4, 12, '#E8C878'); });   // 손 짚
        R(-17, -58, 34, 44, K2); R(-15, -56, 30, 40, '#E8C878'); for (let i = -12; i < 14; i += 6) R(i, -54, 2, 36, '#C8A050');   // 짚 몸통
        R(-15, -46, 30, 3, '#8A5A36'); R(-15, -26, 30, 3, '#8A5A36');   // 새끼줄
        if (!fl) { [[10, '#FFFFFF'], [7, '#D2343A'], [4, '#FFFFFF'], [2, '#D2343A']].forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(0, -36, r, 0, 7); c.fill(); }); }
        c.fillStyle = K2; c.beginPath(); c.arc(0, -72, 13, 0, 7); c.fill(); c.fillStyle = fl ? '#FFFFFF' : '#F2E6CC'; c.beginPath(); c.arc(0, -72, 11, 0, 7); c.fill();   // 자루 머리
        if (!fl) { R(-6, -76, 3, 3, K2); R(3, -76, 3, 3, K2); R(-4, -68, 8, 2, K2); R(-11, -84, 22, 4, '#D2343A'); }   // 얼굴 · 머리띠
        c.restore();
        if (m.burn && Math.random() < 0.4) Fx.emit({ x: x + rand(-14, 14), y: y - rand(10, 70), vx: rand(-10, 10), vy: rand(-80, -40), life: 0.5, size: rand(3, 5), color: pick(['#FFE45C', '#FF9A3D', '#E8402A']), shape: 'glow', add: true });
      }
      const kfmt = v => { v = Math.round(v || 0); if (v >= 1e12) return (Math.floor(v / 1e11) / 10) + '조'; if (v >= 1e8) return (Math.floor(v / 1e7) / 10) + '억'; if (v >= 1e4) return (Math.floor(v / 1e3) / 10) + '만'; return fmtN(v); };
      function drawTrainHud(c) {   // 오른쪽 위: 지난 10초 평균 · 내 최고 · 전체 1위
        const P2 = G.dps; if (!P2 || !G.room || !G.room.train) return;
        const w = 330, h = 96, x = W - w - 12, y = 12, t = performance.now() / 1000;   // 오른쪽 위 (가운데 창 풍경이 보이게)
        panelBox(c, x, y, w, h, 12);
        c.textBaseline = 'middle'; c.textAlign = 'left';
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#9AE6FF';
        const secs = P2.first ? Math.min(DPS_WIN, t - P2.first) : 0;
        c.fillText(P2.first ? `🎯 지난 10초 평균 딜량 (${secs < DPS_WIN ? secs.toFixed(1) + '초째' : '10초 꽉 참'})` : '🎯 허수아비를 때리면 재기 시작해요', x + 16, y + 18);
        c.font = '28px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFFFFF'; c.fillText(fmtN(P2.cur) + ' /초', x + 16, y + 48);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFD23F'; c.fillText(`🏅 내 최고 ${kfmt(S.dpsBest)}/초` + (S.dpsBest > P2.best0 ? '  ✨ 새 기록!' : ''), x + 16, y + 78);
        c.textAlign = 'right'; c.fillStyle = '#9AF0B0';
        const tp = P2.top; c.fillText(tp ? `👑 1위 ${tp.nickname} ${kfmt(Math.max(tp.value, 0))}` : '👑 1위 아직 없음', x + w - 14, y + 78);
        if (P2.cur >= DPS_MAX) { c.fillStyle = '#FF9AA0'; c.fillText('최대 10조!', x + w - 14, y + 48); }
      }
      /* ---------- v145 약방 '포인트 교환': RPG 골드 100 = 사이트 포인트 1 (양쪽) · 방향마다 하루 100P ----------
       *  온라인: 지금 캐릭터를 서버에 먼저 저장 → rpg_exchange(서버가 저장된 골드를 직접 확인·차감) → 받은 골드로 맞춤 */
      const XRATE = 100, XDAY = 100;
      function xchgLoad() {
        if (!Hub.user || !Hub.rpgExchangeToday) return;
        Hub.rpgExchangeToday().then(r => { tab.xday = r; tab.xerr = null; if (pane === 'potion') renderPanel(); }).catch(e => { tab.xerr = e.message; if (pane === 'potion') renderPanel(); });
      }
      function xchgHtml() {
        if (!Hub.user) return `<div class="rg-xchg"><p class="sub">로그인하면 RPG 골드와 사이트 상점 포인트를 바꿀 수 있어요.</p></div>`;
        if (!tab.xday && !tab.xload) { tab.xload = true; setTimeout(xchgLoad, 0); }   // 창을 처음 열 때 오늘 바꾼 양 불러옴
        const xd = tab.xday || { g2p_today: 0, p2g_today: 0 }, pts = Hub.user.points || 0, xn = tab.xn || {};
        const card = (dir, from, to, left, have) => {   // 왼쪽 골드→포인트 · 오른쪽 포인트→골드
          const n = xn[dir] || 10, cost = dir === 'g2p' ? `${fmtN(n * XRATE)} G` : `${n} P`, get = dir === 'g2p' ? `${n} P` : `${fmtN(n * XRATE)} G`;
          return `<div class="rg-xc ${dir}"><b class="h">${from} <span class="ar">→</span> ${to}</b>
            <p class="have">${have}</p>
            <label class="num"><input id="rg-xn-${dir}" data-xin="${dir}" type="number" min="1" max="${XDAY}" value="${n}" inputmode="numeric" aria-label="${from}을 ${to}로 바꿀 양 (포인트)"> 포인트</label>
            <div class="qk">${[1, 10, 50, 100].map(q => `<button type="button" class="rg-mini ghost" data-xset="${dir}:${q}">${q}</button>`).join('')}</div>
            <p class="calc"><span class="out">내는 것 <b>${cost}</b></span><span class="ar">➜</span><span class="in">받는 것 <b>${get}</b></span></p>
            <button type="button" class="rg-mini go" data-xdir="${dir}" ${tab.xbusy || !left ? 'disabled' : ''}>${dir === 'g2p' ? '⭐ 포인트로 바꾸기' : '🪙 골드로 바꾸기'}</button>
            <p class="lim">오늘 남은 한도 <b>${left} P</b> / ${XDAY} P</p></div>`;
        };
        return `<div class="rg-xchg"><b class="t">💱 골드 ↔ 사이트 포인트 · 100 G = 1 P</b>
          <div class="rg-xgrid">${card('g2p', '🪙 골드', '⭐ 포인트', Math.max(0, XDAY - (xd.g2p_today || 0)), `가진 골드 <b>${fmtN(S.gold)} G</b>`)}${card('p2g', '⭐ 포인트', '🪙 골드', Math.max(0, XDAY - (xd.p2g_today || 0)), `가진 포인트 <b>${fmtN(pts)} P</b>`)}</div>
          ${tab.xmsg ? `<p class="ok">${tab.xmsg}</p>` : ''}${tab.xerr ? `<p class="err">${tab.xerr}</p>` : ''}
          <p class="note">한도는 방향마다 하루 ${XDAY} P · 한국 시간 자정에 다시 채워져요.</p></div>`;
      }
      function xchgCalc(dir) {   // 숫자를 바꾸면 '내는 것 → 받는 것' 만 바로 고침 (창을 다시 그리지 않아 입력이 끊기지 않음)
        const inp = panel.querySelector('#rg-xn-' + dir), box = inp && inp.closest('.rg-xc'); if (!box) return;
        const n = Math.max(0, Math.floor(+inp.value || 0)); tab.xn = Object.assign({}, tab.xn, { [dir]: n });
        box.querySelector('.out b').textContent = dir === 'g2p' ? `${fmtN(n * XRATE)} G` : `${n} P`;
        box.querySelector('.in b').textContent = dir === 'g2p' ? `${n} P` : `${fmtN(n * XRATE)} G`;
      }
      async function xchgDo(dir, n) {
        if (tab.xbusy || !Hub.user || !Hub.rpgExchange) return;
        n = Math.floor(+n || 0); tab.xn = Object.assign({}, tab.xn, { [dir]: n }); tab.xmsg = null; tab.xerr = null;
        if (n < 1 || n > XDAY) { tab.xerr = `1~${XDAY} 포인트 사이로 적어 주세요`; renderPanel(); return; }
        if (dir === 'g2p' && S.gold < n * XRATE) { tab.xerr = `골드가 모자라요 (필요 ${fmtN(n * XRATE)} G)`; renderPanel(); return; }
        if (dir === 'p2g' && (Hub.user.points || 0) < n) { tab.xerr = `포인트가 모자라요 (필요 ${n} P)`; renderPanel(); return; }
        tab.xbusy = true; renderPanel();
        try {
          G.xLock = true;
          if (Store.online()) { const ok = await save(true, true); if (!ok) throw new Error('서버에 저장하지 못했어요. 잠시 뒤 다시 해 주세요'); }   // 서버가 지금 골드를 보게
          const r = await Hub.rpgExchange(dir, n, S.gold);
          S.gold = Math.max(0, Math.floor(+r.gold || 0)); tab.xday = r; G.xLock = false; save(true);
          tab.xmsg = dir === 'g2p' ? `✅ ${fmtN(n * XRATE)} G → ${n} P 로 바꿨어요` : `✅ ${n} P → ${fmtN(n * XRATE)} G 로 바꿨어요`;
          A.toast(tab.xmsg.replace('✅ ', ''));
        } catch (e) { tab.xerr = e.message || '교환하지 못했어요'; }
        G.xLock = false; tab.xbusy = false; if (pane === 'potion') renderPanel();
      }
      function leaveRoom() {
        const r = G.room; if (!r) return;
        if (r.train && G.dps) { if (G.dps.dirty || (S.dpsBest || 0) > G.dps.best0) { G.dps.dirty = false; save(true); submitRank(0, true); } G.dpsTop = G.dps.top; G.dps = null; }
        enter(r.village, r.back, true);
        G.onDoor = G.map.doors.find(d => d.type === r.type) || null; G.fx = 0; G.fy = 1;
      }
      function doorFront(map) {
        const b = map.buildings.find(x => x.type === 'chief') || map.buildings[0];
        return { x: (b.door.x + 0.5) * TS, y: (b.door.y + 1.9) * TS };
      }
      function spawnNone() { G.mons = []; }
      function spawnAll() {
        const M = G.map.M; G.mons = [];
        if (M.hell) return spawnHell();
        if (M.sx && M.sx !== 'path') return spawnSasin(M);
        if (M.ys && M.id === D.YS.muralAt) {   // v177 쌍룡 벽화 틀 + 석등·벽화 빛 (어두운 곳에서도 보이게)
          const fx0 = (G.map.w >> 1) * TS + 165, fy0 = ((G.map.h >> 1) - 1.2) * TS;
          G.npcs = [{ key: 'ysmural', def: D.YS.frame, mural: true, x: fx0, y: fy0, face: -1, ph: 1, smith: true }];
          if (!G.map.ysFrameGlow) { G.map.ysFrameGlow = 1; G.map.glows.push({ x: fx0 - 116, y: fy0 - 62, r: 90, col: '#FFB050' }, { x: fx0 + 116, y: fy0 - 62, r: 90, col: '#FFB050' }, { x: fx0, y: fy0 - 120, r: 170, col: '#FFE9A0' }); }
        }   // v174 빈 벽화 틀 (퍼즐)
        if (M.jj && M.jj !== 'path') return spawnJj(M);   // v224 진주성 던전
        if (M.bs) { if (M.bs !== 'path') return spawnBs(M); bsSoulSay(M.id); }   // v309 부산왜성 잠입 던전
        if (M.dr) { G.drD = null; if (M.dr !== 'path') return spawnDr(M); drSoulSay(M.id); }   // v301 동래성 던전
        if (M.cj && M.cj !== 'path') return spawnCj(M);   // v269 탄금대 용소
        if (M.ys && M.ys !== 'path') return spawnYs(M);   // v172 이순신 장군님 던전 장수·회합·본진·어귀   // v150 사신의 땅 보스 방 · 어귀
        if (M.custom) {   // v134 특별 지역: 메이커에서 고른 몬스터 · 레벨 · 마릿수 (+ 보스) · v143 몬스터마다 레벨 따로
          if (M.bossMon) G.mons.push(makeMon(M.bossMon, M.bossLv, true));
          (M.monList || []).forEach(e => { for (let i = 0; i < e.n; i++) G.mons.push(makeMon(e.mon, e.old ? e.lv - 1 + (Math.random() < 0.5 ? 0 : 1) : e.lv)); });
          return;
        }
        if (M.boss) {
          G.mons.push(makeMon(M.mon, M.rec + 2, true));
          const minion = D.MAPS.find(m => m.kind === 'field' && m.no === M.no - 1);
          for (let i = 0; i < 18; i++) G.mons.push(makeMon(minion.mon, M.rec - 1));   /* v232 선생님 11/29: 2배 (9 → 18) */   // v109 몬스터 1.5배 (6 → 9)
        } else for (let i = 0; i < 36; i++) G.mons.push(makeMon(M.mon2 && i % (M.mix || 3) === (M.mix || 3) - 1 ? M.mon2 : M.mon, M.rec - 1 + (Math.random() < 0.5 ? 0 : 1)));   // v80 왜군 진지: 다른 왜군이 섞여 나옴 · v109 몬스터 1.5배 (12 → 18)
      }
      /* v69 저승 보스 기술: 기술 목록(data.js HELL.gates 의 skills)에서 골라 씀. 체력 절반 아래 = 분노(더 자주·더 많이)
       *  slam 내려찍기 · charge 돌진 · blades 칼비 · ring 사방 탄 · fan 부채꼴 탄 · summon 망령 3마리 */
      const SHIELD_CD = { shieldup: 30, goblinshield: 30, guard: 20 };   // v271 보스·장수 보호막 기술 쿨타임(초)
      const SKILL_NAME = { slam: '내려찍기!', charge: '돌진!', blades: '칼비가 쏟아진다!', ring: '사방 원혼탄!', fan: '판결의 붓!', summon: '망령을 부른다!', snipe: '저격!', boomer: '부메랑!', bounce: '튕기는 불덩이!', homing: '유도탄!', split: '분열탄!', orb: '거대 구체!', spiral: '나선탄!', volley: '연발 사격!', web: '거미줄!', hush: '침묵탄!', scare: '공포탄!', harpoon: '작살!', donut: '도넛 폭발!', cage: '고리 감옥!', cross: '십자 폭발!', chain: '연쇄 폭발!', meteor: '운석 낙하!', poison: '독 장판!', swamp: '늪!', ice: '얼음 바닥!', safe: '피할 곳은 하나뿐!', tentacle: '촉수!', sweep: '휩쓸기!', spin: '회전 칼날!', leap: '도약!', burrow: '땅굴!', stealth: '투명!', tele: '순간이동!', kick: '걷어차기!', bash: '밀치기!', headbutt: '박치기!', turret: '포탑 설치!', phalanx: '병사 돌격!', shadow: '그림자!', healer: '회복 정령!', orbit: '위성 구슬!', shieldup: '보호막!', guard: '방패!', rewind: '되감기!', drain: '흡혈!', bloodpool: '피 웅덩이!', dark: '어둠!', deathmark: '데스마크!', mend: '부하 회복!', laser: '빛줄기!', hook: '끌어당기기!', whirl: '소용돌이!', mines: '지뢰를 깐다!', bomb: '시한폭탄!', barrage: '전체 폭격!', gaze: '보면 굳는다!', clones: '분신술!', blink: '순간이동!', windwall: '바람 장벽!', realm: '결투장!', charge3: '3연속 돌진!' };
      /* v173 보스 기술 다양화 (선생님 11/21 · 롤에서 아이디어) — 새 기술 11가지 + 체력 단계 패턴 + 쿨타임↓ 범위↑
       *  laser 직선 레이저 · hook 끌어당기기 · whirl 소용돌이 끌림 · mines 지뢰 · bomb 시간차 폭탄 · barrage 전체 예고 폭격 · gaze 보면 굳기
       *  clones 분신술 · blink 순간이동 기습 · windwall 바람 장벽 · realm 1:1 결투장 · charge3 3연속 돌진 · (패시브) def.undying 죽지 않는 분노
       *  G.bfx = 바닥에 남는 것들(지뢰·폭탄·소용돌이·장벽·결투장·폭격) — 맵을 옮기면 지움 */
      const BIG = m => !!(m.def.hard || m.lvl > 30);   // 1~30 단계 보스는 범위 그대로 (쿨타임만 줄임)
      const slamRo = m => m.slamRo || m.def.slamR || (m.boss && BIG(m) ? 170 : 130);
      function segDist(px, py, x, y, a, L) { const dx = Math.cos(a), dy = Math.sin(a), qx = px - x, qy = py - y, t = Math.max(0, Math.min(L, qx * dx + qy * dy)); return Math.hypot(qx - dx * t, qy - dy * t); }
      function walkable(x, y) { return !solidAt(G.map, x, y) && x > TS && y > TS && x < G.map.w * TS - TS && y < G.map.h * TS - TS; }
      function newSkill(m, k, a0) {   // 새 기술 시작 (true = 처리함)
        const big = BIG(m), cx = m.x, cy = m.y - m.spr.h / 2;
        if (newSkill2(m, k, a0, big)) return true;   // v173 기술 사전
        if (k === 'laser') { m.cast = { k, t: 0, a: a0, x: cx, y: cy, L: 950, w: big ? 34 : 26 }; return true; }
        if (k === 'hook') { m.cast = { k, t: 0, a: a0, x: cx, y: cy, L: 720 }; return true; }
        if (k === 'gaze') { m.cast = { k, t: 0 }; return true; }
        if (k === 'whirl') { G.bfx.push({ k, m, x: G.px, y: G.py - 10, r: big ? 165 : 130, t: 0, warn: 0.7, dur: 3.4, tick: 0 }); m.cast = { k, t: 0 }; return true; }
        if (k === 'mines') { const n = big ? 6 : 4; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = rand(40, 230), x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d * 0.75; if (walkable(x, y)) G.bfx.push({ k: 'mine', m, x, y, t: 0, arm: 0.8, life: 10, boom: big ? 80 : 64 }); } m.cast = { k, t: 0 }; return true; }
        if (k === 'bomb') { G.bfx.push({ k, m, x: G.px, y: G.py, t: 0, follow: 2.0, dur: 3.0, r: big ? 125 : 100 }); m.cast = { k, t: 0 }; return true; }
        if (k === 'barrage') { G.bfx.push({ k, m, t: 0, dur: 3.0, pts: Array.from({ length: 9 }, (_, i) => i ? { x: G.px + rand(-W * 0.45, W * 0.45), y: G.py + rand(-H * 0.4, H * 0.4) } : { x: G.px, y: G.py }) }); m.cast = { k, t: 0 }; return true; }
        if (k === 'windwall') { const a = a0; G.bfx.push({ k: 'wall', m, x: cx + Math.cos(a) * 95, y: cy + 20 + Math.sin(a) * 95, a: a + Math.PI / 2, L: big ? 280 : 220, t: 0, dur: 4.5 }); m.cast = { k, t: 0 }; return true; }
        if (k === 'realm') { if (!G.bfx.some(q => q.k === 'realm')) G.bfx.push({ k, m, x: (m.x + G.px) / 2, y: (m.y + G.py) / 2, r: 290, t: 0, dur: 7 }); m.cast = { k, t: 0 }; return true; }
        if (k === 'drsum') { drSummon(m, 3); m.cast = { k, t: 0 }; return true; }   // v301 조총병 부르기
        if (k === 'charge3') { const a = Math.atan2(G.py - m.y, G.px - m.x), v = m.def.hard ? 580 : 430; m.cast = { k: 'charge', t: 0, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, n: 3 }; return true; }
        if (k === 'blink') {
          const fx = G.fx || G.face || 1, fy = G.fy || 0, l = Math.hypot(fx, fy) || 1; let tx = G.px - fx / l * 95, ty = G.py - fy / l * 95;
          if (!walkable(tx, ty)) { tx = G.px + (G.px > m.x ? 95 : -95); ty = G.py; } if (!walkable(tx, ty)) return false;
          Fx.nova(m.x, m.y - 40, 70, [m.el || 'dark', 'dark']); m.x = tx; m.y = ty; Fx.nova(m.x, m.y - 40, 70, [m.el || 'dark', 'dark']);
          m.slamRo = big ? 115 : 95; m.slam = { t: 0.25, x: m.x, y: m.y - 20, ro: 1 }; return true;
        }
        if (k === 'clones') {
          if (G.mons.some(q => q.isClone && !q.dead)) return false;
          const pos = [[0, 0], [-170, 30], [170, 30]].sort(() => Math.random() - 0.5), bx = m.x, by = m.y;
          pos.forEach(([dx, dy], i) => {
            const x = bx + dx, y = by + dy; if (!walkable(x, y)) return;
            if (i === 0) { m.x = x; m.y = y; }
            else { const q = makeMon(Object.assign({}, m.def, { skills: ['fan'], nb: 1, undying: false, ysBoss: false, ysGen: null, allRoom: false }), m.lvl0 || m.lvl, true); q.isClone = true; q.noRespawn = true; q.x = q.hx = x; q.y = q.hy = y; q.max = q.hp = Math.max(1, Math.round(m.max * 0.03)); q.atk = Math.round(m.atk * 0.4); q.aggro = true; q.cloneT = 10; G.mons.push(q); }
            Fx.death(x, y - 40, m.def.colors, false);
          });
          m.cast = { k, t: 0 }; return true;
        }
        return false;
      }
      function newCastTick(m, c, dt) {   // 새 기술 진행 (true = 처리함)
        if (newCastTick2(m, c, dt)) return true;
        if (c.k === 'laser') { if (c.t >= 0.95 && !c.fired) { c.fired = true; if (segDist(G.px, G.py - 24, c.x, c.y, c.a, c.L) < c.w) hitPlayer(m.atk * 1.5, m.lvl, m.el, m); G.shake = Math.max(G.shake, 6); } if (c.t >= 1.25) m.cast = null; return true; }
        if (c.k === 'hook') {
          if (c.t >= 0.6 && !c.fired) { c.fired = true; if (segDist(G.px, G.py - 24, c.x, c.y, c.a, c.L) < 30) { const a = Math.atan2(G.py - m.y, G.px - m.x); let tx = m.x + Math.cos(a) * 60, ty = m.y + Math.sin(a) * 40; if (c.both) { const hx = (m.x + G.px) / 2, hy = (m.y + G.py) / 2; if (walkable(hx, hy)) { m.x = hx - Math.cos(a) * 40; m.y = hy - Math.sin(a) * 25; tx = hx + Math.cos(a) * 20; ty = hy + Math.sin(a) * 15; } } if (!walkable(tx, ty)) { tx = m.x; ty = m.y + 30; } if (!petOn('wall')) G.bfx.push({ k: 'pull', m, x0: G.px, y0: G.py, tx, ty, t: 0, dur: 0.25 });   /* v328 거인 요괴 펫: 끌려가지 않음 */ hitPlayer(m.atk * 0.8, m.lvl, m.el, m); G.pst = G.pst || {}; G.pst.stun = Math.max(G.pst.stun || 0, 0.5); float(G.px, G.py - 70, '끌려간다!', '#FF8A8E'); } }
          if (c.t >= 0.9) m.cast = null; return true;
        }
        if (c.k === 'gaze') {
          if (c.t >= 1.1 && !c.fired) { c.fired = true; const bx = m.x - G.px, by = m.y - m.spr.h / 2 - G.py, dot = bx * (G.fx || G.face || 0) + by * (G.fy || 0); G.pst = G.pst || {};
            if (dot > 0) { G.pst.stun = Math.max(G.pst.stun || 0, 1.6); float(G.px, G.py - 70, '돌처럼 굳었다!', '#C8A8FF'); } else { G.pst.slow = Math.max(G.pst.slow || 0, 2); float(G.px, G.py - 70, '등을 돌려 피했다! (느려짐)', '#9AE6FF'); } }
          if (c.t >= 1.3) m.cast = null; return true;
        }
        if (['whirl', 'mines', 'bomb', 'barrage', 'windwall', 'realm', 'clones'].includes(c.k)) { if (c.t > 0.6) m.cast = null; return true; }
        return false;
      }
      function bfxTick(dt) {
        const cur = G.bfx; G.bfx = [];   // 도는 동안 새로 생긴 것(밀기·지연 폭발)은 G.bfx 에 따로 쌓였다가 뒤에 합침
        const kept = cur.filter(f => {
          f.t += dt; const r2 = bfxTick2(f, dt); if (r2 !== undefined) return r2;
          const m = f.m, alive = m && !m.dead;
          if (f.k === 'pull') { const k = Math.min(1, f.t / f.dur), tx = f.x0 + (f.tx - f.x0) * k, ty = f.y0 + (f.ty - f.y0) * k; if (!movePlayer(tx - G.px, ty - G.py)) return false; return f.t < f.dur; }   // v207 끌려갈 때 벽·나무에 걸리면 거기서 멈춤 (예전엔 벽을 지나 끌려감)
          if (!alive && f.k !== 'mine') return false;
          if (f.k === 'whirl') {
            if (f.t > f.warn && !G.dead) { const dx = f.x - G.px, dy = f.y - G.py, d = Math.hypot(dx, dy), gd = gDist(dx, dy, 0.6); if (gd < f.r && d > 4) { const sp = 120 * dt, nx = G.px + dx / d * sp, ny = G.py + dy / d * sp; if (walkable(nx, ny) && canStand(G.map, nx, ny)) { G.px = nx; G.py = ny; } }
              if ((f.tick -= dt) <= 0) { f.tick = 0.5; if (gd < 60) hitPlayer(m.atk * 0.55, m.lvl, m.el, m); } }
            return f.t < f.warn + f.dur;
          }
          if (f.k === 'mine') { if (f.t > f.arm && !G.dead && Math.hypot(G.px - f.x, G.py - f.y) < 28) { Fx.nova(f.x, f.y - 10, f.boom, [m.el || 'fire', 'fire']); if (m) hitPlayer(m.atk * 1.2, m.lvl, m.el, m); G.shake = Math.max(G.shake, 6); return false; } return f.t < f.life; }
          if (f.k === 'bomb') { if (f.t < f.follow) { f.x = G.px; f.y = G.py; } if (f.t >= f.dur) { Fx.nova(f.x, f.y - 20, f.r, [m.el || 'fire', 'fire']); if (gDist(G.px - f.x, G.py - f.y, 0.6) < f.r) hitPlayer(m.atk * 1.8, m.lvl, m.el, m); G.shake = Math.max(G.shake, 9); return false; } return true; }
          if (f.k === 'barrage') { if (f.t >= f.dur) { hitPlayer(m.atk * 0.9, m.lvl, m.el, m); G.flash = 0.35; G.shake = 12; (f.pts || []).forEach(p => Fx.nova(p.x, p.y, 62, [m.el || 'fire', 'fire'])); return false; } return true; }
          if (f.k === 'wall') { G.shots.forEach(s => { if (s.mine && s.life > 0 && segDist(s.x, s.y, f.x - Math.cos(f.a) * f.L / 2, f.y - Math.sin(f.a) * f.L / 2, f.a, f.L) < 16) { s.life = 0; Fx.nova(s.x, s.y, 20, ['wind', 'wind']); } }); return f.t < f.dur; }
          if (f.k === 'realm') { const dx = G.px - f.x, dy = G.py - f.y, d = Math.hypot(dx, dy); if (d > f.r - 16) { const nx = f.x + dx / d * (f.r - 16), ny = f.y + dy / d * (f.r - 16); if (canStand(G.map, nx, ny)) { G.px = nx; G.py = ny; } else movePlayer(nx - G.px, ny - G.py); /* v207 벽 속으로 밀어 넣지 않음 */ } m.skCd = Math.min(m.skCd, 1.2); return f.t < f.dur; }
          return false;
        });
        G.bfx = kept.concat(G.bfx);
        G.mons.forEach(q => { if (q.isClone && !q.dead && (q.cloneT -= dt) <= 0) { q.dead = true; Fx.death(q.x, q.y - 40, q.def.colors, false); } if (q.inv2 > 0) q.inv2 -= dt; });
      }
      function drawBossFx(c, now) {   // 바닥 표시 + 기술 예고선
        drawGdoom(c, now);   // v358
        G.bfx.forEach(f => {
          c.save();
          if (drawBossFx2(c, f, now)) { c.restore(); return; }
          if (f.k === 'whirl' && Fx.bWhirl) Fx.bWhirl(c, f.x, f.y, f.r, Math.min(1, f.t / f.warn), f.t > f.warn, now, f.m && f.m.el);   // v289 그림 연출 (bossfx.js)
          else if (f.k === 'whirl') { const k = Math.min(1, f.t / f.warn); c.globalAlpha = 0.25 + 0.3 * k; c.strokeStyle = '#3BA8F5'; c.fillStyle = 'rgba(59,168,245,0.18)'; c.lineWidth = 3; c.beginPath(); c.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, Math.PI * 2); c.fill(); c.stroke(); if (f.t > f.warn) for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(f.x, f.y, f.r * (0.25 + i * 0.2), f.r * 0.6 * (0.25 + i * 0.2), 0, now / 200 + i, now / 200 + i + 4); c.stroke(); } }
          else if (f.k === 'mine' && Fx.bMine) Fx.bMine(c, f.x, f.y, f.t > f.arm, now, f.m && f.m.el);
          else if (f.k === 'mine') { const on = f.t > f.arm, bl = on && Math.floor(now / 250) % 2; c.fillStyle = '#1D2340'; c.beginPath(); c.arc(f.x, f.y - 6, 11, 0, Math.PI * 2); c.fill(); c.fillStyle = bl ? '#FF4A3A' : '#FFD23F'; c.beginPath(); c.arc(f.x, f.y - 6, 4, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#FFD23F'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.beginPath(); c.moveTo(f.x + Math.cos(a) * 11, f.y - 6 + Math.sin(a) * 11); c.lineTo(f.x + Math.cos(a) * 16, f.y - 6 + Math.sin(a) * 16); c.stroke(); } }
          else if (f.k === 'bomb') { const left = Math.max(0, f.dur - f.t); if (f.t >= f.follow) Fx.slamWarn(c, f.x, f.y, f.r, Math.min(1, (f.t - f.follow) / (f.dur - f.follow)), now, f.m && f.m.el); if (Fx.bBomb) Fx.bBomb(c, f.t < f.follow ? G.px : f.x, f.t < f.follow ? G.py : f.y, left, f.dur, now, f.m && f.m.el); c.font = 'bold 22px "Jua", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#FF4A3A'; const tx = f.t < f.follow ? G.px : f.x, ty = (f.t < f.follow ? G.py : f.y) - 88; c.strokeText(left.toFixed(1), tx, ty - 22); c.fillText(left.toFixed(1), tx, ty - 22); }
          else if (f.k === 'barrage') { const n = Math.ceil(f.dur - f.t); if (Fx.bBarrage) Fx.bBarrage(c, f, now, f.m && f.m.el); c.setTransform(1, 0, 0, 1, 0, 0); c.font = 'bold 64px "Jua", sans-serif'; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = '#1D2340'; c.fillStyle = '#FF4A3A'; c.strokeText(n, W / 2, H * 0.32); c.fillText(n, W / 2, H * 0.32); c.font = 'bold 20px "Jua", sans-serif'; c.lineWidth = 5; c.fillStyle = '#FFD23F'; c.strokeText('전체 폭격이 온다! 체력을 채워 버티세요', W / 2, H * 0.32 + 38); c.fillText('전체 폭격이 온다! 체력을 채워 버티세요', W / 2, H * 0.32 + 38); }
          else if (f.k === 'wall' && Fx.bWall) Fx.bWall(c, f.x, f.y, f.a, f.L, Math.min(1, f.t / 0.3) * Math.min(1, (f.dur - f.t) / 0.5), now);
          else if (f.k === 'wall') { const k = Math.min(1, f.t / 0.3) * Math.min(1, (f.dur - f.t) / 0.5); c.globalAlpha = 0.75 * k; c.strokeStyle = '#9AF0B0'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(f.x - Math.cos(f.a) * f.L / 2, f.y - Math.sin(f.a) * f.L / 2); c.lineTo(f.x + Math.cos(f.a) * f.L / 2, f.y + Math.sin(f.a) * f.L / 2); c.stroke(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 3; c.stroke(); }
          else if (f.k === 'realm' && Fx.bRealm) Fx.bRealm(c, f.x, f.y, f.r, Math.min(1, f.t / 0.5) * Math.min(1, (f.dur - f.t) / 0.5), now);
          else if (f.k === 'realm') { const k = Math.min(1, f.t / 0.5) * Math.min(1, (f.dur - f.t) / 0.5); c.globalAlpha = 0.6 * k; c.fillStyle = '#140A24'; c.beginPath(); c.rect(f.x - 3000, f.y - 3000, 6000, 6000); c.arc(f.x, f.y, f.r, 0, Math.PI * 2, true); c.fill('evenodd'); c.globalAlpha = k; c.strokeStyle = '#B07AFF'; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.stroke(); }
          c.restore();
        });
        G.mons.forEach(m => { if (!m.dead) drawMonFx2(c, m, now); });
        G.mons.forEach(m => { const q = m.cast; if (!q || m.dead) return; c.save();
          if (q.k === 'laser' && Fx.bLaser) Fx.bLaser(c, q.x, q.y, q.a, q.L, q.w, q.t >= 0.95, q.t / 0.95, now, m.el);   // v289
          else if (q.k === 'hook' && Fx.bChain) Fx.bChain(c, q.x, q.y, q.x + Math.cos(q.a) * q.L, q.y + Math.sin(q.a) * q.L, now, q.t >= 0.6);
          else if (q.k === 'laser' || q.k === 'hook') { const fire = q.k === 'laser' ? q.t >= 0.95 : q.t >= 0.6, ex = q.x + Math.cos(q.a) * q.L, ey = q.y + Math.sin(q.a) * q.L;
            c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(ex, ey);
            if (!fire) { c.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(now / 90)); c.strokeStyle = q.k === 'laser' ? '#FF4A3A' : '#FFD23F'; c.lineWidth = q.k === 'laser' ? q.w * 2 : 8; c.stroke(); }
            else if (q.k === 'laser') { c.globalAlpha = 0.9; c.strokeStyle = Fx.pal(m.el || 'fire')[1] || '#FF9A3D'; c.lineWidth = q.w * 2; c.stroke(); c.strokeStyle = '#FFFFFF'; c.lineWidth = q.w * 0.7; c.stroke(); }
            else { c.strokeStyle = '#B0B8C8'; c.lineWidth = 5; c.setLineDash([10, 6]); c.stroke(); } }
          if (q.k === 'kick' && !q.done) { const z = { shape: 'sector', x: m.x, y: m.y, a: q.a, sp: 0.9, r: 190 }, k = Math.min(1, q.t / 0.6); c.globalAlpha = 0.25 + 0.45 * k; c.fillStyle = 'rgba(255,74,58,.35)'; c.strokeStyle = Math.floor(now / 90) % 2 ? '#FFE45C' : '#FF3D4A'; c.lineWidth = 3; drawZoneShape(c, z); c.fill(); c.stroke(); }   // v335 걷어차기·밀치기 부채꼴 예고 (예전엔 안 보이고 맞음)
          if (q.k === 'gaze' && q.t < 1.2) { const y = m.y - m.spr.h - 50; c.textAlign = 'center'; if (Fx.bGaze) Fx.bGaze(c, m.x, y - 6, now); else { c.font = 'bold 40px sans-serif'; c.fillText('👁', m.x, y); } c.font = 'bold 16px "Jua", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#C8A8FF'; c.strokeText('등을 돌려요!', m.x, y + 26); c.fillText('등을 돌려요!', m.x, y + 26); }
          c.restore(); });
      }
      /* ================= v173 보스 기술 사전 (선생님 11/21: 쉬움·보통만 미리 준비 · 아직 보스에 안 붙임) =================
       *  쓰는 법: data.js 보스의 skills 에 아래 이름을 넣으면 됨. 패시브는 def 에 표시 (egg · stack · phase2)
       *  나중에 넣기로 한 것(만들지 않음): 반격 자세 · 움직이면/멈추면 피해 · 수호 토템 · 처형 · 벽 세우기
       *  상태 이상: 기절 stun · 둔화 slow · 속박 root(못 움직임, 공격 됨) · 침묵 silence(마법 못 씀) · 공포 fear(반대로 도망, 아무것도 못 함)
       *  수업용 규칙: 움직임 막는 것(기절·속박·공포)은 2초까지 + 풀린 뒤 1초 면역 */
      const CC_TXT = { stun: ['기절!', '#FFE45C'], slow: ['느려짐!', '#3BA8F5'], root: ['속박!', '#9AF0B0'], silence: ['침묵!', '#C8A8FF'], fear: ['공포!', '#FF8A8E'], charm: ['홀림!', '#FF8AD8'], air: ['공중에 떴다!', '#FFFFFF'] };
      function pCC(k, dur, src) {
        if (G.dead) return false; const P = G.pst || (G.pst = {}); dur = Math.min(dur, 2.0);
        if (k === 'air') { k = 'stun'; P.air = Math.min(dur, 0.8); }
        if (k === 'stun' || k === 'root' || k === 'fear' || k === 'charm') { if ((P.ccImm || 0) > 0) return false; P.ccImm = dur + 1; }
        P[k] = Math.max(P[k] || 0, dur); if ((k === 'fear' || k === 'charm') && src) P.fearSrc = { x: src.x, y: src.y };   // v269 홀림 = 그쪽으로 걸어감
        const t = CC_TXT[P.air > 0 && k === 'stun' ? 'air' : k]; if (t) G.texts.push({ x: G.px, y: G.py - 82, text: t[0], color: t[1], t: 0 });
        return true;
      }
      // 보스 탄 (효과 붙이기): ex = { onHit, upd, r, life, color }
      function eShot(m, x, y, a, sp, k, ex) { const E = ELEM[m.el || 'earth']; const s = Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 2.4, dmg: m.atk * k, lvl: m.lvl, r: 7, color: E.color, color2: E.light, mine: false, monEl: 'dark', el: m.el || 'earth', src: m }, ex || {}); G.shots.push(s); return s; }
      // 바닥 예고 → 터짐: shape circle · donut(r2 안쪽 안전) · rect(a 방향 길이 L 폭 w) · sector(a ± sp) · inv(원 밖 전부)
      function zone(m, z) { G.bfx.push(Object.assign({ k: 'zone', m, t: 0, warn: 0.9, dmgK: 1.4, shape: 'circle' }, z)); }
      /* v335 바닥 모양 = 그림과 똑같이 (선생님 12/14 "부채꼴인데 원형 공격하는 것도 있다")
       *  바닥 표시는 원을 위아래로 눌러(×0.62) 그리는데, 맞는지 볼 때는 눌리지 않은 원으로 재서 표시 위·아래 바깥에 서 있어도 맞았음.
       *  부채꼴은 눌린 타원의 '각도'로 그려서 대각선 방향이면 그림과 실제 맞는 방향이 어긋났음 → 둘 다 '눌린 바닥' 기준으로 맞춤 */
      const GSQ = 0.62, gDist = (dx, dy, q) => Math.hypot(dx, dy / (q || GSQ)), gAng = a => Math.atan2(Math.sin(a) / GSQ, Math.cos(a));
      function inZone(z, x, y) {
        const dx = x - z.x, dy = y - z.y, d = gDist(dx, dy);
        if (z.shape === 'circle') return d < z.r;
        if (z.shape === 'donut') return d < z.r && d > z.r2;
        if (z.shape === 'inv') return d > z.r;
        if (z.shape === 'sector') { let da = Math.atan2(dy / GSQ, dx) - gAng(z.a); while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; return d < z.r && Math.abs(da) < z.sp; }
        if (z.shape === 'rect') { const ca = Math.cos(z.a), sa = Math.sin(z.a), u = dx * ca + dy * sa, v = -dx * sa + dy * ca; return u > -z.w / 2 && u < z.L && Math.abs(v) < z.w / 2; }
        return false;
      }
      function drawZoneShape(c, z) {
        c.beginPath();
        if (z.shape === 'circle') c.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, Math.PI * 2);
        else if (z.shape === 'donut') { c.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, Math.PI * 2); c.ellipse(z.x, z.y, z.r2, z.r2 * 0.62, 0, 0, Math.PI * 2, true); }
        else if (z.shape === 'inv') { c.rect(z.x - 3000, z.y - 3000, 6000, 6000); c.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, Math.PI * 2, true); }
        else if (z.shape === 'sector') { const ga = gAng(z.a); c.moveTo(z.x, z.y); c.ellipse(z.x, z.y, z.r, z.r * GSQ, 0, ga - z.sp, ga + z.sp); c.closePath(); }
        else if (z.shape === 'rect') { c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.rect(-z.w / 2, -z.w / 2, z.L + z.w / 2, z.w); c.restore(); }
      }
      // 강제로 밀기: 벽에 부딪히면 wallStun 초 기절 (벽꿍)
      function knock(a, dist, wallStun) { G.bfx.push({ k: 'push', t: 0, a, left: dist, wallStun: wallStun || 0 }); }
      const PASSIVE = ['egg', 'stack'];
      function lunge(m) { const a = Math.atan2(G.py - m.y, G.px - m.x), d = Math.hypot(G.px - m.x, G.py - m.y), go = Math.max(0, Math.min(220, d - 80)); for (let i = 0; i < 10; i++) { const nx = m.x + Math.cos(a) * go / 10, ny = m.y + Math.sin(a) * go / 10; if (!canStand(G.map, nx, ny)) break; m.x = nx; m.y = ny; } Fx.dust(m.x, m.y, '#FF8A6A'); }   // 걷어차기 전에 휙 다가옴
      const HK = (m, k) => (m && m.def && m.def.jjHard && m.def.jjHard[k]) || 1;   // v224 진주성 왜장·우키타: 투사체 수(shot) · 부채꼴 넓이(fan) · 범위(range) · 피해(dmg)
      const fanA = (n0, sp0, m) => { const n = Math.round(n0 * HK(m, 'shot')), span = sp0 * (n0 - 1) * HK(m, 'fan'); return Array.from({ length: n }, (_, j) => n > 1 ? -span / 2 + j * span / (n - 1) : 0); };   // 원래 n0발·간격 sp0 → n0×shot 발 · 전체 폭×fan
      function newSkill2(m, k, a0, big) {
        const cx = m.x, cy = m.y - m.spr.h / 2, pa = Math.atan2(G.py - 24 - cy, G.px - cx), R = (big ? 1.25 : 1) * HK(m, 'range');
        switch (k) {
          // ── v295 이무기 새 기술 (충주던전_시안_v2 5-1) ──
          case 'wpillar': for (let i = 0; i < 3; i++) G.bfx.push({ k: 'later', m, t: 0, at: i * 0.45, fn: () => zone(m, { x: G.px, y: G.py, r: 85 * R, warn: 1.0, dmgK: 1.3, eff: ['air', 0.6] }) }); return true;   // 물기둥 (발밑 세 번)
          case 'venom': zone(m, { x: G.px, y: G.py, r: 115 * R, warn: 0.6, dmgK: 1.1, onHit: () => imPoison(3) }); return true;   // 맹독 폭발 (맞으면 3초 중독)
          case 'fangs': for (let i = 0; i < 3; i++) G.bfx.push({ k: 'later', m, t: 0, at: i * 0.3, fn: () => zone(m, { shape: 'sector', x: m.x, y: m.y, a: Math.atan2(G.py - m.y, G.px - m.x), sp: 0.55, r: 230 * R, warn: 0.35, dmgK: 0.8, onHit: () => { if ((G.imPsn || 0) > 0) { hitPlayer(m.atk * 0.8, m.lvl, m.el, m); float(G.px, G.py - 96, '독니 ×2!', '#7DFF6A'); } } }) }); return true;   // 독니 연타 (중독이면 피해 ×2)
          case 'tsunami': { const L = G.map.w * TS, lf = Math.random() < 0.5; zone(m, { shape: 'rect', x: lf ? 2 * TS : L - 2 * TS, y: G.py, a: lf ? 0 : Math.PI, L: L - 4 * TS, w: 170, warn: 1.4, dmgK: 1.8, eff: ['stun', 1], big: true }); return true; }   // 대해일 (방을 가로지르는 띠 · 위아래로 피함)
          case 'bubble': for (const o of fanA(3, 0.3, m)) eShot(m, cx, cy, pa + o, 240, 0.7, { r: 16, life: 3, color: '#9AE6FF', color2: '#FFFFFF', onHit: () => pCC('air', 1.5, m) }); return true;   // 물방울 감옥 (공중에 뜸)
          case 'fishes': zone(m, { x: G.px, y: G.py, r: 150 * R, warn: 2.0, dmgK: 1.7, eff: ['air', 0.8], big: true }); return true;   // 검은 물고기 떼 (2초 뒤 솟구침)
          case 'breath': { const a = Math.atan2(G.py - m.y, G.px - m.x), rr2 = 430 * R; zone(m, { shape: 'sector', x: m.x, y: m.y, a, sp: 0.42, r: rr2, warn: 0.8, dmgK: 1.6, big: true }); [0.45, 0.8].forEach(f => G.bfx.push({ k: 'later', m, t: 0, at: 0.85, fn: () => G.bfx.push({ k: 'field', sub: 'poison', m, x: m.x + Math.cos(a) * rr2 * f, y: m.y + Math.sin(a) * rr2 * f * 0.62, r: 95, t: 0, dur: 3, tick: 0 }) })); return true; }   // 흑룡의 숨결 (지나간 자리 3초 독불)
          case 'riverquake': for (let i = 0; i < 5; i++) G.bfx.push({ k: 'later', m, t: 0, at: i * 0.5, fn: () => zone(m, { x: G.px, y: G.py, r: 75, warn: 0.55, dmgK: i === 4 ? 1.4 : 0.9, eff: i === 4 ? ['air', 0.8] : null, tent: true }) }); return true;   // 강바닥 지진 (따라오며 5번 · 마지막에 띄움)
          // ── 투사체 ──
          case 'snipe': m.cast = { k: 'laser', t: 0, a: a0, x: cx, y: cy, L: 2400, w: 22, fast: true }; return true;   // 4 화면 끝 저격 (예고 1초 → 빠른 직선)
          case 'boomer': for (const o of fanA(3, 0.35, m)) eShot(m, cx, cy, pa + o, 420, 1.0, { r: 12, life: 2.6, upd: (s, dt) => { s.age = (s.age || 0) + dt; if (s.age > 1.05 && !s.back) { s.back = true; s.vx = -s.vx * 1.1; s.vy = -s.vy * 1.1; } } }); return true;   // 5 부메랑 (돌아올 때 또 맞음)
          case 'bounce': { let n = 0; const go = (x, y, a) => eShot(m, x, y, a, 380, 1.1, { r: 11, onHit: s => { if (++n < 4) { const t = G.mons.filter(q => !q.dead && q !== m).sort((p, q) => Math.hypot(p.x - G.px, p.y - G.py) - Math.hypot(q.x - G.px, q.y - G.py))[0]; if (t) G.bfx.push({ k: 'later', t: 0, at: 0.5, fn: () => { go(t.x, t.y - 30, Math.atan2(G.py - 24 - (t.y - 30), G.px - t.x)); } }); } } }); go(cx, cy, pa); return true; }   // 6 튕기는 불덩이 (근처 졸개에서 다시 날아옴)
          case 'homing': for (let i = 0; i < (big ? 3 : 2); i++) eShot(m, cx, cy, pa + (i - 0.5) * 1.2, 170, 1.0, { r: 13, life: 3.2, upd: (s, dt) => { const ta = Math.atan2(G.py - 24 - s.y, G.px - s.x), ca = Math.atan2(s.vy, s.vx); let da = ta - ca; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const na = ca + Math.max(-1.6 * dt, Math.min(1.6 * dt, da)), v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(na) * v; s.vy = Math.sin(na) * v; } }); return true;   // 7 유도탄 (천천히 따라옴)
          case 'split': eShot(m, cx, cy, pa, 300, 0.9, { r: 14, life: 0.8, upd: (s, dt) => { if (s.life - dt <= 0 && !s.done) { s.done = true; const n = big ? 7 : 5; for (let i = 0; i < n; i++) eShot(m, s.x, s.y, Math.atan2(s.vy, s.vx) + (i - (n - 1) / 2) * 0.32, 340, 0.8); } } }); return true;   // 8 분열탄
          case 'orb': eShot(m, cx, cy, pa, 150, 1.6, { r: 26, life: 3.6, onHit: () => pCC('stun', 1.2, m) }); return true;   // 9 느린 큰 구체 (맞으면 기절)
          case 'spiral': G.bfx.push({ k: 'spiral', m, t: 0, dur: 2.4, tick: 0, a: Math.random() * 6.28, dir: Math.random() < 0.5 ? 1 : -1 }); m.cast = { k: 'hold', t: 0, end: 2.4 }; return true;   // 10 회전 나선탄
          case 'volley': G.bfx.push({ k: 'volley', m, t: 0, dur: 2.0, tick: 0, a: pa }); m.cast = { k: 'hold', t: 0, end: 2.0 }; return true;   // 11 연발 사격 (한 방향)
          case 'web': for (let i = -1; i <= 1; i += 2) eShot(m, cx, cy, pa + i * 0.12, 460, 0.7, { r: 10, color: '#9AF0B0', onHit: () => pCC('root', 1.5, m) }); return true;   // 12 거미줄탄 (속박)
          case 'hush': eShot(m, cx, cy, pa, 420, 0.8, { r: 12, color: '#C8A8FF', onHit: () => pCC('silence', 2, m) }); return true;   // 13 침묵탄
          // ── v269 탄금대 용소 요괴 장군 새 기술 ──
          case 'charm': eShot(m, cx, cy, pa, 360, 0.6, { r: 14, color: '#FF8AD8', color2: '#FFFFFF', life: 2.4, onHit: () => pCC('charm', 2, m) }); return true;   // 구미호 홀림 (분홍 하트 · 2초 끌려감)
          case 'foxdash': for (let i = 0; i < 3; i++) G.bfx.push({ k: 'later', t: 0, at: i * 0.5, fn: () => { if (m.dead) return; for (let q = 0; q < 12; q++) { const a = Math.random() * 6.28, d = rand(160, 260), x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d; if (canStand(G.map, x, y)) { Fx.nova(m.x, m.y - 40, 50, ['fire', 'light']); m.x = x; m.y = y; break; } } const b = Math.atan2(G.py - 24 - (m.y - m.spr.h / 2), G.px - m.x); for (const o of [-0.25, 0.25]) eShot(m, m.x, m.y - m.spr.h / 2, b + o, 380, 0.7, { r: 11, color: '#7FD8FF', color2: '#FFFFFF' }); } }); return true;   // 구미호 혼령 질주 (3번 순간 돌진)
          case 'shadowleap': { const ox = m.x, oy = m.y; newSkill2(m, 'leap', a0, big); G.bfx.push({ k: 'later', t: 0, at: 2.2, fn: () => { if (m.dead) return; Fx.nova(m.x, m.y - 40, 60, ['dark', 'fire']); m.x = ox; m.y = oy; Fx.nova(ox, oy - 40, 60, ['dark', 'fire']); float(m.x, m.y - m.spr.h - 20, '제자리로!', '#7FD8FF', true); } }); return true; }   // 구미호 그림자 도약 → 2초 뒤 돌아감
          case 'tailchain': eShot(m, cx, cy, pa, 430, 0.6, { r: 12, color: '#E8F4FF', color2: '#7FD8FF', onHit: () => { G.texts.push({ x: G.px, y: G.py - 82, text: '꼬리 사슬! 멀리 떨어지세요', color: '#7FD8FF', t: 0 }); G.bfx.push({ k: 'later', t: 0, at: 1.5, fn: () => { if (!m.dead && Math.hypot(G.px - m.x, G.py - m.y) < 280) pCC('root', 1.5, m); else G.texts.push({ x: G.px, y: G.py - 82, text: '사슬을 끊었다!', color: '#9AF0B0', t: 0 }); } }); } }); return true;   // 구미호 꼬리 사슬
          case 'chargeslam': zone(m, { shape: 'sector', x: m.x, y: m.y, a: Math.atan2(G.py - m.y, G.px - m.x), sp: Math.PI / 2.4, r: 320 * R, warn: 1.6, dmgK: 2.4, eff: ['stun', 1] }); m.cast = { k: 'hold', t: 0, end: 1.6 }; return true;   // 도깨비 방망이 모아 내려치기
          case 'goblinshield': newSkill2(m, 'shieldup', a0, big); G.bfx.push({ k: 'later', t: 0, at: 3, fn: () => { if (!m.dead && m.shieldHp > 0) { float(m.x, m.y - m.spr.h - 20, '방패가 터진다!', '#FF5A4A', true); zone(m, { x: m.x, y: m.y, r: 230 * R, warn: 0.45, dmgK: 1.8 }); } } }); return true;   // 도깨비 방패 (3초 안에 못 깨면 터짐)
          case 'roar': eShot(m, cx, cy, pa, 520, 1.0, { r: 26, color: '#FF5A4A', color2: '#FFE45C', life: 1.6, onHit: () => { const P = G.pst || (G.pst = {}); P.curse = Math.max(P.curse || 0, 4); G.texts.push({ x: G.px, y: G.py - 82, text: '방어가 약해졌다!', color: '#FF8A8E', t: 0 }); } }); return true;   // 도깨비 고함 (4초 받는 피해 +15%)
          case 'tongue': eShot(m, cx, cy, pa, 760, 0.7, { r: 10, color: '#C9A878', color2: '#FFFFFF', life: 0.7, onHit: () => { pCC('slow', 2, m); m.tongueN = (m.tongueN || 0) + 1; if (m.tongueN >= 3) { m.tongueN = 0; pCC('stun', 1.6, m); G.texts.push({ x: G.px, y: G.py - 100, text: '꿀꺽! 삼켜졌다!', color: '#FFD23F', t: 0 }); G.bfx.push({ k: 'later', t: 0, at: 1.6, fn: () => { if (!m.dead) knock(Math.atan2(G.py - m.y, G.px - m.x), 280, 0); } }); } } }); return true;   // 불가사리 쇠혀 (3번 맞으면 삼켰다 뱉음)
          case 'ironeat': if ((m.grow || 0) >= 3) return false; m.grow = (m.grow || 0) + 1; m.atk = Math.round(m.atk * 1.1); m.cjCut = (m.cjCut || 0) + 0.05; m.sizeK = 1 + m.grow * 0.12; float(m.x, m.y - m.spr.h - 40, `쇠를 삼켰다! 더 커지고 단단해졌다 (${m.grow}/3)`, '#C9A878', true); Fx.nova(m.x, m.y - 40, 90, ['earth', 'earth']); return true;   // 불가사리 쇠 삼키기
          case 'quake': zone(m, { x: m.x, y: m.y, r: 270 * R, warn: 1.1, dmgK: 1.6, eff: ['stun', 0.6] }); G.shake = Math.max(G.shake, 8); return true;   // 불가사리 땅 울리기
          case 'grave': { let n = 0; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, x = G.px + Math.cos(a) * rand(120, 200), y = G.py + Math.sin(a) * rand(90, 150); if (!canStand(G.map, x, y)) continue; const q = makeMon({ name: '그림자 망령', img: m.def.img, h: 58, el: 'dark', kind: 'aggro', shape: 'slime', colors: { a: '#2A2440', b: '#1D2340', c: '#C8A8FF', d: '#FFFFFF' } }, Math.max(1, m.lvl - 60), false); q.x = q.hx = x; q.y = q.hy = y; q.noRespawn = true; q.aggro = true; G.mons.push(q); Fx.nova(x, y - 20, 50, ['dark', 'dark']); n++; } return n > 0; }   // 어둑시니 그림자 무덤
          case 'mist': eShot(m, cx, cy, pa, 170, 0.9, { r: 30, color: '#6A5A90', color2: '#C8A8FF', life: 3.4, onHit: () => { pCC('slow', 2.5, m); const P = G.pst || (G.pst = {}); P.curse = Math.max(P.curse || 0, 3); } }); return true;   // 어둑시니 슬픈 안개
          case 'mother': { if (G.mons.some(q => q.cjMother && !q.dead)) return false; const x = m.x + (Math.random() < 0.5 ? -170 : 170), y = m.y + 30; if (!canStand(G.map, x, y)) return false; const q = makeMon({ name: '어둠 어멈', img: m.def.img, h: 110, el: 'dark', kind: 'aggro', shape: 'golem', colors: { a: '#3A2A60', b: '#1D2340', c: '#E8DCFF', d: '#FF4A8A' } }, m.lvl, false); q.x = q.hx = x; q.y = q.hy = y; q.noRespawn = true; q.aggro = true; q.cjMother = true; G.mons.push(q); Fx.nova(x, y - 40, 90, ['dark', 'dark']); return true; }   // 어둑시니 어둠 어멈
          case 'fearhand': zone(m, { x: m.x, y: m.y, r: 230 * R, warn: 1.5, dmgK: 1.0, eff: ['fear', 1] }); return true;   // 어둑시니 공포의 손길 (가까이 있으면 공포)
          case 'crows': newSkill2(m, 'tele', a0, big); G.bfx.push({ k: 'later', t: 0, at: 0.35, fn: () => { if (!m.dead) newSkill2(m, 'spin', a0, big); } }); return true;   // 어둑시니 까마귀 떼 (순간이동 → 둘레 폭풍)
          case 'scare': for (let i = -1; i <= 1; i++) eShot(m, cx, cy, pa + i * 0.25, 380, 0.6, { r: 10, color: '#FF8A8E', onHit: () => pCC('fear', 1.4, m) }); return true;   // 14 공포탄 (매혹 대신)
          case 'harpoon': m.cast = { k: 'hook', t: 0, a: a0, x: cx, y: cy, L: 620 * HK(m, 'range'), both: true }; return true;   // 16 작살 (맞으면 보스도 다가옴)
          // ── 바닥 범위 ──
          case 'donut': zone(m, { shape: 'donut', x: m.x, y: m.y, r: 300 * R, r2: 95, warn: 1.0, dmgK: 1.5 }); return true;   // 19 도넛 (보스 가까이가 안전)
          case 'cage': G.bfx.push({ k: 'cage', m, x: G.px, y: G.py, r: 150 * HK(m, 'range'), t: 0, warn: 0.7, dur: 3.5 }); return true;   // 20 고리 감옥 (테두리 닿으면 기절)
          case 'cross': { const x = G.px, y = G.py, a = Math.random() < 0.5 ? 0 : Math.PI / 4; for (let i = 0; i < 4; i++) zone(m, { shape: 'rect', x, y, a: a + i * Math.PI / 2, L: 520, w: 60 * R, warn: 1.0, dmgK: 1.4 }); return true; }   // 21 십자·X자
          case 'chain': { const n = 6, g = HK(m, 'range'); for (let i = 0; i < n; i++) zone(m, { x: cx + Math.cos(pa) * (90 + i * 95) * g, y: m.y + Math.sin(pa) * (90 + i * 95) * g, r: 80 * R, warn: 0.6 + i * 0.22, dmgK: 1.2 }); return true; }   // 22 차례 폭발 줄
          case 'meteor': zone(m, { x: G.px, y: G.py, r: 230 * R, warn: 1.8, dmgK: 2.4, big: true }); return true;   // 23 운석 낙하
          case 'poison': G.bfx.push({ k: 'field', sub: 'poison', m, x: G.px, y: G.py, r: 120 * R, t: 0, dur: 6, tick: 0 }); return true;   // 24 독 장판
          case 'swamp': G.bfx.push({ k: 'field', sub: 'swamp', m, x: G.px, y: G.py, r: 150 * R, t: 0, dur: 6, tick: 0 }); return true;   // 25 늪 (느려짐)
          case 'ice': G.bfx.push({ k: 'field', sub: 'ice', m, x: G.px, y: G.py, r: 190 * R, t: 0, dur: 7, tick: 0 }); return true;   // 26 얼음 (미끄러짐)
          case 'safe': { let sx = G.px, sy = G.py; for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28, d = rand(180, 320), x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d * 0.7; if (canStand(G.map, x, y)) { sx = x; sy = y; break; } } zone(m, { shape: 'inv', x: sx, y: sy, r: 85, warn: 2.6, dmgK: 1.8, big: true, safe: true }); return true; }   // 31 안전지대 하나
          case 'tentacle': for (let i = 0; i < (big ? 3 : 2); i++) G.bfx.push({ k: 'later', t: 0, at: i * 0.7, fn: () => zone(m, { x: G.px, y: G.py, r: 70, warn: 0.8, dmgK: 1.3, eff: ['air', 0.6], tent: true }) }); return true;   // 32 땅속 촉수 (발밑)
          case 'sweep': zone(m, { shape: 'sector', x: m.x, y: m.y, a: Math.atan2(G.py - m.y, G.px - m.x), sp: Math.PI / 2, r: 260 * R, warn: 0.8, dmgK: 1.5 }); return true;   // 33 반원 휩쓸기
          case 'spin': G.bfx.push({ k: 'spin', m, t: 0, dur: 3, r: 150 * R, tick: 0 }); return true;   // 34 회전 칼날 (보스 둘레 3초)
          // ── 이동기 ──
          case 'leap': m.cast = { k: 'leap', t: 0, tx: G.px, ty: G.py }; m.inv2 = 1.05; m.hidden = true; return true;   // 38 도약 착지 (그림자 예고 → 띄움)
          case 'burrow': m.cast = { k: 'burrow', t: 0 }; m.hidden = true; m.inv2 = 1.9; Fx.dust(m.x, m.y, 'rgba(176,122,69,.9)'); return true;   // 39 땅굴
          case 'stealth': m.stealth = 3; m.spdB = m.spdB || m.spd; m.spd = m.spdB * 1.4; return true;   // 40 투명 접근 (발자국)
          case 'tele': { let p = null; for (let i = 0; i < 20 && !p; i++) { const a = Math.random() * 6.28, d = rand(140, 380), x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d * 0.7; if (canStand(G.map, x, y)) p = { x, y }; } if (!p) return false; zone(m, { x: p.x, y: p.y, r: 130 * R, warn: 1.3, dmgK: 1.4, tele: true }); return true; }   // 41 맵 아무 곳 순간이동
          case 'kick': lunge(m); m.cast = { k: 'kick', t: 0, a: Math.atan2(G.py - m.y, G.px - m.x), dist: 300, ws: 1.0 }; return true;   // 42 걷어차기 (멀리 날림)
          case 'bash': lunge(m); m.cast = { k: 'kick', t: 0, a: Math.atan2(G.py - m.y, G.px - m.x), dist: 190, ws: 1.6 }; return true;   // 43 벽꿍 (벽에 닿으면 오래 기절)
          case 'headbutt': { const a = Math.atan2(G.py - m.y, G.px - m.x), v = 520; m.cast = { k: 'charge', t: 0.3, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, air: true }; return true; }   // 44 박치기 (띄움)
          // ── 소환 ──
          case 'turret': for (let i = 0; i < (big ? 3 : 2); i++) { const a = Math.random() * 6.28, x = G.px + Math.cos(a) * 220, y = G.py + Math.sin(a) * 150; if (!canStand(G.map, x, y)) continue; const q = makeMon({ name: '포탑', img: m.def.img, h: 40, el: m.el, kind: 'shoot', shape: 'golem', colors: m.def.colors }, Math.max(1, m.lvl - 5), false); q.x = q.hx = x; q.y = q.hy = y; q.spd = 0; q.noRespawn = true; q.turret = 10; q.max = q.hp = Math.round(q.max * 2); q.aggro = true; G.mons.push(q); } return true;   // 47 포탑 (10초)
          case 'phalanx': G.bfx.push({ k: 'phalanx', m, t: 0, dur: 3.2, a: pa, x: cx - Math.cos(pa) * 40, y: m.y - Math.sin(pa) * 40, L: 520 * HK(m, 'range'), hit: false }); return true;   // 49 병사 벽 돌격 (밀어냄)
          case 'shadow': { const x = G.px + rand(-260, 260), y = G.py + rand(-160, 160); if (!canStand(G.map, x, y)) return false; m.shadow = { x, y, t: 7 }; Fx.nova(x, y - 40, 60, ['dark', 'dark']); return true; }   // 50 그림자 (7초 동안 부채·링을 같이 씀)
          case 'healer': for (let i = 0; i < 2; i++) { const x = m.x + (i ? 160 : -160), y = m.y + 40; if (!canStand(G.map, x, y)) continue; const q = makeMon({ name: '회복 정령', img: m.def.img, h: 50, el: 'light', kind: 'aggro', shape: 'slime', colors: { a: '#9AF0B0', b: '#3DDC84', c: '#FFFFFF', d: '#FFFFFF' } }, m.lvl, false); q.x = q.hx = x; q.y = q.hy = y; q.spd = 40; q.noRespawn = true; q.healer = m; q.healT = 1.5; q.aggro = true; G.mons.push(q); } return true;   // 52 회복 정령
          case 'orbit': G.bfx.push({ k: 'orbit', m, t: 0, dur: 6, a: 0, cd: 0 }); return true;   // 53 도는 위성 공
          // ── 방어 ──
          case 'shieldup': m.shieldHp = m.shieldMax = Math.round(m.max * 0.12); m.shieldT = m.shieldT0 = 6; float(m.x, m.y - m.spr.h - 40, '보호막!', '#FFD23F', true); return true;   // 56 보호막 (먼저 깨야 함)
          case 'guard': m.guard = { t: 4, a: Math.atan2(G.py - m.y, G.px - m.x) }; return true;   // 57 방패 들기 (앞쪽 공격 막음 → 옆·뒤로)
          case 'rewind': { if (m.rewound || !m.hist || m.hist.length < 10) return false; const h = m.hist[0]; m.rewound = true; Fx.nova(m.x, m.y - 40, 90, ['light', 'light']); m.x = h.x; m.y = h.y; m.hp = Math.max(m.hp, h.hp); Fx.nova(m.x, m.y - 40, 90, ['light', 'light']); float(m.x, m.y - m.spr.h - 40, '시간을 되돌렸다!', '#FFD23F', true); return true; }   // 60 되감기 (3초 전 위치·피 · 한 번)
          case 'drain': m.drainT = 6; float(m.x, m.y - m.spr.h - 40, '흡혈!', '#FF4A3A', true); return true;   // 61 흡혈 (6초 동안 맞히면 회복)
          case 'bloodpool': m.inv2 = 2; m.poolT = 2; m.spdB = m.spdB || m.spd; m.spd = m.spdB * 1.3; return true;   // 62 피 웅덩이 (2초 무적·빠르게)
          // ── 공간·조건 ──
          case 'dark': G.bfx.push({ k: 'dark', m, t: 0, dur: 4.5 }); return true;   // 65 어둠 (시야 좁아짐)
          case 'deathmark': G.bfx.push({ k: 'dmark', m, t: 0, dur: 3, acc: 0 }); return true;   // 66 데스마크 (3초 동안 받은 피해만큼 마지막에 더)
          case 'mend': G.mons.forEach(q => { if (!q.dead && q !== m && !q.boss) { q.hp = q.max; Fx.nova(q.x, q.y - 30, 40, ['light', 'light']); } }); m.hp = Math.min(m.max, m.hp + Math.round(m.max * 0.05)); return true;   // 74 부하 모두 회복
        }
        return false;
      }
      function newCastTick2(m, c, dt) {
        if (c.k === 'hold') { if (c.t >= c.end) m.cast = null; return true; }
        if (c.k === 'leap') { if (c.t >= 1.0 && !c.done) { c.done = true; m.hidden = false; if (canStand(G.map, c.tx, c.ty)) { m.x = c.tx; m.y = c.ty; } const z = { shape: 'circle', x: m.x, y: m.y, r: 140 }; if (inZone(z, G.px, G.py)) { hitPlayer(m.atk * 1.6, m.lvl, m.el, m); pCC('air', 0.8, m); } Fx.nova(m.x, m.y - 10, 140, [m.el || 'earth', 'earth']); G.shake = Math.max(G.shake, 10); } if (c.t >= 1.3) m.cast = null; return true; }
        if (c.k === 'burrow') { if (c.t < 1.4) { if (Math.floor(c.t * 10) !== Math.floor((c.t - dt) * 10)) Fx.dust(G.px + rand(-20, 20), G.py, 'rgba(176,122,69,.9)'); c.tx = G.px; c.ty = G.py; } else if (!c.done) { c.done = true; zone(m, { x: c.tx, y: c.ty, r: 105, warn: 0.5, dmgK: 1.5, eff: ['air', 0.6], pop: true }); } if (c.t >= 2.0) { m.hidden = false; if (canStand(G.map, c.tx, c.ty)) { m.x = c.tx; m.y = c.ty; } m.cast = null; } return true; }
        if (c.k === 'kick') { if (c.t >= 0.6 && !c.done) { c.done = true; const z = { shape: 'sector', x: m.x, y: m.y, a: c.a, sp: 0.9, r: 190 }; if (inZone(z, G.px, G.py)) { hitPlayer(m.atk * 1.2, m.lvl, m.el, m); knock(Math.atan2(G.py - m.y, G.px - m.x), c.dist, c.ws); } Fx.nova(m.x + Math.cos(c.a) * 80, m.y + Math.sin(c.a) * 50, 60, [m.el || 'earth', 'earth']); } if (c.t >= 0.9) m.cast = null; return true; }
        return false;
      }
      function bfxTick2(f, dt) {   // true/false = 남김/지움 · undefined = 내 것이 아님
        const m = f.m;
        if (f.k === 'later') { if (f.t >= f.at) { if (!m || !m.dead) f.fn(); return false; } return true; }
        if (f.k === 'push') {   // v207 밀려날 때도 6점씩 나눠 벽 확인 (벽 너머로 날아가지 않게)
          const step = Math.min(f.left, 900 * dt), n = Math.max(1, Math.ceil(step / 6)), ss = step / n;
          for (let i = 0; i < n; i++) { const nx = G.px + Math.cos(f.a) * ss, ny = G.py + Math.sin(f.a) * ss; if (!canStand(G.map, nx, ny)) { if (f.wallStun) { G.pst = G.pst || {}; G.pst.ccImm = 0; pCC('stun', f.wallStun); G.shake = 10; float(G.px, G.py - 100, '벽에 쾅!', '#FFD23F'); } return false; } G.px = nx; G.py = ny; f.left -= ss; }
          return f.left > 0;
        }
        if (m && m.dead) return false;
        if (f.k === 'zone') {
          if (f.t >= f.warn && !f.done) { f.done = true; const hit = inZone(f, G.px, G.py);
            if (f.tele) { m.x = f.x; m.y = f.y; Fx.nova(f.x, f.y - 40, 80, [m.el || 'dark', 'dark']); }
            if (hit) { hitPlayer(m.atk * f.dmgK, m.lvl, m.el, m); if (f.eff) pCC(f.eff[0], f.eff[1], m); if (f.onHit) f.onHit(m); }
            else if (G.tgK && !G.dead && Math.hypot(G.px - f.x, G.py - f.y) < (f.r || f.L || 150) + 90) tgGauge(8);   // v327 아슬아슬하게 피함 → 반격 게이지   // v295 onHit (이무기 맹독·독니)
            if (f.shape !== 'inv') Fx.nova(f.x, f.y - 10, Math.min(260, f.r || f.L || 100), [m.el || 'fire', 'fire']); else { G.flash = 0.3; for (let i = 0; i < 8; i++) Fx.nova(G.px + rand(-W / 2, W / 2), G.py + rand(-H / 2, H / 2), 60, [m.el || 'fire', 'fire']); }
            if (f.big) G.shake = Math.max(G.shake, 10); }
          return f.t < f.warn + 0.25;
        }
        if (f.k === 'spiral') { if ((f.tick -= dt) <= 0) { f.tick = 0.11; f.a += 0.38 * f.dir; const n = Math.round(3 * HK(m, 'shot')); for (let i = 0; i < n; i++) eShot(m, m.x, m.y - m.spr.h / 2, f.a + i * Math.PI * 2 / n, 260, 0.6, { r: 8 }); } return f.t < f.dur; }
        if (f.k === 'volley') { if ((f.tick -= dt) <= 0) { f.tick = 0.09; const sh = HK(m, 'shot'), fw = 0.18 * HK(m, 'fan'); for (let i = 0; i < sh; i++) eShot(m, m.x, m.y - m.spr.h / 2, f.a + rand(-fw, fw), 520, 0.5, { r: 7 }); } return f.t < f.dur; }
        if (f.k === 'cage') { if (f.t > f.warn) { const d = gDist(G.px - f.x, G.py - f.y); if (Math.abs(d - f.r) < 14 && !f.hit) { f.hit = true; pCC('stun', 1.5, m); hitPlayer(m.atk * 0.8, m.lvl, m.el, m); } } return f.t < f.warn + f.dur; }
        if (f.k === 'field') { const inside = Math.hypot(G.px - f.x, (G.py - f.y) / 0.62) < f.r;
          if (inside && (f.tick -= dt) <= 0) { f.tick = 0.5; if (f.sub === 'poison') { if (ST.psnHeal) { const hh = Math.max(1, Math.round(ST.hp * ST.psnHeal / 100)); S.hp = Math.min(ST.hp, S.hp + hh); G.texts.push({ x: G.px, y: G.py - 70, text: '약봉지 +' + hh, color: '#7DFFC4', t: 0 }); } else hitPlayer(m.atk * 0.35, m.lvl, m.el, m); } /* v302 붉은 조복: 독 구름 = 회복 */ if (f.sub === 'swamp') pCC('slow', 1.0, m); }
          if (f.sub === 'ice') { if (inside) { if (G.moving) G.slideV = { x: (G.px - (G.lastPx == null ? G.px : G.lastPx)) / Math.max(dt, 0.001), y: (G.py - (G.lastPy == null ? G.py : G.lastPy)) / Math.max(dt, 0.001) }; else if (G.slideV) { movePlayer(G.slideV.x * dt, G.slideV.y * dt); G.slideV.x *= Math.pow(0.35, dt); G.slideV.y *= Math.pow(0.35, dt); } } else G.slideV = null; G.lastPx = G.px; G.lastPy = G.py; }
          return f.t < f.dur; }
        if (f.k === 'spin') { if ((f.tick -= dt) <= 0) { f.tick = 0.4; if (Math.hypot(G.px - m.x, (G.py - m.y) / 0.62) < f.r) hitPlayer(m.atk * 0.5, m.lvl, m.el, m); } return f.t < f.dur; }
        if (f.k === 'phalanx') { const sp = 170, adv = f.t * sp, ox = f.x + Math.cos(f.a) * adv, oy = f.y + Math.sin(f.a) * adv, px = -Math.sin(f.a), py = Math.cos(f.a); f.ox = ox; f.oy = oy;
          if (!f.hit) { const u = (G.px - ox) * Math.cos(f.a) + (G.py - oy) * Math.sin(f.a), v = (G.px - ox) * px + (G.py - oy) * py; if (Math.abs(u) < 22 && Math.abs(v) < f.L / 2) { f.hit = true; hitPlayer(m.atk * 1.0, m.lvl, m.el, m); knock(f.a, 200, 0.8); } }
          return f.t < f.dur; }
        if (f.k === 'orbit') { f.a += dt * 2.6; const x = m.x + Math.cos(f.a) * 150, y = m.y - 20 + Math.sin(f.a) * 95; f.ox = x; f.oy = y; if ((f.cd -= dt) <= 0 && Math.hypot(G.px - x, G.py - 20 - y) < 34) { f.cd = 1; hitPlayer(m.atk * 0.9, m.lvl, m.el, m); Fx.nova(x, y, 40, [m.el || 'light', 'light']); } return f.t < f.dur; }
        if (f.k === 'dark') return f.t < f.dur;
        if (f.k === 'dmark') { if (f.t >= f.dur) { const d = Math.round(f.acc * 1.0 + m.atk * 0.5); G.dmark = null; hitPlayer(d, m.lvl, m.el, m); Fx.nova(G.px, G.py - 30, 70, ['dark', 'dark']); float(G.px, G.py - 100, '데스마크 폭발!', '#FF4A3A'); return false; } G.dmark = f; return true; }
        return undefined;
      }
      /* v358 선생님 12/15: 즉사기가 없던 보스(광개토대왕·와키자카·히데요시·저승 대왕)에게 「죽음의 표식」 — 체력 50%·20% · 4초 시전(보스 무적)
       *  땅에 빛 동그라미 하나 → 끝날 때 그 안에 있으면 삶, 밖이면 즉사 */
      const DOOM_NEW = { sx: 1, ys: 1, bs: 1, hell: 1 };
      function gdoomTick(m, dt) {
        if (m.dgRole !== 'boss' || m.isClone || !DOOM_NEW[dgKeyOf(G.map && G.map.M)]) return false;
        if (!m.gdq) m.gdq = DGT.doomAt.slice();
        if (!m.gdoom) {
          if (!m.gdq.length || m.hp > m.max * m.gdq[0] || G.dead) return false;
          m.gdq.shift(); let x = G.px, y = G.py;
          for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = rand(220, 380), tx = m.x + Math.cos(a) * r, ty = m.y + Math.sin(a) * r * 0.7; if (walkable(tx, ty) && Math.hypot(tx - G.px, ty - G.py) > 160) { x = tx; y = ty; break; } }
          m.gdoom = { t: 0, x, y }; m.cast = null; m.slam = null; G.gdoom = m.gdoom;
          G.title = { t: 0, text: '☠ 죽음의 표식!', sub: `${DGT.doomT}초 안에 빛 동그라미 안으로 들어가요!` }; G.shake = 8; float(m.x, m.y - m.spr.h - 40, '죽음의 표식!', '#FF4A3A', true);
        }
        const J = m.gdoom; J.t += dt; m.inv2 = Math.max(m.inv2 || 0, 0.2); m.cast = null; m.slam = null;
        if (J.t < DGT.doomT) return true;
        m.gdoom = null; G.gdoom = null; m.inv2 = 0; m.skCd = 1.4; G.flash = 0.7; G.shake = 16; Fx.nova(m.x, m.y - 30, 480, ['dark', 'dark']);
        if (G.dead) return true;
        if (Math.hypot(G.px - J.x, (G.py - J.y) / 0.62) < DGT.doomR) float(G.px, G.py - 90, '피했다!', '#9AF0B0', true);
        else if (godOn()) float(G.px, G.py - 90, '즉사기! (무적 아이디라 버팀)', '#FF4A3A', true);
        else { G.inv = 0; S.hp = 0; G.texts.push({ x: G.px, y: G.py - 70, text: '즉사!', color: '#FF4A3A', t: 0, big: true }); die(); }
        return true;
      }
      function drawGdoom(c, now) {
        const J = G.gdoom; if (!J) return; if (!G.mons.some(q => q.gdoom === J && !q.dead)) { G.gdoom = null; return; }
        const k = Math.min(1, J.t / DGT.doomT), pul = 0.5 + 0.5 * Math.sin(now / 120);
        c.save(); c.fillStyle = `rgba(30,0,20,${0.25 + 0.25 * k})`; c.fillRect(cam.x, cam.y, W, H);
        c.globalAlpha = 0.5 + 0.4 * pul; c.fillStyle = 'rgba(154,240,176,.35)'; c.strokeStyle = '#9AF0B0'; c.lineWidth = 5;
        c.beginPath(); c.ellipse(J.x, J.y, DGT.doomR, DGT.doomR * 0.62, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.globalAlpha = 1; c.font = '18px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFE45C';
        const tx = `여기로! ${Math.max(0, DGT.doomT - J.t).toFixed(1)}`; c.strokeText(tx, J.x, J.y - DGT.doomR * 0.62 - 10); c.fillText(tx, J.x, J.y - DGT.doomR * 0.62 - 10); c.restore();
      }
      function monTick2(m, dt) {   // 보스·소환물 매 프레임 (true = 이번 프레임 행동 끝)
        if (gdoomTick(m, dt)) return true;   // v358 죽음의 표식
        if (m.hist !== undefined || (m.def.skills || []).includes('rewind')) { m.histT = (m.histT || 0) - dt; if (m.histT <= 0) { m.histT = 0.25; (m.hist = m.hist || []).push({ x: m.x, y: m.y, hp: m.hp }); if (m.hist.length > 12) m.hist.shift(); } }
        if (m.eggT > 0) { m.eggT -= dt; if (m.eggT <= 0) { m.hp = Math.round(m.max * 0.5); float(m.x, m.y - m.spr.h - 30, '알에서 다시 태어났다!', '#FF9A3D', true); Fx.nova(m.x, m.y - 40, 120, ['fire', 'light']); } return true; }
        if (m.hidden) return true;
        if (m.stealth > 0) { m.stealth -= dt; if (Math.floor(m.stealth * 4) !== Math.floor((m.stealth + dt) * 4)) Fx.dust(m.x, m.y, 'rgba(255,255,255,.7)'); if (m.stealth <= 0 || Math.hypot(G.px - m.x, G.py - m.y) < 70) { m.stealth = 0; m.spd = m.spdB || m.spd; m.slam = { t: 0.3, x: m.x, y: m.y - 20 }; m.slamRo = 110; } }
        if (m.poolT > 0) { m.poolT -= dt; if (m.poolT <= 0) m.spd = m.spdB || m.spd; }
        if (m.shieldT > 0) { m.shieldT -= dt; if (m.shieldT <= 0) m.shieldHp = 0; }
        if (m.shCd > 0) m.shCd -= dt;   // v271 보호막 기술 따로 쿨타임 (기술 쓰는 중에도 시간이 흐름)
        if (m.guard) { m.guard.t -= dt; if (m.guard.t <= 0) m.guard = null; }
        if (m.drainT > 0) m.drainT -= dt;
        if (m.shadow) { m.shadow.t -= dt; if (m.shadow.t <= 0) m.shadow = null; }
        if (m.turret) { m.turret -= dt; if (m.turret <= 0) { m.dead = true; m.noRespawn = true; Fx.death(m.x, m.y - 20, m.def.colors, false); return true; } }
        if (m.healer) { if (m.healer.dead) { m.dead = true; return true; } if ((m.healT -= dt) <= 0) { m.healT = 1.5; const b = m.healer; b.hp = Math.min(b.max, b.hp + Math.round(b.max * 0.025)); m.beam = 0.4; float(b.x, b.y - b.spr.h - 20, '+회복', '#3DDC84'); } if (m.beam > 0) m.beam -= dt; }
        if (m.def.phase2 && !m.ph2 && m.hp <= m.max * (m.def.phase2.at || 0.5)) { m.ph2 = true; m.skl = m.def.phase2.skills; m.inv2 = 1.5; G.title = { t: 0, text: m.name + ' 2단계!', sub: m.def.phase2.say || '모습이 바뀌었다! 새로운 기술을 쓴다' }; G.flash = 0.4; G.shake = 12; Fx.nova(m.x, m.y - 40, 160, [m.el || 'dark', 'dark']); }   // 71 2페이즈 변신
        return false;
      }
      // 보스가 맞을 때 (보호막·방패) — 남은 피해를 돌려줌
      function monGuard(m, dmg) {
        if (m.guard) { const a = Math.atan2(G.py - m.y, G.px - m.x), fa = m.guard.a != null ? m.guard.a : (m.guard.a = a); let da = a - fa; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; if (Math.abs(da) < 1.05) { immTxt(m, '방패로 막았다!', '#FFD23F'); return 0; } }
        if (m.shieldHp > 0) { const k = Math.min(m.shieldHp, dmg); m.shieldHp -= k; dmg -= k; if (m.shieldHp <= 0) { m.shieldT = 0; float(m.x, m.y - m.spr.h - 30, '보호막이 깨졌다!', '#FFD23F', true); } }
        return dmg;
      }
      function drawBossFx2(c, f, now) {
        if (f.k === 'zone' && Fx.bZoneFill && !f.safe) { const k = Math.min(1, f.t / f.warn), el = f.m && f.m.el;   // v290 바닥 예고 그림 연출 (bossfx.js)
          if (f.shape === 'circle') { Fx.slamWarn(c, f.x, f.y, f.r, k, now, el); return true; }
          const R = f.shape === 'rect' ? f.L + f.w : f.shape === 'inv' ? 700 : f.r; c.save(); drawZoneShape(c, f); c.clip('evenodd'); Fx.bZoneFill(c, f.x, f.y, R, k, now, el); c.restore();
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6 + 0.4 * k; c.strokeStyle = Math.floor(now / 90) % 2 ? '#FFE45C' : '#FF3D4A'; c.lineWidth = 3 + 2 * k; drawZoneShape(c, f); c.stroke(); return true; }
        if (f.k === 'zone') { const k = Math.min(1, f.t / f.warn); c.globalAlpha = 0.25 + 0.4 * k; c.fillStyle = f.safe ? 'rgba(255,74,58,.35)' : 'rgba(255,74,58,.28)'; c.strokeStyle = '#FF4A3A'; c.lineWidth = 3; drawZoneShape(c, f); c.fill('evenodd'); c.stroke();
          if (f.safe) { c.globalAlpha = 1; c.strokeStyle = '#3DDC84'; c.lineWidth = 5; c.beginPath(); c.ellipse(f.x, f.y, f.r, f.r * 0.62, 0, 0, Math.PI * 2); c.stroke(); c.font = 'bold 18px "Jua", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#3DDC84'; c.strokeText('여기로!', f.x, f.y - 10); c.fillText('여기로!', f.x, f.y - 10); }
          if (f.shape === 'circle' && !f.safe) { c.globalAlpha = 0.6; c.fillStyle = 'rgba(255,210,63,.45)'; c.beginPath(); c.ellipse(f.x, f.y, f.r * k, f.r * 0.62 * k, 0, 0, Math.PI * 2); c.fill(); } return true; }
        if (f.k === 'cage' && Fx.bCage) { Fx.bCage(c, f.x, f.y, f.r, f.t > f.warn, Math.min(1, f.t / f.warn), now); return true; }
        if (f.k === 'cage') { const on = f.t > f.warn; c.globalAlpha = on ? 0.9 : 0.4; c.strokeStyle = '#B07AFF'; c.lineWidth = on ? 10 : 4; c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.stroke(); if (on) { c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.stroke(); } return true; }
        if (f.k === 'field' && Fx.bField) { Fx.bField(c, f.x, f.y, f.r, f.sub === 'poison' && f.m && f.m.def.el === 'fire' ? 'fire' : f.sub, Math.min(1, (f.dur - f.t) / 0.6, f.t / 0.3), now); return true; }
        if (f.k === 'field') { const col = f.sub === 'poison' && f.m && f.m.def.el === 'fire' ? ['rgba(255,110,40,.34)', '#FF8A3D'] : { poison: ['rgba(140,220,60,.32)', '#8CDC3C'], swamp: ['rgba(90,70,40,.38)', '#7A5A2A'], ice: ['rgba(154,230,255,.35)', '#9AE6FF'] }[f.sub]; /* v224 고바야카와(불) = 불길 장판 */ const fade = Math.min(1, (f.dur - f.t) / 0.6); c.globalAlpha = fade; c.fillStyle = col[0]; c.strokeStyle = col[1]; c.lineWidth = 2; c.beginPath(); c.ellipse(f.x, f.y, f.r, f.r * 0.62, 0, 0, Math.PI * 2); c.fill(); c.stroke(); return true; }
        if (f.k === 'spin' && Fx.bSpin) { Fx.bSpin(c, f.m.x, f.m.y, f.r, now, f.m.el); return true; }
        if (f.k === 'spin') { c.globalAlpha = 0.5; c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(f.m.x, f.m.y, f.r, f.r * 0.62, 0, now / 120 + i * 2.1, now / 120 + i * 2.1 + 0.9); c.stroke(); } return true; }
        if (f.k === 'phalanx' && f.ox != null) { const px = -Math.sin(f.a), py = Math.cos(f.a); for (let i = -5; i <= 5; i++) { const x = f.ox + px * i * f.L / 11, y = f.oy + py * i * f.L / 11; c.globalAlpha = 1; c.fillStyle = '#5A3A22'; c.fillRect(x - 8, y - 34, 16, 30); c.fillStyle = '#C0A060'; c.fillRect(x - 10, y - 40, 20, 8); c.strokeStyle = '#E0E8F0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x + Math.cos(f.a) * 34, y - 30 + Math.sin(f.a) * 34); c.stroke(); } return true; }
        if (f.k === 'orbit' && f.ox != null && Fx.bOrbit) { Fx.bOrbit(c, f.ox, f.oy, now); return true; }
        if (f.k === 'orbit' && f.ox != null) { c.globalAlpha = 1; const g = c.createRadialGradient(f.ox, f.oy, 2, f.ox, f.oy, 24); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, 'rgba(255,210,63,0)'); c.fillStyle = g; c.beginPath(); c.arc(f.ox, f.oy, 24, 0, Math.PI * 2); c.fill(); return true; }
        if (f.k === 'dark') { const k = Math.min(1, f.t / 0.4) * Math.min(1, (f.dur - f.t) / 0.4); c.globalAlpha = 0.92 * k; c.fillStyle = '#05060F'; c.beginPath(); c.rect(G.px - 3000, G.py - 3000, 6000, 6000); c.arc(G.px, G.py - 24, 170, 0, Math.PI * 2, true); c.fill('evenodd'); return true; }
        if (f.k === 'dmark') { if (Fx.bMark) Fx.bMark(c, G.px, G.py, f.dur - f.t, now); c.globalAlpha = 1; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('☠', G.px, G.py - 104); c.font = 'bold 14px "Jua", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; c.fillStyle = '#FF4A3A'; const t = '데스마크 ' + Math.max(0, f.dur - f.t).toFixed(1); c.strokeText(t, G.px, G.py - 128); c.fillText(t, G.px, G.py - 128); return true; }
        return false;
      }
      function drawMonFx2(c, m, now) {   // 보스 위에 그리는 것 (보호막·방패·알·그림자·회복 줄·도약 그림자)
        c.save();
        if (m.shieldHp > 0) { c.globalAlpha = 0.45 + 0.15 * Math.sin(now / 150); c.strokeStyle = '#FFD23F'; c.fillStyle = 'rgba(255,210,63,.12)'; c.lineWidth = 4; c.beginPath(); c.ellipse(m.x, m.y - m.spr.h / 2, m.spr.w * 0.45 + 20, m.spr.h * 0.55 + 10, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
        if (m.guard) { const fa = m.guard.a != null ? m.guard.a : Math.atan2(G.py - m.y, G.px - m.x); c.globalAlpha = 0.85; c.strokeStyle = '#C0C8D8'; c.lineWidth = 10; c.beginPath(); c.arc(m.x, m.y - m.spr.h / 2, m.spr.w * 0.45 + 18, fa - 1.0, fa + 1.0); c.stroke(); }
        if (m.eggT > 0) { c.globalAlpha = 0.95; c.fillStyle = '#F5E2B8'; c.strokeStyle = '#FF9A3D'; c.lineWidth = 4; c.beginPath(); c.ellipse(m.x, m.y - 60, 55, 70, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.font = 'bold 16px "Jua", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#FF4A3A'; c.fillText(m.eggT.toFixed(1), m.x, m.y - 55); }
        if (m.shadow) { c.globalAlpha = 0.55; c.fillStyle = '#140A24'; c.beginPath(); c.ellipse(m.shadow.x, m.shadow.y - 50, 28, 55, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#B07AFF'; c.lineWidth = 2; c.stroke(); }
        if (m.healer && m.beam > 0 && !m.healer.dead) { c.globalAlpha = 0.8; c.strokeStyle = '#3DDC84'; c.lineWidth = 4; c.beginPath(); c.moveTo(m.x, m.y - 30); c.lineTo(m.healer.x, m.healer.y - m.healer.spr.h / 2); c.stroke(); }
        if (m.cast && m.cast.k === 'leap' && !m.cast.done) { const k = Math.min(1, m.cast.t / 1.0); c.globalAlpha = 0.35 + 0.4 * k; c.fillStyle = '#1D2340'; c.beginPath(); c.ellipse(m.cast.tx, m.cast.ty, 140 * k, 87 * k, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#FF4A3A'; c.lineWidth = 3; c.beginPath(); c.ellipse(m.cast.tx, m.cast.ty, 140, 87, 0, 0, Math.PI * 2); c.stroke(); }
        c.restore();
      }
      function bossShot(m, a, sp, dmgK) { if (m.shadow) { const sx = m.shadow.x, sy = m.shadow.y - 50, a2 = a + Math.atan2(G.py - 24 - sy, G.px - sx) - Math.atan2(G.py - 24 - (m.y - m.spr.h / 2), G.px - m.x); eShot(m, sx, sy, a2, sp, dmgK); }   // v173 그림자도 같이 쏨
        const E = ELEM[m.el || 'earth']; G.shots.push({ x: m.x, y: m.y - m.spr.h / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 2.2, dmg: m.atk * dmgK, lvl: m.lvl, r: 7, color: E.color, color2: E.light, mine: false, monEl: 'dark', el: m.el || 'earth' }); }
      function bossSkill(m, dt, d) {
        const rage = m.hp < m.max * 0.5, c = m.cast, H = !!m.def.hard;   // v157 H = 사방신·광개토대왕: 마법 준비 빨리 · 쿨타임 반쯤 · 탄 더 많이·빠르게 · 더 멀리서도 씀
        if (c) {
          c.t += dt * (H ? 1.35 : 1);
          if (c.k === 'blades' && c.t >= 1.0) {
            const br = m.def.bladeR || (BIG(m) ? 60 : 46); c.pts.forEach(q => { if (Fx.bBladeHit) Fx.bBladeHit(q.x, q.y + 20, m.el); if (gDist(G.px - q.x, G.py - 20 - q.y, 0.6) < br) hitPlayer(m.atk * 1.1, m.lvl, m.el, q); Fx.nova(q.x, q.y, br, [m.el || 'earth', 'earth']); });   // v171 칼비 범위 (광개토대왕 bladeR)
            G.shake = Math.max(G.shake, 7); m.cast = null;
          } else if (newCastTick(m, c, dt)) {
          } else if (c.k === 'charge') {
            if (c.t >= 0.7 && c.t < 1.3) { moveMon(m, c.vx * dt, c.vy * dt); Fx.dust(m.x, m.y, '#FF8A6A'); if (Fx.bStreak) Fx.bStreak(m.x, m.y - 10, Math.atan2(c.vy, c.vx), m.el); if (!c.hit && Math.hypot(G.px - m.x, G.py - m.y) < m.r + 24) { c.hit = true; hitPlayer(m.atk * 1.6, m.lvl, m.el); if (c.air) pCC('air', 0.7, m); G.shake = Math.max(G.shake, 8); } }
            else if (c.t >= 1.3) { if (c.n > 1) { const a = Math.atan2(G.py - m.y, G.px - m.x), v = Math.hypot(c.vx, c.vy); c.n--; c.t = 0.45; c.hit = false; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; } else m.cast = null; }   // v173 3연속 돌진
          } else if (c.t > 0.6) m.cast = null;
          return;
        }
        m.skCd -= dt * (rage ? 1.5 : 1) * (m.def.aspd || 1) / (m.def.cdK || 1);   // v302 cdK = 마법 쿨타임 배수 (진주성 1.3)   // v177 이순신 던전 장수·와키자카 공격 속도 1.5배
        if (m.skCd > 0 || d > (H ? 700 : 560) || m.slam || m.isClone && Math.random() < 0.5) return;   // v173 쓰는 거리 460→560 · 620→700
        // v173 체력 단계 패턴: 100~70% 앞의 기본 기술(nb개, 기본 2)만 · 70% 아래 대표 기술까지 · 같은 기술 두 번 연속 안 씀 · 30% 아래 40% 확률로 바로 이어서(연계)
        const hpK = m.hp / m.max, all = tierSk(m, m.skl || m.def.skills), nb = m.def.nb || 2;   // v358 단계 스킬 비율
        let pool = hpK > 0.7 ? all.slice(0, Math.min(nb, all.length)) : all.slice();
        if (pool.length > 1 && m.lastSk) pool = pool.filter(q => q !== m.lastSk);
        if (m.shCd > 0 && pool.some(q => SHIELD_CD[q])) { let p2 = pool.filter(q => !SHIELD_CD[q]); if (!p2.length) p2 = all.filter(q => !SHIELD_CD[q]); if (!p2.length) { m.skCd = 1; return; } pool = p2; }   // v271 선생님 12/1: 보호막·방패는 쓰고 나서 30초(방패 들기 20초) 동안 다시 안 씀 (모든 맵)
        const k = pick(pool); m.lastSk = k; if (SHIELD_CD[k]) m.shCd = SHIELD_CD[k]; m.skCd = m.def.skCd ? rand(m.def.skCd[0], m.def.skCd[1]) : H ? rand(1.1, 1.6) : rand(2.0, 2.8);   // v173 쿨타임 3.2~4.4→2.0~2.8 · 1.5~2.2→1.1~1.6
        if (hpK < 0.3 && Math.random() < 0.4) m.skCd = Math.min(m.skCd, 0.45);
        const skNm = () => float(m.x, m.y - m.spr.h - 26, (rage ? '분노! ' : '') + ((m.def.skName && m.def.skName[k]) || SKILL_NAME[k] || k), '#FF8A8E', true);
        const a0 = Math.atan2(G.py - 24 - (m.y - m.spr.h / 2), G.px - m.x), bg = BIG(m);
        if (m.def.cjBoss) imugiPose(m, k);   // v295 이무기 기술 그림
        if (m.def.drPose) drPoseSet(m, k);   // v301 동래 장수 동작 그림
        if (newSkill(m, k, a0)) { skNm(); return; }
        if (!['slam', 'blades', 'charge', 'ring', 'fan', 'summon'].includes(k)) { m.skCd = 0.4; return; }   // v335 쓸 수 없는 때(설 자리 없음·분신이 이미 있음·더 못 커짐 등)는 이름만 뜨고 아무 일 없던 것 → 이름 없이 0.4초 뒤 다른 기술
        skNm();
        if (k === 'slam') m.slam = { t: 0, x: m.x, y: m.y - 20 };
        else if (k === 'blades') m.cast = { k, t: 0, pts: Array.from({ length: (bg ? (rage ? 9 : 7) : (rage ? 7 : 5)) + (H ? 3 : 0) }, (_, i) => ({ x: G.px + (i ? rand(-120, 120) * (m.def.bladeSpread || 1) : 0), y: G.py - 20 + (i ? rand(-80, 80) * (m.def.bladeSpread || 1) : 0) })) };
        else if (k === 'charge') { const a = Math.atan2(G.py - m.y, G.px - m.x); const v = H ? 580 : 430; m.cast = { k, t: 0, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; }   // v157 H 는 준비가 1.35배 빨라 돌진 시간이 짧으니 속도를 올림
        else if (k === 'ring') { const n = Math.round(((bg ? (rage ? 24 : 16) : (rage ? 18 : 12)) + (H ? 6 : 0)) * HK(m, 'shot')); for (let i = 0; i < n; i++) bossShot(m, a0 + i / n * Math.PI * 2, H ? 230 : 190, 0.7); m.cast = { k, t: 0 }; }
        else if (k === 'fan') { const n = (bg ? (rage ? 9 : 7) : (rage ? 7 : 5)) + (H ? 2 : 0); for (const o of fanA(n, H ? 0.17 : 0.2, m)) bossShot(m, a0 + o, H ? 300 : 250, 0.8); m.cast = { k, t: 0 }; }
        else if (k === 'summon') {
          const g = D.HELL.gates[(G.map.M.gate || 1) - 1];
          if (G.mons.filter(x => !x.dead && !x.boss).length < 8) for (let i = 0; i < 3; i++) { const x = makeMon(i === 2 && g.mob2 ? g.mob2 : g.mob, m.lvl - 3); x.noRespawn = true; x.x = m.x + rand(-70, 70); x.y = m.y + rand(-40, 40); x.aggro = true; G.mons.push(x); Fx.death(x.x, x.y - 20, x.def.colors, false); }
          m.cast = { k, t: 0 };
        }
      }
      /* v130 저승 웹툰: 관문에 처음 들어가면 4컷(장소 소개 → 옥졸 → 판관 → 대왕이 차례로 자기소개) · 보스가 나올 때 그 보스 한 컷
       *  컷은 2.6초마다 하나씩 내려오고, 화면을 누르거나 Space·Enter 로 바로 다음 컷 · Esc·건너뛰기로 닫기. 보는 동안 게임은 멈춤 */
      let toon = null;
      const TIMG = 'games/action/rpg/img/v79/', ROLE = { guard: '옥졸 · 3단계', judge: '판관 · 4단계', king: '대왕 · 5단계' };
      const toonSay = (g, k, side) => { const d = k === 'king' ? g.boss : g[k]; return { kind: 'say', img: `hell${g.no}_${k}`, name: d.name, role: ROLE[k], text: d.intro || d.say, side, king: k === 'king', col: ELEM[g.el].color }; };
      const gateCuts = g => [{ kind: 'nar', gate: g, col: ELEM[g.el].color, wait: 3200 }, toonSay(g, 'guard', 'l'), toonSay(g, 'judge', 'r'), Object.assign(toonSay(g, 'king', 'l'), { wait: 3400 })];
      function cutHtml(c) {
        if (c.kind === 'pic') return `<div class="tn-cut pic${c.fx ? ' ' + c.fx : ''}"><img src="${TIMG}${c.img}?v=170" alt="">${c.sfx ? `<div class="tn-sfx${c.sfxCls ? ' ' + c.sfxCls : ''}">${c.sfx}</div>` : ''}${c.cap ? `<div class="tn-cap">${c.cap}</div>` : ''}</div>`;   // v170 그림 컷
        if (c.kind === 'nar2') return `<div class="tn-cut nar" style="--c:${c.col};background-image:linear-gradient(rgba(14,6,24,.45),rgba(14,6,24,.8)),url(${TIMG}${c.bg})"><div class="tn-big"><small>${c.small}</small>${c.big}</div><div class="tn-box">${c.text}</div></div>`;
        if (c.kind === 'nar') { const g = c.gate; return `<div class="tn-cut nar" style="--c:${c.col};background-image:linear-gradient(rgba(14,6,24,.5),rgba(14,6,24,.82)),url(${TIMG}hellfloor${g.no}.jpg?v=80)"><div class="tn-big"><small>저승 제${g.no}관문 · ${g.day}</small>${g.hell}</div><div class="tn-box">${g.about}</div></div>`; }
        return `<div class="tn-cut say ${c.side === 'r' ? 'r' : ''}${c.king ? ' king' : ''}" style="--c:${c.col}"><img src="${c.src || TIMG + c.img + '.png?v=80'}" alt="${c.name}"><div class="tn-bub"><span class="tn-nm">${c.name}<small>${c.role}</small></span><p>${c.text}</p></div></div>`;
      }
      /* v170 왕을 죽인 검이 깨어나는 웹툰 (선생님 11/19: 저승 관문 소개처럼) — 광개토대왕의 전당에 그 검을 차고 처음 들어갈 때 (새로고침마다 한 번)
       *  그림 img/v79/toon_sw1~3.jpg (Gemini) · 닫으면 예전 게임 속 변신 연출(머리 위로 떠올라 바뀜)이 이어짐 */
      const swordCuts = () => {
        const av = Hub.user ? Hub.user.avatar : AV.normalize({}), kr = window.GoRPGKingRoom; window.GoRPGKingRoom = false; const me = avatarSprite(av, S.eq, S.hide, 0).toDataURL(); window.GoRPGKingRoom = kr; const nick = Hub.user ? Hub.user.nickname : '나';
        return [
          { kind: 'nar2', bg: 'arena_sx_king.png?v=80', col: '#FFD23F', small: '숨은 던전 · 마지막 방', big: '광개토대왕의 전당', text: '전당 문턱을 넘자, 허리에 찬 낡은 검이 덜덜 떨리기 시작했다…', wait: 3000 },
          { kind: 'pic', img: 'toon_sw1.jpg', fx: 'shake', sfx: '우우웅…', cap: '녹슨 칼날 위로 <b>금빛 금</b>이 번져 간다!', wait: 2800 },
          { kind: 'say', src: me, name: nick, role: '나', text: '검이… 스스로 울고 있어?!', side: 'r', col: '#9AE6FF', wait: 2200 },
          { kind: 'pic', img: 'toon_sw2.jpg', fx: 'flash', sfx: '번쩍!!', sfxCls: 'big l', cap: '녹슨 껍데기가 <b>산산조각</b> 났다!', wait: 2600 },
          { kind: 'pic', img: 'toon_sw3.jpg', sfx: '화르륵', cap: '<b>왕을 죽인 검</b>이 깨어났다! 이 검이라야 대왕에게 피해가 들어가고 상태 이상도 걸려요', wait: 3200 },
          { kind: 'say', img: 'sx_king_idle', name: '광개토대왕', role: '전당의 주인', text: '그 검은… 나를 쓰러뜨렸던 바로 그 검이로구나. 좋다, 덤벼 보거라!', side: 'l', king: true, col: '#FFD23F', wait: 3400 }
        ];
      };
      let swordToonSeen = false;
      function showToon(cuts, opt) {
        if (!toonEl) { if (opt.done) opt.done(); return; }
        if (toon) toonClose(true);
        toon = { cuts, i: 0, opt, t: null }; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;
        toonEl.innerHTML = `<div class="tn-strip"><div class="tn-top"><b>${opt.title}</b><button type="button" class="tn-skip" data-toon="skip">건너뛰기 ▶▶</button></div><div class="tn-list" data-toon="next"></div><div class="tn-hint">화면을 누르면 다음 컷 · Esc 건너뛰기</div><div class="tn-end" hidden><button type="button" class="tn-go" data-toon="go">${opt.go || '⚔ 싸우러 가기'}</button></div></div>`;
        toonEl.classList.toggle('one', cuts.length === 1); toonEl.hidden = false; toonNext();
      }
      function toonNext() {
        if (!toon) return; clearTimeout(toon.t);
        const list = toonEl.querySelector('.tn-list');
        if (toon.i >= toon.cuts.length) { toonEl.querySelector('.tn-end').hidden = false; const hn = toonEl.querySelector('.tn-hint'); if (hn) hn.hidden = true; if (toon.opt.auto) toon.t = setTimeout(() => toonClose(), toon.opt.auto); return; }
        const c = toon.cuts[toon.i++]; list.insertAdjacentHTML('beforeend', cutHtml(c));
        requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
        toon.t = setTimeout(toonNext, c.wait || 2600);
      }
      function toonClose(silent) {
        if (!toon) return; clearTimeout(toon.t); const o = toon.opt; toon = null; toonEl.hidden = true; toonEl.innerHTML = '';
        G.paused = !!pane && !(net && net.joined); G.keys = {};
        if (!silent && o.done) o.done();
      }
      if (toonEl) toonEl.addEventListener('click', e => {
        const b = e.target.closest('[data-toon]'); if (!b || !toon) return;
        const a = b.dataset.toon;
        if (a === 'skip' || a === 'go') toonClose(); else if (toon.i < toon.cuts.length) toonNext(); else toonClose();
      });
      function hellIntro(g) {   // 관문 처음 = 4컷 · S.toonSeen 에 본 관문 번호
        S.toonSeen = Array.isArray(S.toonSeen) ? S.toonSeen : [];
        if (S.toonSeen.includes(g.no)) return;
        S.toonSeen.push(g.no); markDirty(false);
        showToon(gateCuts(g), { title: `저승 제${g.no}관문 · ${g.hell}`, go: `⚔ ${g.stageName[0]}(으)로` });
      }
      const bossCut = (g, k) => showToon([Object.assign(toonSay(g, k, 'l'), { wait: 1200 })], { title: `${g.no}-${k === 'guard' ? 3 : k === 'judge' ? 4 : 5} · ${(k === 'king' ? g.boss : g[k]).name} 등장!`, go: '⚔ 싸우기', auto: 5200 });
      /* v69 저승 던전: 단계마다 몬스터 50마리 → (3단계 옥졸 · 4단계 판관) → 통과. 5단계는 대왕만 */
      function spawnHell() {
        const M = G.map.M, g = D.HELL.gates[M.gate - 1], s = M.stage, lv = 100 + (M.gate - 1) * 5 + s;
        G.hellRun = { gate: M.gate, stage: s, kills: 0, phase: s === 5 ? 'boss' : 'mob', lv };
        if (s === 5) { if (hellCdLeft(M.gate, 5) > 0) { hellWaitFor(g.boss, lv + D.HELL.bossPlus, 'king'); return; } G.mons.push(makeMon(g.boss, lv + D.HELL.bossPlus, true)); G.title = { t: 0, text: g.boss.name, sub: g.boss.say }; setTimeout(() => { if (G.hellRun && G.hellRun.stage === 5 && G.map.M.hell) bossCut(g, 'king'); }, 600); return; }
        for (let i = 0; i < 36; i++) G.mons.push(makeMon(i % 3 === 2 && g.mob2 ? g.mob2 : g.mob, lv));   /* v232 2배 (18 → 36) */   // v109 몬스터 1.5배 (12 → 18)
        if (s === 1) setTimeout(() => { if (G.hellRun && G.map.M.hell && G.map.M.gate === g.no) hellIntro(g); }, 500);   // v130 관문 첫 웹툰
      }

      /* ================= v150 숨은 던전 '사신의 땅' ================= */
      const SX = D.SASIN, godsDone = () => SX.gods.filter(k => S.sasin[k]).length;
      function spawnSasin(M) {
        const k = M.sx, mk2 = (def, lv, dx, dy) => { const m = makeMon(Object.assign({ sx: k }, def), lv, true); m.noRespawn = true; if (dx != null) { const cx = G.map.w * TS / 2, cy = (G.map.h >> 1) * TS; m.x = m.hx = cx + dx; m.y = m.hy = cy + dy; } return m; };
        if (SX.boss[k] && k !== 'king') { if (!S.sasin[k]) { const def = Object.assign({ god: k }, SX.boss[k]); G.mons.push(mk2(def, SX.lv.god, 0, def.bh >= 250 ? 140 : -40)); /* v150 큰 사방신은 아래쪽에 (머리까지 지도 안에) */ G.title = { t: 0, text: def.name + ` (Lv.${dgLv(SX.lv.god)})`, sub: def.say }; G.shake = 6; } return; }
        if (k === 'all' && godsDone() === 4 && !S.sasinAll) { [[-300, 20], [300, 20], [-300, 230], [300, 230]].forEach(([dx, dy], i) => { const g = SX.gods[i]; G.mons.push(mk2(Object.assign({ god: g, allRoom: true }, SX.boss[g], { bh: 300 }), SX.lv.god, dx, dy)); }); /* v150 회합 방: 넷이 함께 나오니 크기를 줄임 (300) */ G.title = { t: 0, text: '사방신이 한꺼번에 나타났다!', sub: '넷 모두 자기 속성의 힘은 통하지 않는다' }; G.shake = 10; return; }
        if (k === 'king' && S.sasinAll) { G.mons.push(mk2(Object.assign({ god: 'king' }, SX.boss.king), SX.lv.king, 0, 140)); G.title = { t: 0, text: `광개토대왕 (Lv.${dgLv(SX.lv.king)})`, sub: SX.boss.king.say }; G.shake = 12; G.flash = 0.4; }
        if (k === 'npc') G.npcs = [{ key: 'sxnpc', def: SX.npc, x: (G.map.w >> 1) * TS + 70, y: ((G.map.h >> 1) + 0.6) * TS, face: -1, ph: 1, smith: true }];
      }
      // 들어갈 수 있는지 (막히면 까닭) — 18번 숨은 입구 = 환생 1번 · 사방신 모두 방 = 불 넷 · 광개토대왕 방 = 사방신 모두 방을 깸
      function dgAsk(to, how, noPush, panel) {   // v358 다른 곳 → 던전: 입구에 서면 '던전 지킴이에게 말 걸기' · 창 = 단계 고르기 (true = 막았음)
        const T = MAPBY[to], k = dgKeyOf(T); if (!k || k === 'hell' || dgKeyOf(G.map && G.map.M) === k) return false;
        if (!noPush) sxPush();
        if (!noPush && !panel) { if (!G.dgSaid2) { G.dgSaid2 = true; say('던전 지킴이에게 말을 걸어 단계를 골라요', 2.6); setTimeout(() => { G.dgSaid2 = false; }, 2600); } return true; }
        openPanel('dgtier', { to, how, k }); return true;
      }
      function dgGuards() {   // v358 선생님 12/15 23:14: 던전 입구마다 던전 지킴이 (말 걸면 단계 고르기)
        const map = G.map; if (!map || dgKeyOf(map.M) || G.room) return; const add = (to, how, x, y) => { const k = dgKeyOf(MAPBY[to]); if (!k || k === 'hell') return;
          let best = null; for (let r = 0; r <= 120 && !best; r += 8) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r]]) if (!best && canStand(map, x + dx, y + dy)) best = { x: x + dx, y: y + dy };
          if (!best) return; G.npcs = G.npcs || []; G.npcs.push({ key: 'dgguard', def: DGT.guard, x: best.x, y: best.y, face: 1, ph: 1, to, how, k, smith: true, met: Math.hypot(G.px - best.x, G.py - best.y) < 60 }); };   // v372 오류 점검 12/16: 말 걸기가 안 되던 것 → 가까이 가면 단계 창 (도착하자마자 옆이면 한 번 떨어졌다 와야 열림)
        (map.gates || []).forEach(g => { const T = MAPBY[g.to]; if (!T) return; const p = P.gatePos(map, g), how = g.legacy ? (g.side === 'l' ? 'R' : 'L') : { from: map.id };
          const ox = g.side === 'l' ? 50 : g.side === 'r' ? -50 : 60, oy = g.side === 'u' ? 40 : g.side === 'd' ? -40 : 40; add(g.to, how, p.x + ox, p.y + oy); });
        (map.dgs || []).forEach(d => { const T = MAPBY[d.to]; if (!T) return; const p = arrivePos(map, d.to); if (p) add(d.to, T.kind === 'village' ? 'door' : { from: map.id }, p.x + 60, p.y + 10); });
      }
      function sxBlock(to) {
        const T = MAPBY[to]; if (!T || !T.sx) return '';
        if (T.sx === 'all' && godsDone() < 4) return `사방신의 불이 모두 켜져야 열린다 (${godsDone()}/4)`;
        if (T.sx === 'king' && !S.sasinAll) return '사방신을 한꺼번에 이겨야 광개토대왕의 방이 열린다';
        return '';
      }
      function sxPush() { const m = G.map, b = 40; if (G.py < b) G.py = b + 4; else if (G.py > m.h * TS - b) G.py = m.h * TS - b - 4; else if (G.px < b) G.px = b + 4; else if (G.px > m.w * TS - b) G.px = m.w * TS - b - 4; else G.py += 26; }
      // 왕을 죽인 검: 광개토대왕 방에서만 화려한 모양 · 설명
      const kingSwordOn = () => { const w = S.eq.weapon && ITEMS[S.eq.weapon]; return !!(w && (w.kingSword || (ITEMS[w.base] || {}).kingSword)); };
      const inKingRoom = () => !!(G.map && G.map.M.sx === 'king');
      /* v252 전설(세트) 한 개 만들기: 세트 sk 의 부위 하나 무작위 · 옵션 = 무작위 1개, 언제나 플러스(v260 · 예전 마이너스) (세트 효과 ①②③ 은 D.SETS 에서 · 장비에 안 적음) */
      function makeSetGear(sk) {
        const parts = Object.keys(ITEMS).filter(k => ITEMS[k].set === sk && !ITEMS[k].base); if (!parts.length) return null;
        const b = parts[Math.floor(Math.random() * parts.length)], o = rollOpts(9, 1)[0];
        o[1] = Math.max(0.5, r1(Math.abs(o[1])));   // v260 선생님 12/1: ④ 는 언제나 플러스 (세트 효과는 세트당 한 번이라 ④ 마이너스가 개수만큼 쌓여서)
        const u = newUid(); S.gear[u] = { b, en: 0, q: rollQ(), op: [o] }; return regGear(u, S.gear[u]);
      }
      function sasinKill(m) {
        const g = m.def.god; if (!g) return;
        if (g === 'king') {   // 반지 · 전설 펫 열림 · 지역 처음으로 → 18번 사냥터
          /* v252 선생님 11/30: 반지(전설 특별) 10% · 청룡 수호(전설 세트, 부위 무작위) 30% · 나머지 60% 는 없음 */
          const SS = D.SETS.cr, roll = Math.random(); let got = false, gotNm = '';
          if (roll < SS.spDrop) {
          const u = newUid(), base = ITEMS.rgKing, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 5).filter(o => !good.includes(o[0]) && o[0] !== 'e_all').slice(0, 2);   // v149 선생님 11/15: ① 모든 속성 방어 15% 고정 ② 좋은 옵션 1개 최대치 ③④ 무작위
          S.gear[u] = { b: 'rgKing', en: 0, q: rollQ(), op: [['e_all', 15]].concat(good.map(q => [q, OPTS[q].max]), rest) };
          const id = regGear(u, S.gear[u]); got = addItem(id, 1); gotNm = '광개토대왕의 반지';
          } else if (roll < SS.spDrop + SS.drop) { const id = makeSetGear('cr'); got = !!id && addItem(id, 1); gotNm = id ? ITEMS[id].name.replace(/^\+\d+ /, '') : ''; }
          if (!S.kingAt) S.kingAt = Date.now(); setTimeout(() => submitRank(0, true), 500); setTimeout(() => { G.kingTop = null; }, 4000);   /* v176 10명 목록 새로 */   // v158 최초 토벌 기록 (메인 카드)
          S.petOpen.legend = 1; D.SASIN.gods.forEach(q => { S.sasin[q] = 0; }); S.sasinAll = 0;
          const kT = bossTimeRec('king');
          G.title = { t: 0, text: '광개토대왕을 이겼다!', sub: kT + (gotNm ? (got ? `${gotNm}을(를) 얻었다! · ` : `가방이 가득 차서 ${gotNm}을(를) 못 받았어요… · `) : '이번에는 특별한 장비가 나오지 않았어요 · ') + '이장 댁 펫 뽑기에 「전설」이 열렸어요' }; G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py);
          save(true); setTimeout(() => { if (!G.dead && inKingRoom()) { enter(SX.home, { from: SX.entry }); say('광개토대왕 던전이 처음으로 돌아갔어요. 다시 사방신을 이기면 광개토대왕을 만날 수 있어요', 5); } }, 6000);
          return;
        }
        if (m.def.allRoom) { if (G.mons.every(x => x.dead || !x.def.allRoom)) { S.sasinAll = 1; G.title = { t: 0, text: '사방신을 모두 이겼다!', sub: '위쪽 광개토대왕의 방이 열렸어요' }; G.flash = 0.5; save(true); bagWarn(); } return; }
        S.sasin[g] = 1; const n = godsDone();
        G.title = { t: 0, text: `${SX.godName[g]}을(를) 이겼다!`, sub: `광개토대왕 던전 어귀 문에 ${SX.godName[g]}의 불이 켜졌어요 (${n}/4)` }; G.flash = 0.45;
        if (n === 4 && !S.petOpen.hero) { S.petOpen.hero = 1; setTimeout(() => say('사방신을 모두 이겼어요! 이장 댁 펫 뽑기에 「영웅」(청룡·주작·백호·현무)이 열렸어요', 5), 2500); }
        save(true);
      }
      /* ================= v224 진주성 던전 (선생님 11/27) =================
       *  왜장(S.jjg) → 사당의 넋과 이야기(웹툰) → 등불(S.jjl) · 셋 = 촉석루 앞 마당 블랙홀 → 우키타 히데이에
       *  즉사 ① 진주성 총공격(50·30·10%): 보스-바위-나 일직선이면 삶 · ② 세 깃발 군령(60·40·20%): 머리 위 링 색과 같은 땅 링 안이면 삶 · 시전 4초(보스 무적) · 갑옷 불사도 뚫음 */
      const JJ = D.JJ, jjAdm = () => !!(JJ && (Date.now() >= (JJ.openAt || Infinity) || (Hub.user && JJ.only.includes(Hub.user.nickname))));   // v238 12/4 13:00 부터 모두   // 지도 칸은 관리자에게만 등록됨(pub:false) + 닉네임 '파워복복'만
      const jjLit = () => (S.jjl || []).filter(Boolean).length;
      const JJ_SOUL = [
        { name: '김시민 장군의 넋', role: '진주목사 · 1차 진주성 전투', nearSay: '진주성을… 다시 지켜 주겠는가?' },
        { name: '황진 장군의 넋', role: '충청병사 · 2차 진주성 전투', nearSay: '성벽 위의 활시위가 아직 떨리는구나…' },
        { name: '의암 주논개의 넋', role: '남강 의암의 넋', nearSay: '남강 물소리가 들리시오…?' }];
      const jjCuts = i => {
        const A = JJ.ARM[i], N = JJ_SOUL[i], soul = (text, wait) => ({ kind: 'say', img: 'jj_soul' + i, name: N.name, role: N.role, text, side: 'l', col: A.col, wait: wait || 3400 });
        const T = [
          [{ kind: 'nar2', bg: 'jj_shrine0.png?v=224', col: A.col, small: '진주성 북쪽 · 창렬사1', big: '김시민 장군 사당', text: '왜장이 쓰러지자 사당 문이 열리고, 초록빛 넋이 조용히 모습을 드러냈다…', wait: 3000 },
            { kind: 'pic', img: 'toon_jj_k1.jpg', cap: '1592년 10월, 왜군 2만 명이 진주성을 에워쌌다. 성안의 군사는 겨우 <b>3,800명</b>.', wait: 3200 },
            soul('나는 진주목사 김시민이오. 화약과 총통을 새로 만들고, 노인과 아이에게까지 군복을 입혀 군사가 많아 보이게 했지.'),
            { kind: 'pic', img: 'toon_jj_k2.jpg', fx: 'flash', sfx: '와아아!', cap: '엿새 밤낮의 싸움 끝에 왜군이 물러갔다. 한산도대첩·행주대첩과 함께 <b>임진왜란 3대첩</b>, 진주대첩이다.', wait: 3400 },
            soul('…그 싸움 끝에 나는 적의 총탄을 맞아 서른아홉에 눈을 감았소. 그대가 이 성을 다시 지켜 주겠는가? 내 <b>초록 불</b>을 가져가시오.', 3800)],
          [{ kind: 'nar2', bg: 'jj_shrine1.png?v=224', col: A.col, small: '진주성 서쪽 · 창렬사2', big: '황진 장군 사당', text: '사당 안에 푸른 불빛이 일렁이더니, 활을 든 장수의 넋이 나타났다…', wait: 3000 },
            { kind: 'pic', img: 'toon_jj_h1.jpg', cap: '1592년, 황진은 이치 고개에서 왜군을 막아 곡창 <b>호남</b>을 지켜 냈다.', wait: 3200 },
            soul('나는 황진이오. 전쟁 전 통신사를 따라 일본에 다녀와, 그들이 쳐들어올 것을 알았지. 그날부터 좋아하던 술도 끊고 활을 갈고닦았소.'),
            { kind: 'pic', img: 'toon_jj_h2.jpg', fx: 'shake', sfx: '탕! 탕!', cap: '1593년 6월, 왜군 9만 명이 다시 진주성을 덮쳤다. 황진은 <b>9일 동안</b> 성벽 위에서 싸웠다.', wait: 3400 },
            soul('…끝내 적의 총탄에 쓰러졌으나 후회는 없소. 이 <b>파란 불</b>로 촉석루의 원령을 몰아내 주시오.', 3800)],
          [{ kind: 'nar2', bg: 'jj_shrine2.png?v=224', col: A.col, small: '촉석루 곁 · 의기사', big: '의암 주논개 사당', text: '남강 물소리 사이로, 붉은 가락지를 낀 넋이 고요히 다가왔다…', wait: 3000 },
            { kind: 'pic', img: 'toon_jj_n1.jpg', cap: '1593년 6월, 진주성이 무너졌다. 왜군은 촉석루에서 이긴 것을 자축하는 잔치를 벌였다.', wait: 3200 },
            soul('나는 논개라 하오. 성과 함께 스러진 이들을 생각하며, 나는 남강 바위 위에 섰다오.'),
            { kind: 'pic', img: 'toon_jj_n2.jpg', cap: '논개는 왜장을 끌어안고 남강으로 몸을 던졌다고 전해진다. 사람들은 그 바위를 <b>의암(義巖)</b>이라 불렀다.', wait: 3600 },
            soul('진주를 위해 싸워 준 그대에게 내 <b>붉은 불</b>을 맡기겠소.', 3600)]];
        return T[i];
      };
      function spawnJj(M) {
        const k = M.jj, cx = G.map.w * TS / 2, cy = (G.map.h >> 1) * TS, mk = (def, lv, dx, dy) => { const m = makeMon(def, lv, true); m.noRespawn = true; if (def.jjHard) m.atk = Math.round(m.atk * def.jjHard.dmg); if (def.atkFix) m.atk = m.dgT ? Math.round(m.atk * def.atkFix / Math.round(D.F.monAtk(m.lvl0) * D.F.boss.atk * (def.jjHard ? def.jjHard.dmg : 1))) : def.atkFix;   /* v358 단계에서는 같은 비율로 */   /* v224 선생님 11/28 16:30: 피해 1.5배 */ m.x = m.hx = cx + dx; m.y = m.hy = cy + dy; return m; };
        if (k === 'gen') { const i = M.ji, g = JJ.gens[i]; if (!S.jjg[i]) { G.mons.push(mk(Object.assign({}, g), M.rec, 0, 60)); G.title = { t: 0, text: `${g.name} (Lv.${dgLv(M.rec)})`, sub: g.say }; G.shake = 6; say('왜장에게는 융합 마법이 통하지 않아요! 기본 마법·평타로 싸우세요', 5); } else say(`${g.name}은(는) 이미 이겼어요 · 안쪽 ${JJ.ARM[i].shrine.split(' · ')[0]}으로 가세요`, 3.5); return; }
        if (k === 'shrine') { const i = M.ji, A = JJ.ARM[i], N = JJ_SOUL[i]; G.npcs = [{ key: 'jjsoul', ai: i, def: { name: N.name, img: 'jj_soul' + i, h: [110, 110, 98][i], color: A.col, nearSay: N.nearSay, lines: [N.nearSay] }, x: cx, y: 13.6 * TS, face: 1, ph: 1, smith: true }];
          G.title = { t: 0, text: A.shrine, sub: S.jjl[i] ? `${A.clock} 등불에 ${A.colName} 불이 켜져 있어요` : `${A.hero}의 넋에게 다가가 이야기를 들어 보세요` }; return; }
        if (k === 'hub') { const n = jjLit(); G.title = { t: 0, text: '촉석루 앞 마당', sub: n === 3 ? '등불 셋이 모두 켜졌다! 마당 한가운데 블랙홀로 들어가세요' : `켜진 등불 ${n}/3 · 북(김시민·초록) · 서(황진·파랑) · 동(논개·빨강)` }; return; }
        if (k === 'boss') {
          if (jjLit() < 3) { say('등불 셋이 켜지지 않아 본진이 닫혀 있어요', 3); setTimeout(() => enter(JJ.hub, { from: JJ.bossMap }), 300); return; }
          G.px = cx; G.py = (G.map.h - 4) * TS;
          const m = mk(Object.assign({}, JJ.boss), JJ.lv.boss, 0, -5 * TS); m.aggro = true; G.mons.push(m);
          G.title = { t: 0, text: `${JJ.boss.name} (Lv.${dgLv(JJ.lv.boss)})`, sub: '체력 60·40·20% = 같은 색 링으로 · 50·30·10% = 바위 뒤에 숨기' }; say('우키타에게는 융합 마법이 통하지 않아요! 기본 마법·평타로 싸우세요', 5); G.shake = 12; G.flash = 0.4;
          /* v267 선생님 12/1: 웹툰 → 애니메이션 (15초 · 대사·공략은 자막 · 메뉴 🎬 영상에서도 다시 보기) · 보는 동안 게임 멈춤
           *  선생님 12/1 '던전·지옥도 영상은 매번 들어갈 때마다' → 본진에 들어갈 때마다 재생 (건너뛰기 · Esc 로 바로 넘김) */
          setTimeout(() => { if (!G.map || G.map.M.jj !== 'boss') return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null; playMovie('jj_ukita', { first: true, once: true }).then(() => { G.paused = false; if (G.map && G.map.M.jj === 'boss') G.bossT0 = Date.now(); /* v279 진주성 최단 = 영상이 끝난 때부터 */ }); }, 700);
        }
      }
      // ── v269 탄금대 용소 (충주 · 요괴 던전) ──
      const CJ = D.CJ, cjStr = () => (S.cjg || []).filter(Boolean).length * 3;
      function spawnCj(M) {
        const k = M.cj, cx = G.map.w * TS / 2, cy = (G.map.h >> 1) * TS;
        if (k === 'gen') { const i = M.ci, g = CJ.gens[i];
          if (S.cjg[i]) { say(`${g.name}은(는) 이미 이겼어요 · 가야금 줄 3개를 되찾았어요`, 3.5); return; }
          const m = makeMon(Object.assign({}, g), M.rec, true); m.noRespawn = true; if (i === 1) { m.max *= 2; m.hp = m.max; }   /* 도깨비 장군 체력 2배 */ m.x = m.hx = cx; m.y = m.hy = cy + 60; G.mons.push(m);
          G.title = { t: 0, text: `${g.name} (Lv.${dgLv(M.rec)})`, sub: `${cjHint(g)} · 받는 피해 −${Math.round(g.cjRule.cut * 100)}%` }; G.shake = 6; say(g.say, 5); return; }
        if (k === 'hub') { const n = cjStr(); G.title = { t: 0, text: M.name, sub: n >= 12 ? '가야금 열두 줄이 모두 모였다! 북쪽 용소로 가서 이무기와 싸우세요' : `되찾은 가야금 줄 ${n}/12 · ${M.ci === 0 ? '서쪽 구미호 · 동쪽 도깨비 장군' : '서쪽 어둑시니 · 동쪽 불가사리'}` }; return; }
        if (k === 'boss') {
          if (cjStr() < 12) { say(`가야금 줄 12개를 모아야 용소에 들어갈 수 있어요 (지금 ${cjStr()}/12)`, 4); setTimeout(() => enter(CJ.hub2, { from: CJ.bossMap }), 300); return; }
          /* v295 이무기 보스 (A안 · 선생님 12/6) — 들어오면 아래쪽에서 시작 · 이무기는 방 위쪽 가운데 */
          G.px = cx; G.py = (G.map.h - 4) * TS;
          const m = makeMon(Object.assign({}, CJ.boss), CJ.lv.boss, true); m.noRespawn = true; m.x = m.hx = cx; m.y = m.hy = cy - 3 * TS; m.aggro = true; G.mons.push(m);
          G.title = { t: 0, text: `${CJ.boss.name} (Lv.${dgLv(CJ.lv.boss)})`, sub: `${cjHint(CJ.boss)} · 받는 피해 −50% · 머리 쪽은 비늘이 단단해요` }; G.shake = 12; G.flash = 0.4; say(CJ.boss.say, 5);
          G.bossT0 = Date.now();
          /* v295 선생님 12/7: 등장 영상 (15초 · 용소에 들어갈 때마다 · 건너뛰기 가능) · 최단 기록은 영상이 끝난 때부터 */
          setTimeout(() => { if (!G.map || G.map.M.cj !== 'boss') return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null; playMovie('cj_imugi', { first: true, once: true }).then(() => { G.paused = false; if (G.map && G.map.M.cj === 'boss') G.bossT0 = Date.now(); }); }, 700);
        }
      }
      /* v272 이무기 보상 (이무기 만들 때 부름): 특별 10%(지팡이·검 중 하나) · 세트 30% · 없음 60% */
      function imugiDrop() {
        const SS = D.SETS.gy, roll = Math.random(); let nm = '', got = false;
        if (roll < SS.spDrop) { const bb = Math.random() < 0.5 ? 'stIm' : 'swIm', base = ITEMS[bb], fq = Object.keys(base.fixOpt)[0], good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0]) && o[0] !== fq).slice(0, 2);
          const u = newUid(); S.gear[u] = { b: bb, en: 0, q: rollQ(), op: [[fq, base.fixOpt[fq]]].concat(good.map(q => [q, OPTS[q].max]), rest) }; const id = regGear(u, S.gear[u]); got = addItem(id, 1); nm = base.name; }
        else if (roll < SS.spDrop + SS.drop) { const id = makeSetGear('gy'); got = !!id && addItem(id, 1); nm = id ? ITEMS[id].name.replace(/^\+\d+ /, '') : ''; }
        return { nm, got };
      }
      function cjKill(m) {
        const d = m.def; if (d.cjBoss) return imugiWin(m); if (d.cjGen == null) return; const i = d.cjGen; if (S.cjg[i]) return;
        S.cjg[i] = 1; if (S.petOpen && i >= 1) S.petOpen['cj' + i] = 1; const n = cjStr();   // v328 요괴 펫 영웅
        let gyNm = ''; if (Math.random() < ((D.SETS.gy || {}).genDrop || 0.05)) { const id = makeSetGear('gy'); gyNm = id ? (addItem(id, 1) ? ' · ' + ITEMS[id].name.replace(/^\+\d+ /, '') + '을(를) 얻었다!' : ' · 가방이 가득 차서 세트 장비를 못 받았어요…') : ''; }   // v272 요괴 장군 세트 5%
        G.title = { t: 0, text: `${d.name}을(를) 이겼다!`, sub: `우륵의 가야금 줄 3개를 되찾았다 (${n}/12)` + (n >= 12 ? ' · 열두 줄이 모두 모였다!' : '') + gyNm }; G.flash = 0.45; save(true);
      }
      /* ── v295 이무기 (용소 보스) ── 이기면 imugiDrop() (특별 10% · 세트 30%) · 가야금 줄은 다시 0 (다시 도전하려면 요괴 장군 넷을 또 이김) */
      function imugiWin(m) {
        const r = imugiDrop(); S.cjg = [0, 0, 0, 0]; S.cjWin = (S.cjWin || 0) + 1; G.imPsn = 0;
        if (!S.cjAt) { S.cjAt = Date.now(); setTimeout(() => say('🏅 탄금대 용소의 이무기를 처음으로 물리쳤어요!', 6), 7000); }
        const t = bossTimeRec('cj');
        G.title = { t: 0, text: '용소의 이무기를 물리쳤다!', sub: t + (r.nm ? (r.got ? r.nm + '을(를) 얻었다!' : '가방이 가득 차서 ' + r.nm + '을(를) 받지 못했어요…') : '이번에는 장비가 나오지 않았어요 (특별 10% · 열두 줄 가야금 세트 30%)') };
        G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py); save(true); setTimeout(() => submitRank(0, true), 800);
        setTimeout(() => { if (G.map && G.map.M.cj === 'boss') { enter(CJ.entry, { from: CJ.home }); say('용소가 다시 잠잠해졌어요. 요괴 장군 넷을 다시 이기고 가야금 줄 12개를 모으면 또 도전할 수 있어요', 5); } }, 9000);
      }
      function imPoison(sec) { if (ST.psnHeal) { float(G.px, G.py - 80, '약봉지 꿰뚫기! (독 무시)', '#7DFFC4'); return; }   // v302 붉은 조복
        imPoison0(sec); }
      function imPoison0(sec) { G.imPsn = Math.max(G.imPsn || 0, sec); G.imPsnTk = 0.5; float(G.px, G.py - 80, '중독! (독니에 두 배)', '#7DFF6A'); }
      /* 기술 쓸 때 그림: 꼬리 = 꼬리 휩쓸기 그림 · 입 = 공격(뿜기) 그림 · 나머지 = 마법 그림 */
      function imugiPose(m, k) {
        const P = { sweep: 'sweep', harpoon: 'sweep', fangs: 'sweep', cage: 'sweep', breath: 'atk1', venom: 'atk1', bubble: 'atk1', wpillar: 'atk1' };
        m._hold = { k: P[k] || 'cast', until: performance.now() + (k === 'breath' || k === 'tsunami' ? 1100 : 700) };
      }
      const cjRocks = () => { const mp = G.map, cx = mp.w >> 1, cy = mp.h >> 1; return CJ.ROCK12.map(([dx, dy]) => ({ x: (cx + dx) * TS, y: (cy + dy) * TS, r: 70 })); };
      function cjDoomStart(m, k) {
        const mp = G.map, cx = (mp.w >> 1) * TS, cy = (mp.h >> 1) * TS;
        m.cast = null; m.slam = null; m.hidden = false; G.bfx = G.bfx.filter(f => f.m !== m);
        const J = m.cjd = { k, t: 0 };
        Fx.burst(m.x, m.y - 60, 30, Fx.pal('water'), { min: 60, max: 180 }); m.x = cx; m.y = cy - 2 * TS;
        if (k === 'flood') G.title = { t: 0, text: '남한강 대홍수!', sub: '4초 안에 열두대 바위(돌 발판) 위로 올라가라!' };
        else {
          const top = cy - 8 * TS, gap = 16 * TS / 11; J.lines = Array.from({ length: 12 }, (_, i) => ({ y: top + i * gap, x0: cx - 13 * TS, x1: cx + 13 * TS, lit: false }));
          const near = J.lines.reduce((b, q, i) => Math.abs(q.y - G.py) < Math.abs(J.lines[b].y - G.py) ? i : b, 0);
          const far = J.lines.map((q, i) => i).filter(i => Math.abs(i - near) > 2).sort(() => Math.random() - 0.5).slice(0, 3);
          far.forEach(i => { J.lines[i].lit = true; }); J.lines[Math.max(0, Math.min(11, near + (Math.random() < 0.5 ? -2 : 2)))].lit = true;   // 가까운 줄 하나(바로 옆은 아님) + 먼 줄 셋
          G.title = { t: 0, text: '승천의 번개!', sub: '이무기가 하늘로 오른다! 빛나는 가야금 줄 위에 서라!' };
        }
        G.shake = 10; G.flash = 0.3; float(m.x, m.y - m.spr.h - 40, k === 'flood' ? '남한강 대홍수!' : '승천의 번개!', '#FFD23F', true);
      }
      /* 매 프레임 (true = 이번 프레임 행동 끝): 돌아서기 · 중독 · 60% 반룡 · 즉사기 · 떨어져 기절 */
      function cjBossTick(m, dt) {
        const now = performance.now();
        if ((G.imPsn || 0) > 0) { G.imPsn -= dt; if ((G.imPsnTk -= dt) <= 0) { G.imPsnTk = 0.5; if (!G.dead) hitPlayer(m.atk * 0.08, m.lvl, null, null); } if (Math.random() < 0.3) Fx.emit({ x: G.px + rand(-12, 12), y: G.py - rand(10, 50), vx: 0, vy: -30, life: 0.6, size: 3, color: '#7DFF6A', shape: 'glow', add: true }); }
        /* 잠수(burrow): 처음 0.5초는 검은 물에 잠기는 그림을 보여 주고 숨음 · 솟아오른 뒤 0.5초도 같은 그림 (Gemini 12/6 imugi_dive) */
        if (m.cast && m.cast.k === 'burrow') { m._dv = 1; if (m.cast.t < 0.5) { m.hidden = false; m._hold = { k: 'dive', until: now + 150 }; } else if (m.cast.t < 2.0) m.hidden = true; }
        else if (m._dv) { m._dv = 0; m._hold = { k: 'dive', until: now + 500 }; }
        if (m.cjDown > 0) { m.cjDown -= dt; m.cjLift = Math.max(0, (m.cjLift || 0) - dt * 600); m.cast = null; m._hold = { k: 'hit', until: now + 150 }; if (m.cjDown <= 0) float(m.x, m.y - m.spr.h - 30, '이무기가 다시 일어났다!', '#FF8A8E', true); return true; }
        if (!m.cjd) {   // 천천히 돌아섬 (1.2초 · 반룡 0.8초) — 머리 쪽 = 비늘 −30%
          const want = G.px < m.x ? -1 : 1; if (!m.ifc) m.ifc = want;
          if (want !== m.ifc) { m.ifcT = (m.ifcT || 0) + dt; if (m.ifcT > (m.cjHalf ? 0.8 : 1.2)) { m.ifc = want; m.ifcT = 0; } } else m.ifcT = 0;
        }
        if (m.cjHalfT > 0) { m.cjHalfT -= dt; m.inv2 = Math.max(m.inv2 || 0, 0.2); m.cast = null; m._hold = { k: 'half', until: now + 200 }; if (Math.random() < 0.6) Fx.emit({ x: m.x + rand(-80, 80), y: m.y - rand(0, 40), vx: rand(-20, 20), vy: rand(-160, -60), life: 0.8, size: rand(4, 7), color: pick(['#B08AFF', '#FF4A3A', '#7A3AFF']), shape: 'glow', add: true }); return true; }
        if (!m.cjHalf && m.hp <= m.max * CJ.halfAt) {   // 60% 반룡 변신
          m.cjHalf = true; m.cjHalfT = 1.8; m.spd *= 1.3; m.cjCol = '#FF4A3A'; m.skl = CJ.boss.skills.concat(['gaze', 'tsunami', 'breath']); m.cast = null; G.bfx = G.bfx.filter(f => f.m !== m);
          G.title = { t: 0, text: '반룡(半龍)!', sub: '뿔이 붉게 자라고 더 빨라졌다! 석화의 응시·대해일·흑룡의 숨결을 조심하세요' }; G.shake = 14; G.flash = 0.5; Fx.nova(m.x, m.y - 60, 220, ['dark', 'thunder']); return true;
        }
        if (!m.cjQ) m.cjQ = CJ.DOOM.slice();
        if (!m.cjd) { if (m.cjQ.length && m.hp <= m.max * m.cjQ[0].at) { cjDoomStart(m, m.cjQ.shift().k); return true; } return false; }
        const J = m.cjd; J.t += dt; m.cast = null; m.slam = null; m.inv2 = Math.max(m.inv2 || 0, 0.2);
        if (J.k === 'ascend') { m.cjLift = Math.min(140, J.t * 90); m._hold = { k: 'rise', until: now + 200 };   /* Gemini 12/6 승천 그림 */ if (Math.random() < dt * 3) Fx.nova(G.px + rand(-300, 300), G.py + rand(-200, 200), 50, ['thunder', 'light']); }
        else m._hold = { k: 'cast', until: now + 200 };
        if (Math.random() < 0.5) Fx.emit({ x: m.x + rand(-80, 80), y: m.y - rand(0, 160), vx: rand(-20, 20), vy: rand(-80, -20), g: -10, life: 0.8, size: 3, color: J.k === 'flood' ? pick(['#3C9BFF', '#9AE6FF', '#1D2340']) : pick(['#FFE45C', '#FFFFFF', '#B08AFF']) });
        if (J.t < CJ.castTime) return true;
        const safe = J.k === 'flood' ? cjRocks().some(r => Math.hypot(G.px - r.x, (G.py - r.y) / 0.62) < r.r) : J.lines.some(q => q.lit && Math.abs(G.py - q.y) < 24 && G.px > q.x0 && G.px < q.x1);
        m.cjd = null; m.skCd = 1.4; G.flash = 0.8; G.shake = 18; m.inv2 = 0;
        Fx.nova(m.x, m.y - 30, 520, J.k === 'flood' ? ['water', 'dark'] : ['thunder', 'light']);
        if (J.k === 'ascend' && safe) { m.cjDown = 5; float(m.x, m.y - m.spr.h - 30, '승천 실패! 이무기가 떨어졌다 (5초 · 피해 ×2)', '#FFE45C', true); }
        else if (J.k === 'ascend') m.cjLift = 0;
        if (G.dead) return true;
        if (safe) float(G.px, G.py - 90, '피했다!', '#9AF0B0', true);
        else if (godOn()) float(G.px, G.py - 90, '즉사기! (무적 아이디라 버팀)', '#FF4A3A', true);
        else { G.inv = 0; S.hp = 0; G.texts.push({ x: G.px, y: G.py - 70, text: '즉사!', color: '#FF4A3A', t: 0, big: true }); die(); }
        return true;
      }
      /* v296 선생님 12/7: 열두대 절벽 위(cj_h2) 북쪽 입구 = 「가야금 봉인문」 · 요괴 장군 하나 이길 때마다 줄 3개가 금빛으로 · 12줄 = 문이 열림 (빛나며 줄이 떨림) */
      function drawCjGate(c, now) {
        const cx = (G.map.w >> 1) * TS, y0 = 2.6 * TS, y1 = 5.2 * TS, gw = 7 * TS, x0 = cx - gw / 2, n = cjStr(), open = n >= 12, t = now / 1000;
        c.save();
        if (open) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, cx, (y0 + y1) / 2, gw * 0.75, '#FFE45C', 0.35 + 0.15 * Math.sin(t * 3)); c.globalCompositeOperation = 'source-over'; }
        else { c.fillStyle = 'rgba(29,35,64,.55)'; c.fillRect(x0, y0, gw, y1 - y0); }   // 닫힌 문 = 어두운 막
        c.fillStyle = '#7A4A22'; c.strokeStyle = '#1D2340'; c.lineWidth = 3;   // 위·아래 나무 틀 (가야금 몸통)
        [y0 - 14, y1 - 4].forEach(y => { rr(c, x0 - 18, y, gw + 36, 18, 6); c.fill(); rr(c, x0 - 18, y, gw + 36, 18, 6); c.stroke(); });
        c.fillStyle = '#C8A26A'; [x0 - 26, x0 + gw + 10].forEach(x => { rr(c, x, y0 - 22, 16, y1 - y0 + 40, 5); c.fill(); rr(c, x, y0 - 22, 16, y1 - y0 + 40, 5); c.stroke(); });   // 양쪽 기둥
        for (let i = 0; i < 12; i++) {   // 줄 12개 (왼쪽부터 3개씩 = 구미호·도깨비 장군·어둑시니·불가사리 순서와 상관없이 모은 수만큼)
          const x = x0 + gw * (i + 0.5) / 12, lit = i < n, wob = open ? Math.sin(t * 18 + i) * 3 : 0;
          c.strokeStyle = lit ? '#FFE45C' : '#6A5A48'; c.lineWidth = lit ? 3.5 : 2; c.beginPath(); c.moveTo(x, y0 + 4); c.quadraticCurveTo(x + wob, (y0 + y1) / 2, x, y1 - 4); c.stroke();
          if (lit) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4 + i); c.lineWidth = 10; c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
          c.fillStyle = lit ? '#FFF3B0' : '#B89A70'; c.beginPath(); c.moveTo(x - 6, y0 + (y1 - y0) * (0.55 + 0.08 * Math.sin(i * 1.7)) + 6); c.lineTo(x + 6, y0 + (y1 - y0) * (0.55 + 0.08 * Math.sin(i * 1.7)) + 6); c.lineTo(x, y0 + (y1 - y0) * (0.55 + 0.08 * Math.sin(i * 1.7)) - 5); c.closePath(); c.fill();   // 안족(줄 받침)
        }
        c.font = '17px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#1D2340';
        const tx = open ? '가야금 봉인문이 열렸다! 북쪽 용소로' : `가야금 봉인문 🔒 ${n}/12줄`; c.strokeText(tx, cx, y1 + 30); c.fillStyle = open ? '#FFE45C' : '#FFFFFF'; c.fillText(tx, cx, y1 + 30);
        c.restore();
      }
      function drawCjGround(c, now) {
        if (G.map.M.cj === 'hub' && G.map.M.ci === 1) return drawCjGate(c, now);
        if (G.map.M.cj !== 'boss') return;
        const pulse = 0.5 + 0.5 * Math.sin(now / 120), m = G.mons.find(q => q.def.cjBoss && !q.dead), J = m && m.cjd;
        // 열두대 바위 (돌 발판 4개 · 늘 보임 · 대홍수 때 빛남)
        cjRocks().forEach((r, i) => { c.save(); c.globalAlpha = 0.95; c.fillStyle = '#2E2A44'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#4A4568'; c.beginPath(); c.ellipse(r.x, r.y - 6, r.r - 8, (r.r - 8) * 0.62, 0, 0, Math.PI * 2); c.fill();
          // v300 봉인석 발판: 보랏빛 봉인 글자 고리 (대홍수 때 올라설 곳)
          c.strokeStyle = '#B08AFF'; c.globalAlpha = 0.55 + 0.3 * Math.sin(now / 400 + i); c.lineWidth = 2; c.beginPath(); c.ellipse(r.x, r.y - 6, r.r - 20, (r.r - 20) * 0.62, 0, 0, Math.PI * 2); c.stroke();
          c.fillStyle = '#C8A8FF'; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + now / 3000; c.fillRect(r.x + Math.cos(a) * (r.r - 20) - 3, r.y - 6 + Math.sin(a) * (r.r - 20) * 0.62 - 3, 6, 6); }
          c.globalAlpha = 0.95;
          c.lineWidth = J && J.k === 'flood' ? 5 : 3; c.strokeStyle = J && J.k === 'flood' ? '#3DDC84' : '#1D2340'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); c.stroke(); c.restore(); });
        if (!J) return;
        const k = Math.min(1, J.t / CJ.castTime);
        c.save();
        if (J.k === 'flood') { c.globalAlpha = 0.18 + 0.3 * k; c.fillStyle = '#1D3A8A'; c.fillRect(0, 0, G.map.w * TS, G.map.h * TS);   // 물이 차오름
          cjRocks().forEach(r => { c.globalAlpha = 0.5 + 0.3 * pulse; c.fillStyle = '#3DDC84'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, 0, 0, Math.PI * 2); c.fill(); }); }
        else J.lines.forEach(q => { c.globalAlpha = q.lit ? 0.75 + 0.25 * pulse : 0.35; c.strokeStyle = q.lit ? '#FFE45C' : '#C8A878'; c.lineWidth = q.lit ? 7 : 3; c.beginPath(); c.moveTo(q.x0, q.y); c.lineTo(q.x1, q.y); c.stroke();
          if (q.lit) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3; c.lineWidth = 22; c.beginPath(); c.moveTo(q.x0, q.y); c.lineTo(q.x1, q.y); c.stroke(); c.globalCompositeOperation = 'source-over'; } });
        c.restore();
      }
      /* v300 선생님 12/7 "방마다 특색": 그림 방 분위기 (화면 좌표 · cx, cy = 카메라)
       *  snow 구미호 = 눈보라 + 서리 가장자리 · fire 도깨비 = 불티 + 붉은 열기 · dark 어둑시니 = 칠흑(내 둘레·내 마법·보스 눈빛만 보임)
       *  dust 불가사리 = 먼지·쇳빛 · seal 이무기 = 보랏빛 봉인석 빛 + 검은 안개 */
      const CJ_LIT = {
        fire: [[4, 3.4], [20, 1.9], [32.5, 2.4], [35.3, 3.4], [3.5, 18.3], [8, 25], [15, 24.4], [25.5, 24.4], [32, 25], [36.5, 16.2], [3.5, 10], [36.8, 10.5]],
        seal: [[7.6, 3.4], [20, 1.8], [32.4, 3.4], [3, 12.2], [37, 12.2], [7.6, 21], [32, 21]]
      };
      let cjDark = null;
      function drawCjMood(c, now, cx, cy) {
        const md = G.map.M.def && G.map.M.def.cjMood; if (!md || G.room) return;
        const t = now / 1000, fl = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
        c.save();
        if (md === 'snow') {
          c.fillStyle = 'rgba(170,215,255,.16)'; c.fillRect(0, 0, W, H);
          const vg = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.9); vg.addColorStop(0, 'rgba(235,248,255,0)'); vg.addColorStop(1, 'rgba(225,245,255,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
          c.fillStyle = '#FFFFFF';
          for (let i = 0; i < 120; i++) { const sp = 40 + fl(i, 1) * 70, sz = 1.5 + fl(i, 2) * 3, wind = 90 + 40 * Math.sin(t * 0.7);
            const x = ((fl(i, 3) * (W + 200) + t * wind + Math.sin(t * 1.3 + i) * 18 - cx * 0.2) % (W + 200) + W + 200) % (W + 200) - 100, y = ((fl(i, 4) * (H + 60) + t * sp - cy * 0.2) % (H + 60) + H + 60) % (H + 60) - 30;
            c.globalAlpha = 0.55 + 0.4 * fl(i, 5); c.fillRect(x, y, sz, sz); }
          c.globalAlpha = 0.10 + 0.06 * Math.sin(t * 0.9); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);   // 눈보라가 몰아침
        } else if (md === 'fire') {
          c.globalCompositeOperation = 'lighter';
          CJ_LIT.fire.forEach(([x, y], i) => { const X = x * TS - cx, Y = y * TS - cy; if (X > -200 && X < W + 200 && Y > -200 && Y < H + 200) Fx.drawGlow(c, X, Y, 120, '#FF7A2A', 0.30 * (0.8 + 0.2 * Math.sin(t * 9 + i * 2.3))); });
          for (let i = 0; i < 70; i++) { const sp = 30 + fl(i, 1) * 60, life = (t * sp / 260 + fl(i, 2)) % 1, x = ((fl(i, 3) * (W + 80) - cx * 0.3 + Math.sin(t * 2 + i) * 14) % (W + 80) + W + 80) % (W + 80) - 40, y = H + 20 - life * (H + 60);
            c.globalAlpha = (1 - life) * 0.9; c.fillStyle = fl(i, 4) < 0.5 ? '#FFB13D' : '#FF5A2A'; const sz = 2 + fl(i, 5) * 3; c.fillRect(x, y, sz, sz); }
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
          const vg = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(255,60,10,0)'); vg.addColorStop(1, `rgba(150,20,0,${0.45 + 0.05 * Math.sin(t * 5)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
          c.fillStyle = `rgba(255,90,20,${0.08 + 0.03 * Math.sin(t * 7)})`; c.fillRect(0, 0, W, H);   // 일렁이는 열기
        } else if (md === 'dark') {
          if (!cjDark || cjDark.width !== W || cjDark.height !== H) { cjDark = document.createElement('canvas'); cjDark.width = W; cjDark.height = H; }
          const d = cjDark.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H); d.fillStyle = 'rgba(3,1,10,.95)'; d.fillRect(0, 0, W, H);
          d.globalCompositeOperation = 'destination-out';
          const hole = (x, y, r, a) => { if (x < -r || y < -r || x > W + r || y > H + r) return; const g = d.createRadialGradient(x, y, r * 0.25, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2); };
          hole(G.px - cx, G.py - 30 - cy, 165 + 6 * Math.sin(t * 3), 1);   // 내 둘레만 겨우
          G.shots.forEach(q => { if (q.mine) hole(q.x - cx, q.y - cy, 90, 0.9); });   // 불·빛 마법이 어둠을 밝힘
          G.pools.forEach(q => hole(q.x - cx, q.y - cy, q.r * 1.3, 0.55));   // 바닥 공격 자리는 희미하게 보임
          G.mons.forEach(m => { if (!m.dead && m.def.cjGen != null) hole(m.x - cx, m.y - 70 - cy, 80, 0.35); });   // 어둑시니 눈빛
          c.drawImage(cjDark, 0, 0);
          G.mons.forEach(m => { if (m.dead || m.def.cjGen == null) return; const X = m.x - cx, Y = m.y - 110 - cy, b = 0.6 + 0.4 * Math.sin(t * 2.2); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, X - 14, Y, 26, '#C86AFF', 0.5 * b); Fx.drawGlow(c, X + 14, Y, 26, '#C86AFF', 0.5 * b); c.globalCompositeOperation = 'source-over'; });
        } else if (md === 'dust') {
          c.fillStyle = 'rgba(120,80,40,.12)'; c.fillRect(0, 0, W, H);
          for (let i = 0; i < 60; i++) { const x = ((fl(i, 1) * (W + 100) + t * (20 + fl(i, 2) * 25) - cx * 0.25) % (W + 100) + W + 100) % (W + 100) - 50, y = ((fl(i, 3) * H + Math.sin(t * 0.8 + i) * 20 - cy * 0.25) % H + H) % H;
            c.globalAlpha = 0.25 + 0.3 * fl(i, 4); c.fillStyle = fl(i, 5) < 0.6 ? '#E8C890' : '#B0A090'; c.fillRect(x, y, 2 + fl(i, 6) * 3, 2 + fl(i, 6) * 3); }
          c.globalAlpha = 1; const vg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(30,15,5,0)'); vg.addColorStop(1, 'rgba(30,15,5,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
        } else if (md === 'seal') {
          c.fillStyle = 'rgba(20,8,48,.30)'; c.fillRect(0, 0, W, H);
          c.globalCompositeOperation = 'lighter';
          CJ_LIT.seal.forEach(([x, y], i) => { const X = x * TS - cx, Y = y * TS - cy; if (X > -160 && X < W + 160 && Y > -160 && Y < H + 160) Fx.drawGlow(c, X, Y, 95, '#B08AFF', 0.34 * (0.65 + 0.35 * Math.sin(t * 2 + i * 0.9))); });
          const P = (G.map.w >> 1) * TS - cx, Q = (G.map.h >> 1) * TS - cy; Fx.drawGlow(c, P, Q, 260, '#5A2AA8', 0.18 + 0.06 * Math.sin(t * 1.4));   // 용소 소용돌이 기운
          c.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 5; i++) { const y = ((i * 150 + t * 8 - cy * 0.3) % (H + 200) + H + 200) % (H + 200) - 100, x = Math.sin(t * 0.25 + i * 1.7) * 140 - 60 - cx * 0.15 % 200;   // 검은 안개 띠
            const g = c.createLinearGradient(0, y - 60, 0, y + 60); g.addColorStop(0, 'rgba(40,20,80,0)'); g.addColorStop(0.5, 'rgba(40,20,80,.22)'); g.addColorStop(1, 'rgba(40,20,80,0)'); c.fillStyle = g; c.fillRect(x, y - 60, W + 320, 120); }
          const vg = c.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.92); vg.addColorStop(0, 'rgba(6,2,18,0)'); vg.addColorStop(1, 'rgba(6,2,18,.70)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
        }
        c.restore();
      }
      function drawCjHud(c, now) {
        const m = G.mons.find(q => q.def.cjBoss && q.cjd && !q.dead); if (!m) return; const J = m.cjd, left = Math.max(0, CJ.castTime - J.t), n = Math.ceil(left);
        const col = J.k === 'flood' ? '#3C9BFF' : '#FFE45C', msg = J.k === 'flood' ? '돌 발판 위로 올라가라!' : '빛나는 가야금 줄 위로!';
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(14,18,44,.78)'; rr(c, W / 2 - 170, 64, 340, 84, 12); c.fill(); c.strokeStyle = col; c.lineWidth = 3; rr(c, W / 2 - 170, 64, 340, 84, 12); c.stroke();
        const pop = 1 + 0.25 * (1 - (left - Math.floor(left)));
        c.font = Math.round(44 * pop) + 'px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 6; c.strokeStyle = '#1D2340'; c.strokeText(String(n), W / 2 - 120, 106); c.fillStyle = '#FFD23F'; c.fillText(String(n), W / 2 - 120, 106);
        c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.strokeText(msg, W / 2 + 26, 96); c.fillStyle = col; c.fillText(msg, W / 2 + 26, 96);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFFFFF'; c.fillText(J.k === 'flood' ? '남한강 대홍수 · 즉사기' : '승천의 번개 · 즉사기', W / 2 + 26, 124);
        c.restore();
      }
      // v270 선생님 12/1: 통하는 공격을 알려 주지 않고 '?·? 데미지에 취약' 으로만 — 학생이 직접 찾기 · 한 번 통하면(찾으면) 이름이 보임
      function cjHint(d) {
        const cr = d.cjRule; if (!cr) return ''; const f = (S.cjFound || {})[d.cjKey] || 0;
        if (cr.only) return cr.only.map(x => (Array.isArray(f) && f.includes(x)) ? ELEM[x].name : '?').join('·') + ' 데미지에 취약';   // 속성마다 따로 찾음
        return (f ? (cr.basic ? '기본 마법' : '융합 마법') : '?? 마법') + ' 데미지에 취약';
      }
      function cjBlock(to) {
        const T = MAPBY[to]; if (!T || !T.cj) return '';
        if (!(Hub.user && CJ.only.includes(Hub.user.nickname)) && Date.now() < CJ.openAt) return '탄금대 용소는 아직 준비 중이에요';
        if (T.cj === 'boss' && cjStr() < 12) return `가야금 봉인문이 닫혀 있어요 · 요괴 장군 넷을 이기고 가야금 줄 12개를 모아야 열려요 (지금 ${cjStr()}/12)`;   // v296 선생님 12/7: 용소 입구 잠금
        return '';
      }
      /* ═══════════════ v301 동래성 던전 (구슬 6 · 관리자만) — 시안 gogo-work 동래던전_시안_v3.md ═══════════════
       *  S.drg[4] = 이번 판에 이긴 장수 (넷 다 → 남문 밖 목판 열림 · 고니시를 이기면 다시 0) · S.drGate[4] = 한 번 지킨 문 (다음부터 물결 없이 바로 장수전)
       *  성문 지키기 G.drD = { i, hp, wave, st('wait'|'wave'|'gen'|'done'), t, left, tileT, drops } · 기왓장 G.drTile (남쪽 장터 지붕에서 챙김) */
      const DR = D.DR, drStr = () => (S.drg || []).filter(Boolean).length;
      const drOpen = () => !!DR && ((Hub.user && DR.only.includes(Hub.user.nickname)) || Date.now() >= DR.openAt);
      function drGeo(i) {
        const sd = DR.GEN[i][9], L = DR.WALL[sd], mw = G.map.w, mh = G.map.h, cx = mw >> 1, cy = mh >> 1;
        const ox = sd === 'l' ? -1 : sd === 'r' ? 1 : 0, oy = sd === 'u' ? -1 : sd === 'd' ? 1 : 0;
        const x = ox ? (L + 0.5) * TS : cx * TS, y = oy ? (L + 0.5) * TS : cy * TS;
        const room = ox < 0 ? L - 3 : ox > 0 ? mw - 3 - L : oy < 0 ? L - 3 : mh - 3 - L;   // 성 밖 칸 수
        return { sd, L, x, y, ox, oy, room };
      }
      function drWaveMob(D2, ladder) {
        const P = DR.GATE, f = ladder ? 'f32' : Math.random() < 0.5 ? 'f36' : 'f18', F = MAPBY[f]; if (!F || !F.mon) return;
        const g = D2.geo, dist = rand(2.2, Math.max(2.5, g.room - 0.5)) * TS, side = rand(-11, 11) * TS;
        const def = ladder ? Object.assign({}, F.mon, { name: '왜군 사다리병' }) : F.mon;
        const m = makeMon(def, P.lv); m.noRespawn = true; m.drW = { ladder, off: rand(-70, 70), cd: rand(0.3, 1) };
        m.x = m.hx = clamp(g.x + g.ox * dist + (g.oy ? side : 0), 3 * TS, (G.map.w - 3) * TS); m.y = m.hy = clamp(g.y + g.oy * dist + (g.ox ? side * 0.6 : 0), 3 * TS, (G.map.h - 3) * TS);
        G.mons.push(m);
      }
      function drGenSpawn(i) {
        const g = DR.gens[i], M = G.map.M, geo = drGeo(i), m = makeMon(Object.assign({}, g), M.rec, true);
        m.noRespawn = true; m.x = m.hx = geo.x - geo.ox * 3 * TS; m.y = m.hy = geo.y - geo.oy * 3 * TS + (geo.oy ? 0 : 40); m.aggro = true; G.mons.push(m);
        if (g.drRule.pos === 'guns') drSummon(m, 3);
        G.title = { t: 0, text: `${g.name} (Lv.${dgLv(M.rec)})`, sub: g.drRule.txt }; G.shake = 10; G.flash = 0.3; say(g.say, 5);
        if (G.drD) { G.drD.st = 'gen'; G.drD.broken = true; }
      }
      function drSummon(m, n) {
        const isBoss = !!m.def.drBoss, alive = G.mons.filter(q => !q.dead && q.drMin).length; if (alive >= 8) return;
        for (let i = 0; i < n; i++) { const F = MAPBY[isBoss && i === 2 ? 'f18' : 'f36']; if (!F) continue; const q = makeMon(Object.assign({}, F.mon, { name: isBoss ? '고니시 1군 조총병' : '마쓰라 조총병' }), Math.max(600, m.lvl - 10));
          const a = Math.random() * 6.28, x = m.x + Math.cos(a) * 110, y = m.y + Math.sin(a) * 70; q.x = q.hx = canStand(G.map, x, y) ? x : m.x; q.y = q.hy = canStand(G.map, x, y) ? y : m.y; q.noRespawn = true; q.aggro = true; q.drMin = true; G.mons.push(q); Fx.nova(q.x, q.y - 20, 50, ['fire', 'fire']); }
      }
      function spawnDr(M) {
        const k = M.dr, cx = G.map.w * TS / 2, cy = (G.map.h >> 1) * TS; G.drD = null;
        if (k === 'hub') { const n = drStr(); G.title = { t: 0, text: M.name, sub: n >= 4 ? '네 문을 모두 지켰다! 남문 밖 목판으로 가서 고니시와 싸우세요' : `지킨 문 ${n}/4 · 서문 아리마 · 북문 오무라 · 동문 소 요시토시 · 남문 마쓰라` }; drSoulSay(M.id); return; }
        if (k === 'gate') { const i = M.di, g = DR.gens[i];
          if (S.drg[i]) { say(`${g.name}은(는) 이미 이겼어요 · 이 문은 지켰어요 (${drStr()}/4)`, 3.5); G.drD = { i, geo: drGeo(i), st: 'done', broken: true, hp: DR.GATE.hp, drops: [] }; return; }   // v306 drops 빠져 drTick 오류 나던 것 고침
          G.drD = { i, geo: drGeo(i), hp: DR.GATE.hp, wave: 0, st: 'wait', t: 3, left: 0, spT: 0, tileT: 0, drops: [], tileUsed: false };
          if (S.drGate[i]) { G.drD.st = 'gen'; G.drD.broken = true; drGenSpawn(i); return; }   // 한 번 지킨 문 = 바로 장수전
          G.title = { t: 0, text: M.name, sub: `성문을 지켜라! 왜군 물결 3번 (성문 체력 ${fmtN(DR.GATE.hp)}) · 사다리병은 성문을 두 배로 때려요` }; say('성문 밖에서 북소리가 울린다… 왜군이 몰려온다! 성문이 부서지지 않게 막아요!', 4.5); return; }
        if (k === 'boss') {
          if (drStr() < 4) { say(`네 문을 모두 지켜야 남문 밖으로 나갈 수 있어요 (지금 ${drStr()}/4)`, 4); setTimeout(() => enter('dr_g0', { from: DR.bossMap }), 300); return; }
          G.px = cx; G.py = 4 * TS;
          const m = makeMon(Object.assign({}, DR.boss), DR.lv.boss, true); m.noRespawn = true; m.x = m.hx = cx; m.y = m.hy = cy + 2 * TS; m.aggro = true; G.mons.push(m);
          G.title = { t: 0, text: `${DR.boss.name} (Lv.${dgLv(DR.lv.boss)})`, sub: '받는 피해 늘 −30% · 송상현의 넋: "죽기는 쉬우나 길을 빌려주기는 어렵다!"' }; G.shake = 12; G.flash = 0.4; say(DR.boss.say, 5);
          G.bossT0 = Date.now(); G.drLoyal = false;
          setTimeout(() => { if (!(G.map && G.map.M.dr === 'boss') || G.dead) return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;   // v305 고니시 등장 영상(처음 한 번) → 목판 고르기 창
            playMovie('dr_konishi', { first: true, once: true }).then(() => { G.paused = false; if (G.map && G.map.M.dr === 'boss' && !G.dead) { G.bossT0 = Date.now(); tab.drNo = false; openPanel('drChoice'); } }); }, 1200);   // v302 목판 고르기 창
        }
      }
      let drSoulT = {};
      function drSoulSay(id) { const s = DR.SOULS[id]; if (!s || (drSoulT[id] || 0) > Date.now()) return; drSoulT[id] = Date.now() + 60000; setTimeout(() => { if (G.map && G.map.M.id === id) say(`${s.name}: "${s.say}"`, 6); }, 900); }
      function drKill(m) {
        const d = m.def; if (m.drSign) return drSignKill(m); if (d.drBoss) { if (m.isClone) return; return drWin(m); } if (d.drGen == null) return; const i = d.drGen;
        S.drg[i] = 1; S.drGate[i] = 1; const n = drStr(); if (G.drD) G.drD.st = 'done'; const got = drDrop(false);
        G.mons.forEach(q => { if (q.drMin && !q.dead) { q.dead = true; Fx.death(q.x, q.y - 30, q.def.colors, false); } });
        G.title = { t: 0, text: `${d.name}을(를) 물리쳤다!`, sub: `${DR.GEN[i][8].split(' · ')[0]}을(를) 지켰다 (${n}/4)` + (n >= 4 ? ' · 네 문을 모두 지켰다! 남문 밖 목판이 열렸어요' : '') + (got ? ' · ' + got : '') }; G.flash = 0.45; save(true);
      }
      function drWin(m) {
        G.mons.forEach(q => { if ((q.isClone || q.drMin || q.drSign) && !q.dead) { q.dead = true; Fx.death(q.x, q.y - 30, q.def.colors, false); } });   // v302 분신·조총병·목판 정리
        S.drg = [0, 0, 0, 0]; S.drWin = (S.drWin || 0) + 1; const first = !S.drAt;
        if (first) S.drAt = Date.now();
        const t = bossTimeRec('dr'); orbSync(true); const got = drDrop(true);
        G.title = { t: 0, text: '고니시 유키나가를 물리쳤다!', sub: (first ? '🔮 여섯 번째 구슬(주홍)을 얻었다! ' : '') + (got || '이번에는 장비가 나오지 않았어요 (붉은 조복 10% · 동래성 수성 세트 30%)') + (t ? ' · ' + t : '') };
        G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py); save(true);
        const drOut = () => { if (G.map && G.map.M.dr === 'boss') { enter(DR.entry, { from: DR.home }); say('되풀이되던 하루가 잠시 멈췄어요. 네 문을 다시 지키면 또 도전할 수 있어요', 5); } };
        setTimeout(() => { if (!(G.map && G.map.M.dr === 'boss')) return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;   // v305 승리 영상(처음 한 번) → 성 밖으로
          playMovie('dr_win', { first: true, once: true }).then(() => { G.paused = false; setTimeout(drOut, 1500); }); }, 6000);
      }
      function drBlock(to) {
        const T = MAPBY[to]; if (!T || !T.dr) return '';
        if (!drOpen()) return '동래성은 아직 준비 중이에요';
        if (T.dr === 'boss' && drStr() < 4) return `남문 밖 목판으로 가는 길이 막혀 있어요 · 네 문을 모두 지켜야 열려요 (지금 ${drStr()}/4)`;
        return '';
      }
      // 장수·고니시 받는 피해 (위치형)
      function drDmg(m, dmg) {
        const r = m.def.drRule, p = r.pos;
        if (p === 'all') { let k = 1 - r.cut; if (G.drLoyal) k *= 1.1;   // v302 충렬의 기운
          if (G.mons.some(q => q.drSign && !q.dead && Math.hypot(q.x - m.x, q.y - m.y) < 230)) { immTxt(m, '목판의 힘! −80% (목판을 먼저 부숴요)', '#FFD23F'); k *= 0.2; }
          dmg *= k; if (!m.isClone && !m.drDoomDone && m.hp - dmg < m.max * DR.doomAt - 1) dmg = Math.max(1, m.hp - (m.max * DR.doomAt - 1));   // 즉사기 단계를 건너뛰지 않게
          return dmg; }
        if (p === 'guns') { const n = G.mons.filter(q => q.drMin && !q.dead && Math.hypot(q.x - m.x, q.y - m.y) < 460).length; if (n >= 3) { immTxt(m, `조총병 ${n}명이 지켜요! −50% (조총병 먼저)`, '#FF9A3D'); return dmg * (1 - r.cut); } return dmg; }
        if (p === 'front') { if (m.ifc && Math.sign(G.px - m.x) === m.ifc) { immTxt(m, '큰 방패! −70% (등 뒤·옆을 노려요)', '#FFE45C'); return dmg * (1 - r.cut); } return dmg * 1.1; }
        if (p === 'fence') { if (m.drStun > 0) return dmg * 1.5; if (m.drFence > 0) { m.drFenceHp = (m.drFenceHp || 0) - 1; if (m.drFenceHp <= 0) { m.drFence = 0; float(m.x, m.y - m.spr.h - 40, '창 울타리를 부쉈다!', '#5AD88A', true); Fx.nova(m.x, m.y - 10, 150, ['wind', 'earth']); } else immTxt(m, `창 울타리! −60% (${m.drFenceHp}번 더 때리면 부서져요)`, '#5AD88A'); return dmg * (1 - r.cut); } return dmg; }
        if (p === 'smoke') { if (m.drClear) { immTxt(m, '연막이 걷혔다! 피해 ×2', '#FFE45C'); return dmg * 2; } immTxt(m, '연막 속! −50% (걷힐 때를 노려요)', '#9AE6FF'); return dmg * (1 - r.cut); }
        return dmg;
      }
      // 장수 몸짓: 기술마다 동작 그림 (F.anim 의 이름)
      function drPoseSet(m, k) { const p = m.def.drPose && m.def.drPose[k], F = m.def.frames; if (!p) return; const n = (F.anim && F.anim[p] || []).length || 2; m._hold = { k: p, until: performance.now() + Math.max(480, n * 130) }; }
      // 장수 넷·고니시 매 장면 (true = 이번 장면은 다른 움직임 안 함)
      function drGenTick(m, dt) {
        const r = m.def.drRule && m.def.drRule.pos, now = performance.now();
        if (r === 'front' && !(m.cast && m.cast.k === 'charge')) { const want = G.px < m.x ? -1 : 1; if (!m.ifc) m.ifc = want; if (want !== m.ifc) { m.ifcT = (m.ifcT || 0) + dt; if (m.ifcT > 1.0) { m.ifc = want; m.ifcT = 0; } } else m.ifcT = 0; }   // 큰 방패: 천천히 돌아섬 (1초)
        if (r === 'fence') {
          if (m.drStun > 0) { m.drStun -= dt; m.cast = null; m._hold = { k: 'hit', until: now + 150 }; return true; }
          const c = m.cast; if (c && c.k === 'charge' && c.t > 0.78 && c.t < 1.3 && m._lpx != null && Math.hypot(m.x - m._lpx, m.y - m._lpy) < 0.5) { m.drStun = 2; m.cast = null; G.shake = 10; float(m.x, m.y - m.spr.h - 30, '벽에 부딪혔다! 2초 기절 (피해 ×1.5)', '#FFE45C', true); Fx.nova(m.x, m.y - 20, 90, ['earth', 'earth']); }
          m._lpx = m.x; m._lpy = m.y;
          if (m.drFence > 0) m.drFence -= dt; else if ((m.drFT = (m.drFT == null ? 4 : m.drFT) - dt) <= 0) { m.drFT = 15; m.drFence = 7; m.drFenceHp = 10; m.drFx = m.x; m.drFy = m.y; float(m.x, m.y - m.spr.h - 30, '창 울타리!', '#5AD88A', true); m._hold = { k: 'cast', until: now + 520 }; }
        }
        if (r === 'smoke') { m.drSmT = (m.drSmT || 0) + dt; const ph = m.drSmT % 6.5, cl = ph > 5; if (cl && !m.drClear) float(m.x, m.y - m.spr.h - 30, '연막이 걷혔다!', '#FFE45C', true); m.drClear = cl; }
        return false;
      }
      // 성문 지키기 (문 방) · 물결 몬스터
      function drWaveMon(m, dt) {
        const D2 = G.drD; if (!D2 || D2.st !== 'wave') return false;
        const d = Math.hypot(G.px - m.x, G.py - m.y);
        if (!m.drW.ladder && d < 190 && !G.dead) { m.aggro = true; return false; }
        m.aggro = false;
        const g = D2.geo, shoot = m.def.kind === 'shoot' && !m.drW.ladder, back = shoot ? 150 : 34;
        const tx = g.x + g.ox * back + (g.oy ? m.drW.off : 0), ty = g.y + g.oy * back + (g.ox ? m.drW.off * 0.6 : 0) + (g.oy > 0 ? 10 : 0), dx = tx - m.x, dy = ty - m.y, l = Math.hypot(dx, dy);
        if (l > 8) { const sp = m.spd * (m.slow > 0 ? 0.5 : 1) * dt; moveMon(m, dx / l * Math.min(sp, l), dy / l * Math.min(sp, l)); m.wx = dx / l; m.wy = dy / l; }
        if (l < 40) { m.wx = 0; m.wy = 0; if ((m.drW.cd -= dt) <= 0) { m.drW.cd = 1; const k = (m.drW.ladder ? DR.GATE.ladderK : 1) * (shoot ? 0.8 : 1), dmg = Math.round(30 * k);
          D2.hp -= dmg; m.lunge = 0.25; G.texts.push({ x: g.x + rand(-40, 40), y: g.y - 70, text: '-' + dmg, color: m.drW.ladder ? '#FF5A5F' : '#FFB0A0', t: 0 });
          if (shoot) G.shots.push({ x: m.x, y: m.y - 30, vx: (g.x - m.x) * 2, vy: (g.y - 40 - m.y) * 2, life: 0.45, dmg: 0, lvl: 1, r: 5, color: '#FF9A3D', ghost: true });
          if (m.drW.ladder && Math.random() < 0.35) float(g.x, g.y - 110, '사다리병! 성문 ×2', '#FF5A5F'); } }
        return true;
      }
      function drTick(dt) {
        const D2 = G.drD, M = G.map && G.map.M; if (!M || !M.dr) return;
        if (M.id === DR.mk) DR.ROOFS.forEach(([x, y], k) => { const used = (G.drRoof || {})[k]; if (used) return; if (Math.hypot(G.px - (x + 0.5) * TS, G.py - (y + 1.5) * TS) < 70) { (G.drRoof = G.drRoof || {})[k] = 1; G.drTile = (G.drTile || 0) + 1; float(G.px, G.py - 90, '기왓장을 챙겼다! 🧱', '#FFE45C', true); say(`백성들이 모아 둔 기왓장을 챙겼어요 (${G.drTile}개) · 성문을 지킬 때 [기왓장!] 버튼을 누르세요`, 4); } });
        if (!D2 || M.dr !== 'gate') return;
        D2.drops = D2.drops.filter(q => { q.t += dt; if (!q.hit && q.t >= 0.55) { q.hit = true; G.shake = Math.max(G.shake, 4); G.mons.forEach(m => { if (m.dead || !m.drW || Math.hypot(m.x - q.x, m.y - q.y) > 75) return; m.stun = Math.max(m.stun || 0, 1); hitMon(m, m.max * 0.25, ['earth'], { noStun: true }); }); } return q.t < 1.1; });
        if (D2.tileT > 0) { D2.tileT -= dt; if ((D2.tileK = (D2.tileK || 0) - dt) <= 0) { D2.tileK = 0.4; const tg = G.mons.filter(m => !m.dead && m.drW); const t0 = tg.length ? pick(tg) : null; D2.drops.push({ x: t0 ? t0.x + rand(-20, 20) : D2.geo.x + rand(-150, 150), y: t0 ? t0.y + rand(-10, 10) : D2.geo.y + D2.geo.oy * 90 + rand(-40, 40), t: 0 }); } }
        if (D2.st === 'wait') { if ((D2.t -= dt) <= 0) { D2.wave++; D2.st = 'wave'; D2.left = DR.GATE.waves[D2.wave - 1]; D2.spT = 0; G.title = { t: 0, text: `왜군 물결 ${D2.wave}/3`, sub: `${D2.left}명이 몰려온다! 사다리병(성문 ×2)을 먼저!` }; } return; }
        if (D2.st !== 'wave') return;
        if (D2.left > 0 && (D2.spT -= dt) <= 0) { D2.spT = 0.7; D2.left--; drWaveMob(D2, Math.random() < 0.3); }
        if (D2.hp <= 0) {   // 실패: 그 문 처음부터
          G.mons.forEach(m => { if (m.drW && !m.dead) m.dead = true; }); D2.hp = DR.GATE.hp; D2.wave = 0; D2.st = 'wait'; D2.t = 6; D2.left = 0; D2.tileT = 0;
          G.shake = 14; G.flash = 0.4; G.title = { t: 0, text: '성문이 부서졌다…', sub: '6초 뒤 물결 1부터 다시 시작해요 (성문 체력 다시 참)' }; return; }
        if (D2.left <= 0 && !G.mons.some(m => m.drW && !m.dead)) {
          if (D2.wave < 3) { D2.st = 'wait'; D2.t = 4; say(`물결 ${D2.wave}을(를) 막았어요! 다음 물결이 온다…`, 3); }
          else { D2.st = 'gen'; say('왜군 물결을 모두 막았다! …그런데 성문 너머에서 장수의 고함이 들린다!', 3.5); setTimeout(() => { if (G.drD === D2 && G.map.M.dr === 'gate') drGenSpawn(D2.i); }, 1800); }
        }
      }
      function drTileUse() {
        const D2 = G.drD; if (!D2 || D2.st !== 'wave' || D2.tileUsed || !(G.drTile > 0)) return;
        D2.tileUsed = true; G.drTile--; D2.tileT = DR.GATE.tileSec; float(G.px, G.py - 90, '기왓장이다! 백성들이 지붕 위에서 던진다!', '#FFE45C', true); G.shake = 6;
      }
      const drIm = n => img79(n);
      // 바닥 쪽 그림: 성벽·성문·지붕·진영 소품 (사람보다 뒤에 그리지 않고 아래쪽 y 로 줄 세움 → list 에 넣음)
      // v306 불타는 집·나무 효과: 일렁이는 불빛 + 피어오르는 연기 + 튀는 불씨 (그림 위에 코드로)
      function drFireFx(c, x, y, s, now, smokeOnly) {
        const t = now / 1000, sd = (x * 0.013 + y * 0.007) % 10;
        c.save();
        if (!smokeOnly) { const fl = 0.75 + 0.25 * Math.sin(t * 10.5 + sd) * Math.sin(t * 6.3 + sd * 2); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y + s * 0.15, s * 0.75, '#FF7A2A', 0.34 * fl); Fx.drawGlow(c, x, y + s * 0.1, s * 0.35, '#FFD23F', 0.22 * fl); c.globalCompositeOperation = 'source-over'; }
        for (let k = 0; k < 5; k++) { const p = (t / 3.2 + k / 5 + sd) % 1, r = s * (0.10 + 0.22 * p), X = x + Math.sin(t * 0.8 + k * 1.7 + sd) * s * 0.12 + p * s * 0.25, Y = y - p * s * 1.5;
          c.globalAlpha = (smokeOnly ? 0.22 : 0.34) * (1 - p) * Math.min(1, p * 6); c.fillStyle = k % 2 ? '#3A3036' : '#5A4E52'; c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2); c.fill(); }
        if (!smokeOnly) { c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 7; k++) { const p = (t / 1.6 + k / 7 + sd * 0.37) % 1, X = x + Math.sin(k * 2.3 + sd) * s * 0.3 + Math.sin(t * 3 + k) * 6, Y = y + s * 0.1 - p * s * 1.1;
          c.globalAlpha = 0.9 * (1 - p); c.fillStyle = k % 3 ? '#FFB13D' : '#FFE45C'; const z = 2 + (k % 3); c.fillRect(X, Y, z, z); } }
        c.restore();
      }
      // v306 동래성 던전 분위기 (화면 전체): 붉은 하늘빛 가장자리 · 날리는 불씨 · 재
      function drMood(c, now, cx, cy) {
        if (G.room) return; const t = now / 1000, fl = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
        c.save();
        const vg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(255,90,30,0)'); vg.addColorStop(1, `rgba(150,40,10,${0.30 + 0.04 * Math.sin(t * 1.3)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(255,120,40,.05)'; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 46; i++) { const sp = 30 + fl(i, 1) * 55, life = (t * sp / 300 + fl(i, 2)) % 1, x = ((fl(i, 3) * (W + 80) - cx * 0.35 + Math.sin(t * 1.7 + i) * 16 + life * 60) % (W + 80) + W + 80) % (W + 80) - 40, y = ((H + 20 - life * (H + 60) - cy * 0.35) % (H + 60) + H + 60) % (H + 60) - 30;
          c.globalAlpha = Math.sin(life * Math.PI) * 0.85; c.fillStyle = fl(i, 4) < 0.5 ? '#FFB13D' : '#FF6A2A'; const z = 2 + fl(i, 5) * 2.5; c.fillRect(x, y, z, z); }
        c.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 26; i++) { const life = (t * (14 + fl(i, 6) * 18) / 300 + fl(i, 7)) % 1, x = ((fl(i, 8) * (W + 80) - cx * 0.5 + t * 25 + Math.sin(t + i) * 20) % (W + 80) + W + 80) % (W + 80) - 40, y = ((fl(i, 9) * (H + 40) + life * 120 - cy * 0.5) % (H + 40) + H + 40) % (H + 40) - 20;
          c.globalAlpha = 0.45; c.fillStyle = '#4A4248'; c.fillRect(x, y, 2.5, 2.5); }
        c.restore();
      }
      // v306 동래 마을 12시 던전 입구 표시 (선생님 12/10 '둘 다'): 횃불 둘 + 「동래성」 표지판 + 주홍 소용돌이 + 흔들리는 화살표 · 동래성이 열린 사람만
      function drGateMark(list, now) {
        const g = (G.map.gates || []).find(q => q.to === DR.entry); if (!g || !drOpen()) return;
        const t = now / 1000, gx = (g.a0 + g.a1 + 1) / 2 * TS, L = g.a0 * TS - 14, R = (g.a1 + 1) * TS + 14, ty = 5.4 * TS;
        list.push({ y: 1.8 * TS, drp: c => {   // 주홍 소용돌이 (땅 위 · 입구 칸)
          c.save(); c.translate(gx, 1.9 * TS); c.scale(1, 0.55); c.globalCompositeOperation = 'lighter';
          Fx.drawGlow(c, 0, 0, 120, '#FF6A2A', 0.42 + 0.08 * Math.sin(t * 3));
          for (let k = 0; k < 4; k++) { c.strokeStyle = k % 2 ? '#FFB13D' : '#FF5A2A'; c.globalAlpha = 0.75 - k * 0.12; c.lineWidth = 6 - k; c.beginPath(); for (let a = 0; a < Math.PI * 3.2; a += 0.12) { const r = 8 + a * 9 + k * 4, A = a + t * (2.2 + k * 0.25) + k * 1.6; a === 0 ? c.moveTo(Math.cos(A) * r, Math.sin(A) * r) : c.lineTo(Math.cos(A) * r, Math.sin(A) * r); } c.stroke(); }
          c.restore(); } });
        [L, R].forEach((x, i) => list.push({ y: ty, drp: c => {   // 횃불
          c.save(); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, ty, 12, 4, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#3A2410'; c.fillRect(x - 4, ty - 62, 8, 62); c.fillStyle = '#7A4E28'; c.fillRect(x - 3, ty - 62, 3, 62); c.fillStyle = '#5A3A1E'; c.fillRect(x - 9, ty - 68, 18, 9);
          const f = Math.sin(t * 13 + i * 2) * 0.5 + 0.5; c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, ty - 80, 70, '#FF8A2A', 0.45 + 0.15 * f);
          c.fillStyle = '#FF5A2A'; c.beginPath(); c.moveTo(x - 10, ty - 68); c.quadraticCurveTo(x - 12, ty - 88, x + Math.sin(t * 9 + i) * 4, ty - 104 - f * 6); c.quadraticCurveTo(x + 12, ty - 86, x + 10, ty - 68); c.fill();
          c.fillStyle = '#FFD23F'; c.beginPath(); c.moveTo(x - 5, ty - 68); c.quadraticCurveTo(x - 6, ty - 82, x + Math.sin(t * 11 + i) * 3, ty - 92 - f * 4); c.quadraticCurveTo(x + 6, ty - 80, x + 5, ty - 68); c.fill();
          c.restore(); } }));
        const sx = L - 2.6 * TS, sy = ty + 6;
        list.push({ y: sy, drp: c => {   // 나무 표지판
          c.save(); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(sx, sy, 26, 6, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#5A3A1E'; c.fillRect(sx - 4, sy - 56, 8, 56); c.fillStyle = '#3A2410'; rr(c, sx - 64, sy - 96, 128, 44, 5); c.fill(); c.fillStyle = '#C8955A'; rr(c, sx - 61, sy - 93, 122, 38, 4); c.fill();
          c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1D2340'; c.fillText('↑ 🏯 동래성', sx, sy - 82); c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.fillText(`환생 ${DR.minReb} 이상`, sx, sy - 64);
          c.restore(); } });
        list.push({ y: 99999, drp: c => {   // 흔들리는 화살표 + 글씨 (맨 위)
          const b = Math.sin(t * 4) * 8, ay = 4.3 * TS + b; c.save();
          c.fillStyle = '#FF7A2A'; c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.beginPath(); c.moveTo(gx, ay - 34); c.lineTo(gx - 24, ay - 6); c.lineTo(gx - 9, ay - 6); c.lineTo(gx - 9, ay + 18); c.lineTo(gx + 9, ay + 18); c.lineTo(gx + 9, ay - 6); c.lineTo(gx + 24, ay - 6); c.closePath(); c.fill(); c.stroke();
          c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeText('동래성 던전', gx + 32, ay - 4); c.fillStyle = '#FFD23F'; c.fillText('동래성 던전', gx + 32, ay - 4);
          c.restore(); } });
      }
      function drProps(list, now) {
        const M = G.map.M, mw = G.map.w, mh = G.map.h, cx = (mw >> 1) * TS, cy = (mh >> 1) * TS, P = (n, x, y, w, a) => { list.push({ y, drp: c => { const im = drIm(n); if (!im) return; const h = w * im.naturalHeight / im.naturalWidth; c.save(); if (a != null) c.globalAlpha = a; c.drawImage(im, x - w / 2, y - h, w, h); c.restore(); } }); };
        if (M.dr === 'gate') {
          const D2 = G.drD, i = M.di, g = drGeo(i);
          if (g.oy) { for (let x = 2; x < mw - 2; x += 4) { const X = (x + 2) * TS; if (Math.abs(X - g.x) < 4 * TS) continue; P('dr_wall', X, (g.L + 1) * TS + 6, 4 * TS + 6); }
            [2.2 * TS, (mw - 2.2) * TS, g.x - 4.6 * TS, g.x + 4.6 * TS].forEach(X => P('dr_tower', X, (g.L + 1) * TS + 14, 4.2 * TS)); }   // v306 성벽 끝·성문 양옆 망루 (끝이 뚝 끊기던 것 · 이음매 가림)
          else { const wv = drIm('dr_wallv'), y0 = 2, gy0 = (mh >> 1) - 3, gy1 = (mh >> 1) + 2, WW = 100, PH = 7;   // v306 세로 성벽 = 세로용 그림(dr_wallv)을 한 칸 줄씩 이어 그림 (예전: 가로 성벽 조각을 세워 잘려 보였음)
            if (wv) for (let y = y0; y < mh - 2; y++) { if (y >= gy0 && y <= gy1) continue; const k = (y - y0) % PH, sh = wv.naturalHeight / PH; list.push({ y: (y + 1) * TS, drp: c => c.drawImage(wv, 0, k * sh, wv.naturalWidth, sh, g.x - WW / 2, y * TS, WW, TS + 0.5) }); }
            [5 * TS, gy0 * TS + 6, (gy1 + 7.6) * TS, (mh - 1.4) * TS].forEach(Y => P('dr_tower', g.x, Y, 3.8 * TS)); }   // 성벽 끝·성문 위아래 망루
          const broken = !D2 || D2.broken || D2.st === 'gen' || D2.st === 'done';
          P(broken ? 'dr_gate_broken' : 'dr_gate', g.x, (g.oy ? (g.L + 1) * TS : g.y + 3 * TS) + 8, broken ? 6.4 * TS : 6 * TS, g.ox && !broken ? 0.95 : 1);
          if (D2 && D2.st === 'wave') G.mons.forEach(m => { if (m.drW && m.drW.ladder && !m.dead && Math.hypot(m.x - g.x, m.y - g.y) < 120) P('dr_ladder', m.x + 10, m.y - 6, 54); });
          P('dr_flag', g.x - 4.2 * TS * (g.oy ? 1 : 0) - (g.ox ? 0 : 0), (g.oy ? (g.L + 1) * TS - 10 : g.y - 3.5 * TS), 60);
        }
        if (M.id === DR.mk) DR.ROOFS.forEach(([x, y], k) => { P('dr_roof' + (k === 1 ? 1 : 2), (x + 0.5) * TS, (y + 1) * TS, 5 * TS); });
        if (M.id === 'dr_in') { P('dr_camp', 8 * TS, 9 * TS, 6 * TS); P('dr_camp', 32 * TS, 10 * TS, 6 * TS); P('dr_cannon', 11 * TS, 20 * TS, 4 * TS); P('dr_cannon', 29 * TS, 21 * TS, 4 * TS); P('dr_flag', 15 * TS, 7 * TS, 60); P('dr_flag', 25 * TS, 7 * TS, 60); }
        if (M.id === 'dr_br') list.push({ y: -1, drp: c => { const im = drIm('dr_bridge'); if (im) c.drawImage(im, cx - 3.5 * TS, cy - 2.5 * TS, 7 * TS, 7 * TS * im.naturalHeight / im.naturalWidth); } });
        if (M.id === 'dr_wg') P('dr_watergate', cx, 5 * TS, 7 * TS);
        if (M.id === DR.hub) P('dr_hall', cx, cy - 2 * TS, 9 * TS);
        if (M.dr === 'boss') { drShelters().forEach(q => { const by = q.y + 20, hw = 2.2 * TS, under = Math.abs(G.px - q.x) < hw + 10 && G.py < by + 6 && G.py > by - 4.4 * TS * 0.8; P('dr_roof2', q.x, by, 4.4 * TS, under ? 0.42 : 1); });   // v306 지붕 = 온전한 집 (밑에 들어가면 비쳐 보임 · 예전엔 늘 반투명이라 잘린 집처럼 보였음)
          P(G.mons.some(q => q.def.drBoss && !q.dead) ? 'dr_sign' : 'dr_sign_broken', cx - 7 * TS, 5 * TS, 4 * TS); P('dr_flag', cx + 12 * TS, 6 * TS, 64); P('dr_cannon', cx + 10 * TS, cy + 6 * TS, 4 * TS); }
        const s = DR.SOULS[M.id];
        if (s) { const sx = cx + (M.id === DR.hub ? 0 : 5 * TS), sy = cy + (M.id === DR.hub ? 1.5 * TS : -1 * TS); list.push({ y: sy, drp: c => {
          const n = s.anim[Math.floor(now / 380) % s.anim.length], im = drIm(n); const bob = Math.sin(now / 600) * 5;
          c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, sx, sy - 70 + bob, 90, s.col, 0.25 + 0.08 * Math.sin(now / 400)); c.restore();
          if (im) { const h = 150, w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha = 0.92; c.drawImage(im, sx - w / 2, sy - h + bob, w, h); c.restore(); }
          c.save(); c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(s.name, sx, sy - 160 + bob); c.fillStyle = s.col; c.fillText(s.name, sx, sy - 160 + bob); c.restore();
          if (Math.hypot(G.px - sx, G.py - sy) < 110) drSoulSay(M.id);
        } }); }
      }
      // 사람 위쪽: 창 울타리 · 연막 · 기왓장 떨어짐
      function drTop(c, now) {
        G.mons.forEach(m => {
          if (m.dead) return;
          if (m.drFence > 0) { c.save(); c.strokeStyle = '#5AD88A'; c.lineWidth = 3; c.globalAlpha = 0.85; const R = 150; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, x = m.x + Math.cos(a) * R, y = m.y + Math.sin(a) * R * 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 6, y - 34); c.stroke(); } c.globalAlpha = 0.25; c.beginPath(); c.ellipse(m.x, m.y, R, R * 0.55, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
          if (m.def.drRule && m.def.drRule.pos === 'smoke' && !m.drClear) { c.save(); for (let k = 0; k < 6; k++) { const a = now / 1400 + k, r = 70 + 16 * Math.sin(now / 500 + k); c.globalAlpha = 0.22; c.fillStyle = '#DDE6F5'; c.beginPath(); c.ellipse(m.x + Math.cos(a) * 46, m.y - 60 + Math.sin(a) * 30, r, r * 0.7, 0, 0, Math.PI * 2); c.fill(); } c.restore(); }
        });
        const D2 = G.drD; if (!D2 || G.map.M.dr !== 'gate') return;
        D2.drops.forEach(q => { const im = drIm(q.hit ? 'dr_tile_broken' : 'dr_tile'); if (!im) return; const k = Math.min(1, q.t / 0.55), y = q.y - 260 * (1 - k); c.save(); c.globalAlpha = q.hit ? Math.max(0, 1 - (q.t - 0.55) / 0.55) : 1; c.drawImage(im, q.x - 30, y - 46, 60, 46); c.restore(); });
      }
      // 화면 위 HUD: 성문 체력 · 물결 · 기왓장 버튼
      function drawDrHud(c, now) {
        G.drBtn = null; const D2 = G.drD; if (!D2 || G.map.M.dr !== 'gate' || D2.st === 'done' || D2.st === 'gen') return;
        const bw = 360, x = W / 2 - bw / 2, y = 92, k = Math.max(0, D2.hp / DR.GATE.hp);
        c.save(); c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, x - 8, y - 22, bw + 16, 46, 10); c.fill(); c.strokeStyle = '#C9A24A'; c.lineWidth = 2; rr(c, x - 8, y - 22, bw + 16, 46, 10); c.stroke();
        c.fillStyle = '#3A1E28'; rr(c, x, y + 4, bw, 12, 6); c.fill(); c.fillStyle = k > 0.5 ? '#3DDC84' : k > 0.25 ? '#FFD23F' : '#FF5A5F'; rr(c, x, y + 4, bw * k, 12, 6); c.fill();
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFF4D0';
        const alive = G.mons.filter(m => m.drW && !m.dead).length;
        c.fillText(`🏯 성문 ${fmtN(Math.max(0, Math.round(D2.hp)))} / ${fmtN(DR.GATE.hp)} · ` + (D2.st === 'wait' ? (D2.wave ? `다음 물결 ${Math.ceil(D2.t)}초` : `물결 1 시작까지 ${Math.ceil(D2.t)}초`) : `물결 ${D2.wave}/3 · 왜군 ${alive + D2.left}명`), W / 2, y - 7);
        if (D2.tileT > 0) { c.fillStyle = '#FFE45C'; c.fillText(`🧱 기왓장 비 ${Math.ceil(D2.tileT)}초`, W / 2, y + 34); }
        else if (D2.st === 'wave' && !D2.tileUsed && G.drTile > 0) { const b = { x: W / 2 - 70, y: y + 26, w: 140, h: 34 }; G.drBtn = b; const p = 0.5 + 0.5 * Math.sin(now / 200);
          c.fillStyle = '#FFD23F'; rr(c, b.x, b.y, b.w, b.h, 9); c.fill(); c.strokeStyle = `rgba(255,255,255,${0.4 + 0.5 * p})`; c.lineWidth = 3; rr(c, b.x, b.y, b.w, b.h, 9); c.stroke(); c.fillStyle = '#1D2340'; c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.fillText(`🧱 기왓장! (${G.drTile})`, W / 2, b.y + b.h / 2 + 1); }
        else if (D2.st === 'wave' && !D2.tileUsed && !(G.drTile > 0)) { c.fillStyle = '#9AE6FF'; c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.fillText('남쪽 장터 지붕에서 기왓장을 챙겨 오면 도움을 받을 수 있어요', W / 2, y + 34); }
        c.restore();
      }
      /* ── v302 고니시 3단계 (시안 v3 6장) ── 1 약봉지 → 2 목판 넷(곁에서 −80%) → 3 되감기·평양성의 기억 · 20% 즉사기 「대포 집중 포격」 · 10% 최후의 돌격 */
      const drShelters = () => { const mp = G.map, cx = mp.w >> 1, cy = mp.h >> 1; return DR.SHELTER.map(([dx, dy]) => ({ x: (cx + dx) * TS, y: (cy + dy) * TS, r: 78 })); };
      function drSigns(m) {
        const cx = (G.map.w >> 1) * TS, cy = (G.map.h >> 1) * TS;
        [[-6, -5], [6, -5], [-6, 5], [6, 5]].forEach(([dx, dy]) => { const q = makeMon({ name: '왜군 목판', img79: 'dr_sign', h: 76, kind: 'aggro', shape: 'golem', colors: { a: '#C8922E', b: '#6B4A12', c: '#FFF4D0', d: '#FFD23F' } }, m.lvl);
          q.x = q.hx = cx + dx * TS; q.y = q.hy = cy + dy * TS; q.max = q.hp = Math.round(m.max * 0.035); q.spd = 0; q.noRespawn = true; q.drSign = true; q.exp = 0; q.gold = 0; G.mons.push(q); Fx.nova(q.x, q.y - 20, 70, ['earth', 'earth']); });
      }
      function drBossTick(m, dt) {
        const now = performance.now(), k = m.hp / m.max;
        if (m.drDoom) {   // 즉사기 시전 (보스 무적 · 기왓장 지붕 밑만 안전)
          const J = m.drDoom; J.t += dt; m.cast = null; m.slam = null; m.inv2 = Math.max(m.inv2 || 0, 0.2); m._hold = { k: 'cmd', until: now + 200 };
          if (J.t < DR.doomT) return true;
          m.drDoom = null; m.skCd = 1.4; G.flash = 0.8; G.shake = 20;
          drShelters().forEach(s => Fx.nova(s.x, s.y - 10, 60, ['earth', 'light']));
          for (let i = 0; i < 10; i++) { const x = G.px + rand(-420, 420), y = G.py + rand(-260, 260); Fx.nova(x, y, 120, ['fire', 'fire']); }
          if (G.dead) return true;
          const safe = drShelters().some(s => Math.hypot(G.px - s.x, (G.py - s.y) / 0.7) < s.r);
          if (safe) float(G.px, G.py - 90, '기왓장 지붕 밑에서 버텼다!', '#9AF0B0', true);
          else if (godOn()) float(G.px, G.py - 90, '즉사기! (무적 아이디라 버팀)', '#FF4A3A', true);
          else { G.inv = 0; S.hp = 0; G.texts.push({ x: G.px, y: G.py - 70, text: '즉사!', color: '#FF4A3A', t: 0, big: true }); die(); }
          return true;
        }
        if (!m.drPh) { m.drPh = 1; m.skl = DR.PH[0].slice(); }
        if (m.drPh === 1 && k <= 0.6) { m.drPh = 2; m.skl = DR.PH[1].slice(); m.cast = null; drSigns(m); G.shake = 10;
          G.title = { t: 0, text: '2단계 · 목판', sub: '고니시가 목판 넷을 꽂았다! 목판 곁에서는 받는 피해 −80% · 목판을 먼저 부숴요' }; say('고니시: "길을 빌려 달라는 글을 네 군데에 세워라!"', 4); }
        if (m.drPh === 2 && k <= 0.3) { m.drPh = 3; m.skl = DR.PH[2].slice(); m.cast = null; G.shake = 12; G.flash = 0.3;
          G.title = { t: 0, text: '3단계 · 되감기', sub: '고니시가 시간을 되감는다! 평양성의 기억(분신) · 진짜는 그림자가 있어요' };
          if (m.hist && m.hist.length >= 10 && !m.rewound) { const h = m.hist[0]; m.rewound = true; Fx.nova(m.x, m.y - 40, 110, ['light', 'dark']); m.x = h.x; m.y = h.y; m.hp = Math.min(m.max * 0.36, Math.max(m.hp, h.hp)); Fx.nova(m.x, m.y - 40, 110, ['light', 'dark']); float(m.x, m.y - m.spr.h - 40, '되감기! (한 번)', '#C8A8FF', true); m._hold = { k: 'rewind', until: now + 700 }; } }
        if (!m.drDoomDone && k <= DR.doomAt) { m.drDoomDone = true; m.drDoom = { t: 0 }; G.shake = 14;
          G.title = { t: 0, text: '즉사기 「대포 집중 포격」', sub: `${DR.doomT}초 안에 기왓장 지붕 밑(세 곳)으로!` }; say('송상현의 넋: "지붕 밑으로 피하게! 백성들이 기왓장으로 지붕을 막아 두었네!"', 4); return true; }
        if (!m.drLast && k <= 0.1) { m.drLast = true; m.spd *= 1.4; m.skl = ['charge3', 'sweep', 'spin', 'charge3']; float(m.x, m.y - m.spr.h - 40, '최후의 돌격!', '#FF4A3A', true); G.shake = 10; }
        return false;
      }
      function drSignKill(q) { const lines = ['길은 빌려줄 수 없다!', '죽기는 쉬우나 길을 빌려주기는 어렵다!', '이 성은 끝까지 지킨다!', '백성의 하루를 돌려 다오!'], n = G.mons.filter(x => x.drSign && !x.dead).length;
        float(q.x, q.y - 110, '송상현의 넋: "' + lines[(4 - n - 1 + 4) % 4] + '"', '#FF5A5F', true); Fx.nova(q.x, q.y - 30, 90, ['fire', 'light']); if (!n) say('목판 넷을 모두 부쉈다! 이제 고니시를 지키는 힘이 없어요', 3.5); }
      function drawDrBoss(c, now) {   // 즉사기 바닥 (붉은 바닥 + 지붕 밑만 밝음) · 목판 곁 붉은 고리
        if (G.map.M.dr !== 'boss') return;
        const m = G.mons.find(q => q.def.drBoss && !q.isClone && !q.dead); if (!m) return;
        G.mons.forEach(q => { if (!q.drSign || q.dead) return; c.save(); c.strokeStyle = '#FFD23F'; c.globalAlpha = 0.35 + 0.2 * Math.sin(now / 250); c.lineWidth = 3; c.beginPath(); c.ellipse(q.x, q.y, 230, 230 * 0.62, 0, 0, Math.PI * 2); c.stroke(); c.restore(); });
        const J = m.drDoom; if (!J) return;
        c.save();
        drShelters().forEach(s => { c.strokeStyle = '#3DDC84'; c.lineWidth = 4; c.globalAlpha = 0.6 + 0.4 * Math.sin(now / 120); c.beginPath(); c.ellipse(s.x, s.y, s.r, s.r * 0.7, 0, 0, Math.PI * 2); c.stroke(); });
        c.restore();
      }
      function drawDrBossHud(c, now) {
        const m = G.map.M.dr === 'boss' && G.mons.find(q => q.def.drBoss && !q.isClone && q.drDoom && !q.dead); if (!m) return;
        const left = Math.max(0, DR.doomT - m.drDoom.t), k = Math.min(1, m.drDoom.t / DR.doomT);
        c.save(); c.fillStyle = `rgba(232,64,42,${(0.2 + 0.25 * k + 0.08 * Math.sin(now / 90)).toFixed(3)})`; c.beginPath(); c.rect(0, 0, W, H);   // 바닥 전체 빨강 · 지붕 밑만 구멍
        drShelters().forEach(q => { const x = q.x - cam.x, y = q.y - cam.y; c.moveTo(x + q.r, y); c.ellipse(x, y, q.r, q.r * 0.7, 0, 0, Math.PI * 2); }); c.fill('evenodd'); c.restore();
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.font = '30px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FF5A5F';
        const t = `💣 대포 집중 포격 ${left.toFixed(1)}초 · 기왓장 지붕 밑으로!`; c.strokeText(t, W / 2, 110); c.fillText(t, W / 2, 110); c.restore();
      }
      /* 목판 고르기 창: [길을 빌려준다] → 송상현의 넋이 고개를 저음 · [죽기는 쉬우나 길을 빌려주기는 어렵다] → 충렬의 기운(이 싸움에서 공격 +10%) */
      function drChoiceHtml() {
        return `<div style="text-align:center"><img src="games/action/rpg/img/v79/dr_sign.png?v=302" alt="" style="width:150px;image-rendering:auto">
          <p style="font-size:20px;color:#FFE45C;margin:6px 0">戰則戰矣 不戰則假道</p><p style="font-size:16px;color:#FFF4D0;margin:0 0 12px">"싸우려면 싸우고, 싸우지 않으려면 길을 빌려라"</p>
          ${tab.drNo ? `<p style="color:#FF8A8E;margin:0 0 12px">송상현의 넋이 조용히 고개를 젓는다… "다시 생각해 보게."</p>` : ''}
          <div style="display:grid;gap:10px;max-width:520px;margin:0 auto"><button type="button" class="btn" data-drc="0">길을 빌려준다</button><button type="button" class="btn btn-primary" data-drc="1">죽기는 쉬우나 길을 빌려주기는 어렵다</button></div></div>`;
      }
      function drChoose(v) {
        if (v === '0') { tab.drNo = true; renderPanel(); return; }
        tab.drNo = false; G.drLoyal = true; closePanel(); G.flash = 0.4; Fx.levelUp(G.px, G.py);
        G.title = { t: 0, text: '충렬의 기운!', sub: '송상현의 붉은 기운이 몸을 감싼다 · 이 싸움에서 공격 +10%' }; G.bossT0 = Date.now();
      }
      /* v310 왕인의 천자문 책갑 「글자 방패」 · 세트 「흑의장군」(회피형) */
      function bkDodge(src) {
        const pvp = !!(src && src.pvp) || !!(G.duel && G.duel.st !== 'end');
        if (G.glyphSh) { G.glyphSh = false; G.inv = 0.3; float(G.px, G.py - 90, '글자 방패가 막았다!', '#FFE45C'); Fx.nova(G.px, G.py - 30, 60, ['light', 'light']); return true; }
        if (G.bkMemT > 0) { if (!(G.spTxT > 0)) { G.spTxT = 0.4; G.texts.push({ x: G.px, y: G.py - 64, text: '첫 싸움의 기억', color: '#E8C547', t: 0 }); } return true; }
        if (ST.setEva && Math.random() < ST.setEva / 100 * (pvp ? 0.5 : 1)) { G.inv = 0.2; G.texts.push({ x: G.px + rand(-8, 8), y: G.py - 64, text: '회피!', color: '#E8C547', t: 0 }); if (ST.setEvaAtk) G.bkNext = true; return true; }
        return false;
      }
      function bkAtk(pvp) { if (!G.bkNext || !ST.setEvaAtk) return 0; G.bkNext = false; return pvp || (G.duel && G.duel.st !== 'end') ? ST.setEvaAtk / 2 : ST.setEvaAtk; }   // ② 피한 뒤 다음 공격 하나
      function bkMemCheck() {
        if (!ST.setMem || G.dead || S.hp <= 0) return; const SS = D.SETS.bk || {}; if (S.hp >= ST.hp * (SS.memAt || 0.3) || G.bkMemT > 0) return;
        if (Date.now() < (G.bkMemAt || 0) + (SS.memCd || 60) * 1000) return;
        G.bkMemAt = Date.now(); G.bkMemT = (SS.memSec || 3) * (G.duel && G.duel.st !== 'end' ? 0.5 : 1);
        G.title = { t: 0, text: '첫 싸움의 기억!', sub: `정발 장군의 검은 옷이 감싼다 · ${G.bkMemT}초 동안 모든 공격을 피해요` }; G.shake = Math.max(G.shake, 6); Fx.burst(G.px, G.py - 30, 18, Fx.pal('dark'));
      }
      function bsDrop(boss) {   // 히데요시: 천자문 책갑 10% · 세트 30% / 장수: 세트 5%
        const SS = D.SETS.bk, roll = Math.random(); let gid = null, nm = '';
        if (boss && roll < SS.spDrop) { const u = newUid(), base = ITEMS.rgWI, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0]) && o[0] !== 'glyph').slice(0, 2);
          S.gear[u] = { b: 'rgWI', en: 0, q: rollQ(), op: [['glyph', 10]].concat(good.map(q => [q, OPTS[q].max]), rest) }; gid = regGear(u, S.gear[u]); nm = base.name; }
        else if (boss ? roll < SS.spDrop + SS.drop : roll < SS.genDrop) { gid = makeSetGear('bk'); nm = gid ? ITEMS[gid].name.replace(/^\+\d+ /, '') : ''; }
        if (!gid) return '';
        if (!addItem(gid, 1)) { S.store.push({ id: gid, n: 1 }); return nm + '을(를) 얻었다! (가방이 가득 차서 창고로)'; }
        return nm + '을(를) 얻었다!';
      }
      /* v302 세트 「동래성 수성」 */
      function drSetHit(dmg, src) {
        if (G.duel && G.duel.st !== 'end') return; const SS = D.SETS.dr || {};
        if (ST.setTile && Math.random() < ST.setTile / 100) { let n = 0; G.mons.forEach(m => { if (m.dead || m.pvp || Math.hypot(m.x - G.px, m.y - G.py) > (SS.tileR || 120)) return; if (!m.def.noCC) m.stun = Math.max(m.stun || 0, 1); n++; }); Fx.nova(G.px, G.py - 20, SS.tileR || 120, ['earth', 'earth']); float(G.px, G.py - 100, '기왓장!' + (n ? ` (${n} 기절)` : ''), '#E8504A'); }
        if (ST.setCtr) { const C = G.drCtr || (G.drCtr = { on: false, t: 0, acc: 0, cd: 0 }); if (!C.on && C.cd <= 0) { C.on = true; C.t = SS.ctrSec || 5; C.acc = 0; float(G.px, G.py - 110, '전사이가도난! 피해를 모은다', '#E8504A', true); } if (C.on) C.acc += dmg * ST.setCtr / 100; }
      }
      function drSetTick(dt) {
        const mv = Math.hypot(G.px - (G._spx == null ? G.px : G._spx), G.py - (G._spy == null ? G.py : G._spy)); G.standT = mv < 0.5 ? (G.standT || 0) + dt : 0; G._spx = G.px; G._spy = G.py;
        const C = G.drCtr; if (!C) return; if (C.cd > 0) C.cd -= dt;
        if (C.on && (C.t -= dt) <= 0) { C.on = false; C.cd = (D.SETS.dr || {}).ctrCd || 20; const dmg = Math.round(C.acc), R0 = (D.SETS.dr || {}).ctrR || 320; if (dmg <= 0) return;
          let n = 0; G.mons.forEach(m => { if (m.dead || m.pvp || Math.hypot(m.x - G.px, m.y - G.py) > R0) return; hitMon(m, dmg, ['earth'], { refl: true, noStun: true }); Fx.nova(m.x, m.y - 30, 70, ['earth', 'fire']); n++; });
          G.shake = Math.max(G.shake, 8); float(G.px, G.py - 110, `기왓장 반격! ${fmtN(dmg)}` + (n ? ` × ${n}` : ''), '#FFD23F', true); }
      }
      function drDrop(boss) {   // 고니시: 붉은 조복 10% · 세트 30% / 왜장: 세트 5%
        const SS = D.SETS.dr, roll = Math.random(); let gid = null, nm = '';
        if (boss && roll < SS.spDrop) { const u = newUid(), base = ITEMS.arSH, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0]) && o[0] !== 'psnHeal').slice(0, 2);
          S.gear[u] = { b: 'arSH', en: 0, q: rollQ(), op: [['psnHeal', 2]].concat(good.map(q => [q, OPTS[q].max]), rest) }; gid = regGear(u, S.gear[u]); nm = base.name; }
        else if (boss ? roll < SS.spDrop + SS.drop : roll < SS.genDrop) { gid = makeSetGear('dr'); nm = gid ? ITEMS[gid].name.replace(/^\+\d+ /, '') : ''; }
        if (!gid) return '';
        if (!addItem(gid, 1)) { S.store.push({ id: gid, n: 1 }); return nm + '을(를) 얻었다! (가방이 가득 차서 창고로)'; }
        return nm + '을(를) 얻었다!';
      }
      /* ═══════════════ v309 부산 「부산왜성 잠입」 1차 (12/11 선생님 컨셉 = 잠입) (구슬 7 · 관리자만) — 시안 gogo-work 부산던전_시안_v2.md ═══════════════
       *  S.bsg[4] = 이번 판에 이긴 층 장수 (아래층을 이겨야 위층 · 넷 다 → 천수각 · 히데요시를 이기면 다시 0) · S.bsAt = 처음 이긴 때 (일곱 번째 구슬)
       *  층 풀이: 1층 호랑이(재우기) · 2층 가마 불 3개 · 3층 깃발 4개 · 4층 날아다니는 명령서
       *  숨은 칸: G.bsDD = 다대포에서 물리친 왜군 (25 → G.bsDrum 공격 +10%) · G.bsLetGot = 주운 천자문 글자 (8 → G.bsBrush 이시다 −60% → −30%) */
      const BS = D.BS, bsStr = () => (S.bsg || []).filter(Boolean).length;
      const bsOpen = () => !!BS && ((Hub.user && BS.only.includes(Hub.user.nickname)) || Date.now() >= BS.openAt);
      const bsOrbs = () => { const A = S.orbAt || {}; return ORBS.filter(o => o.n <= 6 && (A[o.n] || o.has())).length; };
      const bsWpnEn = () => { const w = S.eq.weapon && ITEMS[S.eq.weapon]; return w ? +w.en || 0 : 0; };
      const bsCenter = () => ({ cx: (G.map.w >> 1) * TS, cy: (G.map.h >> 1) * TS });
      const bsAlive = k => G.mons.filter(q => q.bsObj === k && !q.dead).length;
      function bsBlock(to) {
        const T = MAPBY[to]; if (!T || !T.bs) return '';
        if (!bsOpen()) return '부산왜성 잠입 던전은 아직 준비 중이에요';
        if ((S.reb || 0) < 1) return `부산왜성 잠입 던전은 환생 1번부터 들어갈 수 있어요 (지금 환생 ${S.reb || 0}번)`;   // v358 단계(Lv1 환생 1) · 구슬 조건 없앰 (던전 순서 없음)
        if (G.bsPend && G.map && G.map.M.id === G.bsPend.id && (T.bs === 'floor' || T.bs === 'boss')) return `들켰기 때문에 이 층의 왜군 ${bsLeft()}명을 모두 물리쳐야 위층으로 올라갈 수 있어요`;
        if (T.bs === 'floor' && T.bi > 0 && !S.bsg[T.bi - 1]) return `${BS.GEN[T.bi - 1][8]}의 ${BS.gens[T.bi - 1].name}을(를) 이겨야 위층으로 올라갈 수 있어요`;
        if (T.bs === 'boss' && bsStr() < 4) return `네 층의 장수를 모두 이겨야 천수각이 열려요 (지금 ${bsStr()}/4)`;
        return '';
      }
      function spawnBs(M) {
        const k = M.bs, { cx, cy } = bsCenter();
        if (k === 'hub') { const n = bsStr(); G.title = { t: 0, text: M.name, sub: n >= 4 ? '네 층을 모두 이겼다! 탑 꼭대기 천수각으로 올라가요' : `이긴 층 ${n}/4 · 위 = 왜성 대문(탑) · 왼쪽 다대포 · 오른쪽 옛 뱃길` }; bsSoulSay(M.id); return; }
        if (k === 'floor') { const i = M.bi, g = BS.gens[i];
          if (S.bsg[i]) { say(`${g.name}은(는) 이미 이겼어요 · 위층으로 올라가요 (${bsStr()}/4)`, 3.5); return; }
          G.bsAlarm = null; G.bsPend = null; bsSneakSetup(i); bsGenSpawn(i);
          G.title = { t: 0, text: M.name, sub: `🥷 보초 눈(노란 부채꼴)을 피해 몰래 올라가요 · 보급 창고·명령 게시판을 불태우면 ${g.name} 체력 −15%씩 · 뒤에서 치면 ×4` }; return; }
        if (k === 'boss') {
          if (bsStr() < 4) { say(`네 층의 장수를 모두 이겨야 천수각에 올라갈 수 있어요 (지금 ${bsStr()}/4)`, 4); setTimeout(() => enter('bs_g3', { from: BS.bossMap }), 300); return; }
          const m = makeMon(Object.assign({}, BS.boss), BS.lv.boss, true); m.noRespawn = true; m.x = m.hx = cx; m.y = m.hy = cy; m.aggro = true; G.mons.push(m);
          const nq = (S.bsQuiet || []).filter(Boolean).length; if (nq) { m.max = Math.round(m.max * (1 - SN.quietCut * nq)); m.hp = m.max; }
          G.title = { t: 0, text: `${BS.boss.name} (Lv.${dgLv(BS.lv.boss)})`, sub: '받는 피해 늘 −30%' + (nq ? ` · 🥷 들키지 않은 층 ${nq}개 → 체력 −${nq * 10}%` : '') + ' · 정발의 넋: "여기서는 숨을 곳이 없소! 정면으로 맞서시오!"' }; if (bsWpnEn() < BS.minEn) setTimeout(() => say(`⚠ 히데요시는 무기가 +${BS.minEn}강 이상이어야 피해가 들어가요 (지금 무기 +${bsWpnEn()})`, 6), 2500); G.shake = 12; G.flash = 0.4; say(BS.boss.say, 5);
          G.bossT0 = Date.now();
          setTimeout(() => { if (!(G.map && G.map.M.bs === 'boss') || G.dead) return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;   // v314 히데요시 등장 영상(처음 한 번)
            playMovie('bs_intro', { first: true, once: true }).then(() => { G.paused = false; G.bossT0 = Date.now(); }); }, 1200);
        }
      }
      /* ── v309 잠입 (선생님 12/11 고름): 보초 시야 · 경보 · 기습 · 불태우기 ── */
      const SN = BS.SNEAK;
      function bsLos(x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 14); for (let k = 1; k < n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; if (solidAt(G.map, x, y)) return false; } return true; }
      function bsSneakSetup(i) {
        const { cx, cy } = bsCenter(), lv = SN.lv;
        SN.burn.forEach(([k, dx, dy]) => { const o = bsObj(k, cx + dx * TS, cy + dy * TS, { lvl: dgMobLv(lv), max: D.F.monHp(dgMobLv(lv)) * 40 }); o.bsBurnT = true; });
        SN.route.slice(0, SN.guards[i]).forEach((R, j) => { const Fm = MAPBY[j % 2 ? 'f36' : 'f81']; if (!Fm || !Fm.mon) return;
          const m = makeMon(Object.assign({}, Fm.mon, { name: '왜성 보초' }), lv); const pts = R.map(([x, y]) => [(x + 0.5) * TS, (y + 0.5) * TS]);
          m.x = m.hx = pts[0][0]; m.y = m.hy = pts[0][1]; m.noRespawn = true; m.bsGuard = { pts, i: 1, face: 0, sus: 0, wait: 0.5 + j * 0.3 }; G.mons.push(m); });
      }
      function bsAlarmOn(src) {
        if (G.bsAlarm && G.bsAlarm.t > 0) return; const M = G.map.M; G.bsAlarm = { t: SN.alarm }; (G.bsSpot = G.bsSpot || {})[M.id] = 1;
        G.mons.forEach(q => { if (q.bsGuard) { q.bsGuard.alert = true; q.aggro = true; } });
        if (src) float(src.x, src.y - src.spr.h - 30, '!! 침입자다 !!', '#FF4A3A', true);
        const Fm = MAPBY['f81']; if (Fm && Fm.mon) for (let k = 0; k < SN.reinf; k++) { const q = makeMon(Object.assign({}, Fm.mon, { name: '왜성 증원병' }), SN.lv); const a = k / SN.reinf * 6.28, x = G.px + Math.cos(a) * 300, y = G.py + Math.sin(a) * 200;
          q.x = q.hx = canStand(G.map, x, y) ? x : (G.map.w >> 1) * TS; q.y = q.hy = canStand(G.map, x, y) ? y : 4 * TS; q.noRespawn = true; q.aggro = true; q.bsMin = true; G.mons.push(q); Fx.nova(q.x, q.y - 20, 50, ['fire', 'dark']); }
        G.title = { t: 0, text: '🚨 경보! 들켰다!', sub: `보초가 북을 울린다! 증원 ${SN.reinf}명 · 장수가 깨어남 · 이 층은 기습을 못 해요` }; G.shake = 10; G.flash = 0.25;
        const g = G.mons.find(q => q.def.bsGen != null && !q.dead && q.bsWait); if (g) bsWake(g, false);
      }
      function bsGuardTick(m, dt) {
        const g = m.bsGuard; if (g.alert || (G.bsAlarm && G.bsAlarm.t > 0)) { g.alert = true; m.aggro = true; return false; }
        const P = g.pts, tg = P[g.i], dx = tg[0] - m.x, dy = tg[1] - m.y, l = Math.hypot(dx, dy);
        if (g.wait > 0) { g.wait -= dt; g.face += Math.sin(performance.now() / 500 + m.hx) * dt * 1.2; m.wx = 0; m.wy = 0; }   // 멈춰서 둘러봄
        else if (l < 6) { g.i = (g.i + 1) % P.length; g.wait = 1.4; }
        else { const sp = m.spd * 0.45 * dt; moveMon(m, dx / l * Math.min(sp, l), dy / l * Math.min(sp, l)); m.wx = dx / l; m.wy = dy / l; g.face = Math.atan2(dy, dx); if (Math.hypot(m.x - (g.lx || 0), m.y - (g.ly || 0)) < 0.2) g.i = (g.i + 1) % P.length; g.lx = m.x; g.ly = m.y; }
        const px = G.px - m.x, py = G.py - m.y, d = Math.hypot(px, py); let da = Math.atan2(py, px) - g.face; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        const see = !G.dead && d < SN.r && Math.abs(da) < SN.a && bsLos(m.x, m.y - 16, G.px, G.py - 16);
        g.see = see; if (see) g.sus = Math.min(1, g.sus + dt * (d < 130 ? 3 : 1.3)); else g.sus = Math.max(0, g.sus - dt * 0.45);
        if (g.sus >= 1) bsAlarmOn(m);
        m.aggro = false; return true;
      }
      function bsWake(m, surprise) {
        if (!m.bsWait) return; m.bsWait = false; m.aggro = true; const M = G.map.M, nb = (G.bsBurn || {})[M.id] || 0;
        if (nb) { const k = 1 - SN.burnCut * nb; m.max = Math.round(m.max * k); m.hp = Math.min(m.hp, m.max); }
        if (surprise) { m.bsDaze = 3; m.cast = null; G.shake = 8; float(m.x, m.y - m.spr.h - 40, '기습! 3초 어지러움 · 피해 ×2', '#FFE45C', true); Fx.nova(m.x, m.y - 40, 120, ['light', 'light']); }
        bsGenStart(m);
        G.title = { t: 0, text: `${m.def.name} (Lv.${m.lvl})`, sub: (surprise ? '🥷 기습 성공! ' : '') + (nb ? `불태운 것 ${nb}개 → 체력 −${Math.round(SN.burnCut * nb * 100)}% · ` : '') + m.def.bsRule.txt };
      }
      function bsGenSpawn(i) {
        const g = BS.gens[i], M = G.map.M, { cx } = bsCenter(), m = makeMon(Object.assign({}, g), M.rec, true);
        m.noRespawn = true; m.x = m.hx = cx; m.y = m.hy = 10 * TS; m.aggro = false; m.bsWait = true; G.mons.push(m);   // 잠입: 위쪽 본진에서 기다림 (v309 점검: 6칸 = 머리가 위 글자에 가림 · 13칸 = 잠입 길이 너무 짧음 → 10칸) (가까이 가거나 경보 → 깸)
      }
      function bsGenStart(m) {   // 장수가 깨면 그 층 풀이 물건이 나옴
        const g = m.def, i = g.bsGen, M = G.map.M, { cx, cy } = bsCenter();
        const R = g.bsRule.pos;
        if (R === 'tiger') { const t = makeMon(Object.assign({}, BS.tiger), M.rec - 10, true); t.noRespawn = true; t.max = t.hp = Math.round(m.max * 0.3); t.x = t.hx = cx + 6 * TS; t.y = t.hy = cy - 1 * TS; t.aggro = true; t.bsMin = true; G.mons.push(t); Fx.nova(t.x, t.y - 30, 110, ['earth', 'fire']); }
        if (R === 'kiln') [[-9, -4], [9, -4], [0, 6]].forEach(([dx, dy]) => bsObj('kiln', cx + dx * TS, cy + dy * TS, m));
        if (R === 'flag') [[-13, -7], [13, -7], [-13, 7], [13, 7]].forEach(([dx, dy]) => bsObj('flag', cx + dx * TS, cy + dy * TS, m));
        G.shake = 10; G.flash = 0.3; say(g.say, 5);
      }
      // 방 안 물건 (움직이지 않음 · 명령서만 날아다님) — 그림 = sx_brazier 가마 · dr_flag 깃발 · bs_order 명령서
      const BS_OBJ = { kiln: { name: '나베시마의 가마 불', img79: 'sx_brazier', h: 88, hp: 0.04, el: 'fire' }, flag: { name: '모리 군 깃발', img79: 'dr_flag', h: 100, hp: 0.035, el: 'wind' }, order: { name: '날아다니는 명령서', img79: 'bs_order1', h: 64, hp: 0.012, el: 'dark' },
        supply: { name: '왜군 보급 창고', img79: 'dr_cart', h: 90, hp: 0.025, el: 'fire' }, board: { name: '왜군 명령 게시판', img79: 'dr_sign', h: 84, hp: 0.025, el: 'fire' } };
      function bsObj(k, x, y, gm) {
        const o = BS_OBJ[k], q = makeMon({ name: o.name, img79: o.img79, h: o.h, kind: 'aggro', shape: 'golem', colors: { a: '#C8922E', b: '#6B4A12', c: '#FFF4D0', d: '#FFD23F' } }, gm.lvl);
        q.x = q.hx = x; q.y = q.hy = y; q.max = q.hp = Math.max(50, Math.round(gm.max * o.hp)); q.spd = 0; q.noRespawn = true; q.bsObj = k; q.exp = 0; q.gold = 0; q.bsT = 0; q.bsP = Math.random() * 6.28;
        G.mons.push(q); Fx.nova(x, y - 20, 70, [o.el, 'light']); return q;
      }
      function bsObjTick(q, dt) {
        q.flash -= dt; q.stun = 0; q.slow = 0;
        if (q.bsObj === 'flag' && (q.bsT -= dt) <= 0) { q.bsT = 7;
          const gm = G.mons.find(m => m.def.bsGen === 2 && !m.dead);
          if (gm && G.mons.filter(x => x.bsMin && !x.dead).length < 8) { const F = MAPBY[Math.random() < 0.5 ? 'f81' : 'f36']; if (F && F.mon) { const s = makeMon(Object.assign({}, F.mon, { name: '모리 군 졸개' }), Math.max(700, gm.lvl - 20));
            s.x = s.hx = q.x + rand(-40, 40); s.y = s.hy = q.y + 34; s.noRespawn = true; s.aggro = true; s.bsMin = true; s.exp = Math.round(s.exp * 0.3); s.gold = Math.round(s.gold * 0.3); G.mons.push(s); Fx.nova(s.x, s.y - 20, 50, ['wind', 'wind']); } } }
        if (q.bsObj === 'order') {   // 방을 8자로 날아다님 · 12초 뒤 사라짐
          q.bsT += dt; const { cx, cy } = bsCenter(); q.x = q.hx = cx + Math.cos(q.bsT * 0.8 + q.bsP) * 13 * TS; q.y = q.hy = cy + 1 * TS + Math.sin(q.bsT * 1.6 + q.bsP) * 6 * TS;
          if (q.bsT > 12 && !q.dead) { q.dead = true; Fx.nova(q.x, q.y - 20, 50, ['dark', 'dark']); }
        }
        return true;
      }
      // 받는 피해 (풀이형)
      function bsDmg(m, dmg, els) {
        if (m.bsGuard) { const g = m.bsGuard; if (!g.alert && !(G.bsAlarm && G.bsAlarm.t > 0) && !g.see) { immTxt(m, '기습! ×4', '#FFE45C'); dmg *= 4; if (m.hp - dmg > 0) { g.alert = true; bsAlarmOn(m); } } return dmg; }
        if (m.def.bsGen != null && m.bsWait) bsWake(m, !(G.bsAlarm && G.bsAlarm.t > 0) && !(G.bsSpot || {})[G.map.M.id]);
        if (m.bsDaze > 0 && m.def.bsGen != null) dmg *= 2;
        if (m.bsObj === 'kiln' && (els || []).includes('water')) { immTxt(m, '물로 가마 불을 끈다! ×3', '#5AB8F5'); return dmg * 3; }
        if (m.bsObj) return dmg;
        const d = m.def; if (!d.bsK) return dmg;
        const k = G.bsDrum ? 1 + BS.DD.atk : 1;   // 다대포의 북소리
        if (d.bsTiger) {
          if (m.bsSleep > 0) { immTxt(m, '쿨쿨… 호랑이가 잠들었어요 · 지금 가토를!', '#9AE6FF'); return 0; }
          if (m.hp - dmg * k <= m.max * 0.03) { m.bsSleep = 12; m.cast = null; m.slam = null; G.shake = 6; float(m.x, m.y - m.spr.h - 30, '호랑이가 잠들었다! 12초 · 지금 가토를!', '#FFE45C', true); Fx.nova(m.x, m.y - 30, 90, ['light', 'water']); return Math.max(0, m.hp - m.max * 0.03); }
          return dmg * k;
        }
        const r = d.bsRule; if (!r) return dmg * k; const p = r.pos;
        if (p === 'all') return dmg * k * (1 - r.cut);
        if (p === 'tiger') { const t = G.mons.find(q => q.def.bsTiger && !q.dead); if (t && !(t.bsSleep > 0)) { immTxt(m, '호랑이가 지켜요! −70% (호랑이를 먼저 재워요)', '#FF9A3D'); return dmg * k * (1 - r.cut); } return dmg * k * 1.2; }
        if (p === 'kiln') { const n = bsAlive('kiln'); if (n) { immTxt(m, `가마 불 ${n}개! −${n * 30}% (가마를 먼저 부숴요)`, '#FF6A3D'); return dmg * k * (1 - r.cut * n); } return dmg * k; }
        if (p === 'flag') { const n = bsAlive('flag'); if (n) { immTxt(m, `깃발 ${n}개가 서 있어요! −85% (깃발을 모두 꺾어요)`, '#5AD88A'); return dmg * k * (1 - r.cut); } return dmg * k; }
        if (p === 'order') { if (m.bsStun > 0) { immTxt(m, '명령이 끊겼다! 피해 ×1.5', '#FFE45C'); return dmg * k * 1.5; } const c = G.bsBrush ? 0.3 : r.cut; immTxt(m, `명령서가 지켜요! −${Math.round(c * 100)}% (날아다니는 명령서를 찢어요)`, '#B36BFF'); return dmg * k * (1 - c); }
        return dmg * k;
      }
      // 장수·호랑이 매 장면 (true = 이번 장면은 다른 움직임 안 함)
      function bsGenTick(m, dt) {
        const d = m.def, now = performance.now();
        if (d.bsTiger) {
          if (m.bsSleep > 0) { m.bsSleep -= dt; m.cast = null; m.slam = null; m.burn = null; m.psn = null; m.hp = Math.max(m.hp, m.max * 0.03); m._hold = { k: 'sleep', until: now + 200 };
            if (m.bsSleep <= 0) { m.bsSleep = 0; m.hp = Math.round(m.max * 0.6); m._hold = { k: 'roar', until: now + 600 }; float(m.x, m.y - m.spr.h - 30, '호랑이가 깨어났다! 어흥!', '#FF9A3D', true); G.shake = 6; }
            return true; }
          return false;
        }
        if (d.bsGen != null && m.bsWait) { m.aggro = false; m.cast = null; m.slam = null; m.skCd = 2;
          if (Math.hypot(G.px - m.x, G.py - m.y) < SN.wake * TS) bsWake(m, !(G.bsSpot || {})[G.map.M.id]); return true; }
        if (m.bsDaze > 0) { m.bsDaze -= dt; m.cast = null; m.slam = null; m._hold = { k: 'hit', until: now + 150 }; return true; }
        if (d.bsRule && d.bsRule.pos === 'order') {
          if (m.bsStun > 0) { m.bsStun -= dt; m.cast = null; m.slam = null; m._hold = { k: 'hit', until: now + 150 }; return true; }
          if ((m.bsOT = (m.bsOT == null ? 3 : m.bsOT) - dt) <= 0) { m.bsOT = G.bsBrush ? 5 : 7;
            if (bsAlive('order') < 2) { const { cx, cy } = bsCenter(); bsObj('order', cx, cy, m); float(m.x, m.y - m.spr.h - 30, '명령서를 날린다!', '#B36BFF', true); m._hold = { k: 'scroll', until: now + 520 }; } }
        }
        return false;
      }
      // 히데요시 3단계 (1 악귀 갑옷 → 2 원혼 60% → 3 끝나지 않는 전쟁 30% · 10% 최후의 발악)
      function bsBossTick(m, dt) {
        const k = m.hp / m.max, now = performance.now();
        if (!m.bsPh) { m.bsPh = 1; m.skl = BS.PH[0].slice(); }
        if (m.bsPh === 1 && k <= 0.6) { m.bsPh = 2; m.skl = BS.PH[1].slice(); m.cast = null; G.shake = 10; G.flash = 0.3; m._hold = { k: 'phase', until: now + 900 };
          G.title = { t: 0, text: '2단계 · 원혼', sub: '검붉은 갑옷 틈으로 원혼의 연기가 피어오른다! 시간 멈춤 · 원혼 손 · 왜선 포격' }; say('히데요시의 원혼: "쓰러진 장수들아, 다시 일어나라!"', 4); }
        if (m.bsPh === 2 && k <= 0.3) { m.bsPh = 3; m.skl = BS.PH[2].slice(); m.cast = null; G.shake = 12; G.flash = 0.35; m._hold = { k: 'phase', until: now + 900 };
          G.title = { t: 0, text: '3단계 · 끝나지 않는 전쟁', sub: '보라 구슬이 원혼의 가슴에 박혔다! 검붉은 분신 · 원혼 폭주' }; say('정발의 넋: "끝까지 버티시오! 반격의 때가 왔소!"', 4); }
        if (!m.bsLast && k <= 0.1) { m.bsLast = true; m.spd *= 1.4; m.skl = ['charge3', 'donut', 'laser', 'charge3']; float(m.x, m.y - m.spr.h - 40, '최후의 발악!', '#FF4A3A', true); G.shake = 10; }
        return false;
      }
      function bsKill(m) {
        const d = m.def, M = G.map.M;
        if (G.bsPend && G.bsPend.id === M.id && !m.bsObj && !d.bsK) { const left = bsLeft(m); if (!left) { const p = G.bsPend; G.bsPend = null; G.bsAlarm = null; bsFloorWin(p.i, p.name, false); return; } if (left <= 5 || left % 5 === 0) float(G.px, G.py - 90, `남은 왜군 ${left}명`, '#FF9A3D', true); }
        if (M.id === 'bs_dd' && !G.bsDrum && !m.bsObj && !d.bsK) { G.bsDD = (G.bsDD || 0) + 1;
          if (G.bsDD >= BS.DD.need) { G.bsDrum = true; G.title = { t: 0, text: '다대포의 북소리!', sub: '윤흥신의 넋이 기세를 나눠 주었다 · 이 던전에서 공격 +10%' }; G.flash = 0.4; Fx.levelUp(G.px, G.py); }
          else if (G.bsDD % 5 === 0) float(G.px, G.py - 90, `다대포 왜군 ${G.bsDD}/${BS.DD.need}`, '#5AB8F5', true); }
        if (m.bsObj === 'supply' || m.bsObj === 'board') { const B = G.bsBurn || (G.bsBurn = {}); B[M.id] = (B[M.id] || 0) + 1; Fx.nova(m.x, m.y - 30, 130, ['fire', 'fire']); G.shake = 5;
          float(m.x, m.y - 110, `${m.bsObj === 'supply' ? '보급 창고' : '명령 게시판'}를 불태웠다! 장수 체력 −${Math.round(SN.burnCut * 100)}% (${B[M.id]}/2)`, '#FF9A3D', true); return; }
        if (m.bsGuard) return;
        if (m.bsObj === 'kiln') { const n = bsAlive('kiln'); float(m.x, m.y - 110, n ? `가마 불이 꺼졌다! (남은 가마 ${n})` : '가마 불이 모두 꺼졌다! 이제 나베시마에게 피해가 그대로!', '#5AB8F5', true); Fx.nova(m.x, m.y - 30, 90, ['water', 'water']); return; }
        if (m.bsObj === 'flag') { const n = bsAlive('flag'); float(m.x, m.y - 120, n ? `깃발을 꺾었다! (남은 깃발 ${n})` : '깃발을 모두 꺾었다! 졸개가 더 나오지 않아요', '#5AD88A', true); return; }
        if (m.bsObj === 'order') { const g = G.mons.find(q => q.def.bsGen === 3 && !q.dead); if (g) { g.bsStun = 2; g.cast = null; g.slam = null; float(g.x, g.y - g.spr.h - 30, '명령서가 찢어졌다! 2초 기절 · 피해 ×1.5', '#FFE45C', true); G.shake = 6; } return; }
        if (d.bsBoss) { if (m.isClone) return; return bsWin(m); }
        if (d.bsGen == null) return; const i = d.bsGen, quiet = !(G.bsSpot || {})[M.id]; G.bsAlarm = null;
        // v309 선생님 12/11: 들켰으면 장수를 이겨도 그 층 왜군(보초·증원·졸개)을 모두 물리쳐야 층을 이김 → 그 전엔 위층 문이 안 열림
        G.mons.forEach(q => { if (q !== m && !q.dead && (quiet || q.bsObj || q.def.bsK)) { q.dead = true; Fx.death(q.x, q.y - 30, q.def.colors, false); } });   // 물건·호랑이는 사라짐 (안 들켰으면 졸개도 모두)
        const left = quiet ? 0 : bsLeft(m);
        if (left) { G.bsPend = { id: M.id, i, name: d.name }; G.mons.forEach(q => { if (!q.dead && !q.bsObj) q.aggro = true; });
          G.title = { t: 0, text: `${d.name}을(를) 물리쳤다!`, sub: `🚨 하지만 들켰다! 남은 왜군 ${left}명을 모두 물리쳐야 이 층을 이겨요` }; G.flash = 0.35; return; }
        bsFloorWin(i, d.name, quiet);
      }
      const bsLeft = ex => G.mons.filter(q => q !== ex && !q.dead && !q.bsObj && !q.def.bsK).length;   // 들킨 층에 남은 왜군
      function bsFloorWin(i, name, quiet) {
        S.bsg[i] = 1; if (quiet) S.bsQuiet[i] = 1; const n = bsStr(), d = { name }, got = bsDrop(false);
        G.title = { t: 0, text: `${d.name}을(를) 물리쳤다!`, sub: `${BS.GEN[i][8].split(' · ')[0]}을(를) 이겼다 (${n}/4)` + (n >= 4 ? ' · 천수각이 열렸어요!' : ' · 위층으로 올라가요') + (quiet ? ' · 🥷 들키지 않았다! (히데요시 체력 −10%)' : '') + (got ? ' · 🎁 ' + got : '') }; G.flash = 0.45; save(true);
      }
      function bsWin(m) {
        S.bsg = [0, 0, 0, 0]; S.bsQuiet = [0, 0, 0, 0]; S.bsWin = (S.bsWin || 0) + 1; const first = !S.bsAt; if (first) S.bsAt = Date.now();
        G.mons.forEach(q => { if (q !== m && !q.dead) q.dead = true; });
        const t = bossTimeRec('bs'); orbSync(true); const got = bsDrop(true);
        G.title = { t: 0, text: '도요토미 히데요시의 원혼을 물리쳤다!', sub: (first ? '🔮 일곱 번째 구슬(은빛)을 얻었다! · 칭호 「일곱 구슬의 주인」 ' : '') + '"꿈 속의 꿈이로다…" ' + t + (got ? ' · 🎁 ' + got : '') };
        G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py); save(true);
        const bsOut = () => { if (G.map && G.map.M.bs === 'boss') { enter(BS.entry, { from: BS.home }); say('끝나지 않던 그날이 잠시 멈췄어요. 네 층을 다시 오르면 또 도전할 수 있어요', 5); } };
        setTimeout(() => { if (!(G.map && G.map.M.bs === 'boss')) return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;   // v314 승리 영상(처음 한 번) → 바닷가로
          playMovie('bs_win', { first: true, once: true }).then(() => { G.paused = false; setTimeout(bsOut, 1500); }); }, 6000);
      }
      let bsSoulT = {};
      const bsSoulLine = (id, s) => id === 'bs_dd' && G.bsDrum ? '다대포의 북소리가 그대와 함께하리다!' : id === 'bs_wi' && G.bsBrush ? '그 붓이면 이시다의 명령서도 글로 덮을 수 있을 걸세.' : id === BS.hub && bsStr() >= 4 ? '네 장수를 모두 꺾었구려! 천수각의 원혼을 물리쳐 주시오!' : s.say;
      function bsSoulSay(id) { const s = BS.SOULS[id]; if (!s || (bsSoulT[id] || 0) > Date.now()) return; bsSoulT[id] = Date.now() + 60000; setTimeout(() => { if (G.map && G.map.M.id === id) say(`${s.name}: "${bsSoulLine(id, s)}"`, 6); }, 900); }
      function bsTick(dt) {
        const M = G.map && G.map.M; if (!M || !M.bs) return;
        if (G.bsAlarm && G.bsAlarm.t > 0 && (G.bsAlarm.t -= dt) <= 0) say('경보가 그쳤다… 하지만 보초들은 이제 그대를 알아요', 3);
        if (M.id === 'bs_wi' && !G.bsBrush) { const got = G.bsLetGot || (G.bsLetGot = {});
          BS.LETTERS.forEach(([ch, x, y], k) => { if (got[k]) return; if (Math.hypot(G.px - (x + 0.5) * TS, G.py - (y + 0.5) * TS) < 60) { got[k] = 1; const n = Object.keys(got).length; float(G.px, G.py - 90, `${ch} (${n}/8)`, '#FFE45C', true); Fx.nova((x + 0.5) * TS, (y + 0.5) * TS - 30, 60, ['light', 'light']);
            if (n >= 8) { G.bsBrush = true; G.title = { t: 0, text: '천자문 붓을 얻었다!', sub: '왕인 박사의 넋: "글은 칼보다 오래 남는다네." · 4층 이시다가 받는 피해 −60% → −30%' }; G.flash = 0.4; Fx.levelUp(G.px, G.py); } } }); }
      }
      // 바닥 쪽 그림: 소품 · 천자문 글자 · 넋 (y 로 줄 세움)
      function bsProps(list, now) {
        const M = G.map.M, mw = G.map.w, mh = G.map.h, cx = (mw >> 1) * TS, cy = (mh >> 1) * TS, P = (n, x, y, w, a) => { list.push({ y, drp: c => { const im = img79(n); if (!im) return; const h = w * im.naturalHeight / im.naturalWidth; c.save(); if (a != null) c.globalAlpha = a; c.drawImage(im, x - w / 2, y - h, w, h); c.restore(); } }); };
        const topWall = (y) => { for (let x = 3; x < mw - 3; x += 4) { const X = (x + 2) * TS; if (Math.abs(X - cx) < 4 * TS) continue; P('dr_wall', X, y, 4 * TS + 6); } };
        if (M.id === 'bs_in') { P('dr_camp', 8 * TS, 9 * TS, 6 * TS); P('dr_cannon', 31 * TS, 20 * TS, 4 * TS); P('dr_flag', 14 * TS, 7 * TS, 60); P('dr_flag', 26 * TS, 7 * TS, 60); }
        if (M.id === BS.hub) { P('dr_ruin', cx - 9 * TS, cy - 3 * TS, 6 * TS); P('vh_ruin', cx + 9 * TS, cy - 3 * TS, 6 * TS); }
        if (M.id === 'bs_wall') { topWall(5 * TS); P('dr_tower', cx - 6 * TS, 5 * TS, 4 * TS); P('dr_tower', cx + 6 * TS, 5 * TS, 4 * TS); }
        if (M.bs === 'floor' || M.bs === 'boss') { topWall(3 * TS + 8);
          const i = M.bi; if (i === 0) { P('prop_fence', cx + 9 * TS, cy - 2 * TS, 5 * TS); P('dc_bamboo', cx - 12 * TS, cy + 5 * TS, 3 * TS); } if (i === 1) { P('dc_jars', cx - 13 * TS, cy + 7 * TS, 3 * TS); P('hl_cauldron', cx + 13 * TS, cy + 7 * TS, 3 * TS); }
          if (i === 2) { P('prop_tent', cx - 14 * TS, cy, 5 * TS); P('prop_flags', cx + 14 * TS, cy, 3 * TS); } if (i === 3) { P('dc_lantern', cx - 7 * TS, cy - 5 * TS, 2 * TS); P('dc_lantern', cx + 7 * TS, cy - 5 * TS, 2 * TS); P('store_chest', cx + 13 * TS, cy + 6 * TS, 3 * TS); }
          if (M.bs === 'boss') { P('dc_lantern', cx - 9 * TS, cy - 5 * TS, 2 * TS); P('dc_lantern', cx + 9 * TS, cy - 5 * TS, 2 * TS); P('prop_flags', cx - 14 * TS, cy + 4 * TS, 3 * TS); P('prop_flags', cx + 14 * TS, cy + 4 * TS, 3 * TS); } }
        if (M.id === 'bs_wi' && !G.bsBrush) BS.LETTERS.forEach(([ch, x, y], k) => { if ((G.bsLetGot || {})[k]) return; const X = (x + 0.5) * TS, Y = (y + 0.5) * TS; list.push({ y: Y, drp: c => { const b = Math.sin(now / 400 + k) * 5;
          c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, X, Y - 30 + b, 50, '#FFE45C', 0.45); c.restore();
          c.save(); c.font = 'bold 34px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.strokeText(ch, X, Y - 30 + b); c.fillStyle = '#FFE45C'; c.fillText(ch, X, Y - 30 + b); c.restore(); } }); });
        const s = BS.SOULS[M.id];
        if (s) { const sx = cx + (M.id === BS.hub ? 0 : 5 * TS), sy = cy + (M.id === BS.hub ? 1.5 * TS : -1 * TS); list.push({ y: sy, drp: c => {
          const n = s.anim[Math.floor(now / 380) % s.anim.length], im = img79(n); const bob = Math.sin(now / 600) * 5;
          c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, sx, sy - 70 + bob, 90, s.col, 0.25 + 0.08 * Math.sin(now / 400)); c.restore();
          if (im) { const h = 150, w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha = 0.92; c.drawImage(im, sx - w / 2, sy - h + bob, w, h); c.restore(); }
          c.save(); c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(s.name, sx, sy - 160 + bob); c.fillStyle = s.col; c.fillText(s.name, sx, sy - 160 + bob); c.restore();
          if (Math.hypot(G.px - sx, G.py - sy) < 110) bsSoulSay(M.id);
        } }); }
      }
      // 사람 위쪽: 잠든 호랑이 Zzz · 기절한 이시다
      function bsTop(c, now) {
        G.mons.forEach(m => { if (m.dead || !m.bsGuard || m.bsGuard.alert) return; const g = m.bsGuard, s = g.sus;   // 보초 시야 부채꼴 (노랑 → 빨강)
          c.save(); c.globalAlpha = 0.16 + 0.22 * s; c.fillStyle = s > 0.5 ? '#FF5A5F' : '#FFE45C'; c.beginPath(); c.moveTo(m.x, m.y - 10); c.arc(m.x, m.y - 10, SN.r, g.face - SN.a, g.face + SN.a); c.closePath(); c.fill();
          if (s > 0.02) { c.globalAlpha = 1; c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; const t = s > 0.6 ? '!' : '?'; c.strokeText(t, m.x, m.y - m.spr.h - 14); c.fillStyle = s > 0.6 ? '#FF5A5F' : '#FFE45C'; c.fillText(t, m.x, m.y - m.spr.h - 14); }
          c.restore(); });
        G.mons.forEach(m => { if (m.dead) return;
          if (m.bsSleep > 0) { c.save(); c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; const t = `Zzz ${Math.ceil(m.bsSleep)}`, y = m.y - m.spr.h - 20 + Math.sin(now / 300) * 4; c.strokeText(t, m.x, y); c.fillStyle = '#9AE6FF'; c.fillText(t, m.x, y); c.restore(); }
          if (m.bsStun > 0) { c.save(); c.strokeStyle = '#FFE45C'; c.lineWidth = 3; c.globalAlpha = 0.8; for (let k = 0; k < 3; k++) { const a = now / 200 + k * 2.1; c.beginPath(); c.arc(m.x + Math.cos(a) * 34, m.y - m.spr.h - 10 + Math.sin(a) * 10, 6, 0, Math.PI * 2); c.stroke(); } c.restore(); }
        });
      }
      // 화면 위 알림 줄: 층 풀이 · 숨은 칸 부탁
      function drawBsHud(c, now) {
        const M = G.map.M; let t = '', col = '#FFD23F';
        if (M.id === 'bs_dd' && !G.bsDrum) { t = `🥁 다대포 왜군 ${G.bsDD || 0} / ${BS.DD.need}명 물리치기 → 공격 +10%`; col = '#5AB8F5'; }
        else if (M.id === 'bs_wi' && !G.bsBrush) { t = `🖌 천자문 글자 ${Object.keys(G.bsLetGot || {}).length} / 8 줍기 → 천자문 붓`; col = '#FFE45C'; }
        else if (M.bs === 'floor' && G.bsPend && G.bsPend.id === M.id) { t = `🚨 들켰다! 남은 왜군 ${bsLeft()}명 · 모두 물리쳐야 이 층을 이겨요`; col = '#FF5A5F'; }
        else if (M.bs === 'floor' && G.bsAlarm && G.bsAlarm.t > 0) { t = `🚨 경보! ${Math.ceil(G.bsAlarm.t)}초 · 증원이 몰려와요`; col = '#FF5A5F'; }
        else if (M.bs === 'floor' && G.mons.some(q => q.def.bsGen != null && !q.dead && q.bsWait)) { const nb = (G.bsBurn || {})[M.id] || 0; t = `🥷 몰래 올라가요 · 불태운 것 ${nb}/2 · 노란 부채꼴을 피해요 · 뒤에서 치면 ×4` + ((G.bsSpot || {})[M.id] ? ' · (들킴: 기습 없음)' : ''); col = '#9AE6FF'; }
        else if (M.bs === 'floor') { const g = G.mons.find(q => q.def.bsGen != null && !q.dead); if (g) { const p = g.def.bsRule.pos;
          if (p === 'tiger') { const tg = G.mons.find(q => q.def.bsTiger && !q.dead); t = tg && tg.bsSleep > 0 ? `🐯 호랑이 잠 ${Math.ceil(tg.bsSleep)}초 · 지금 가토를! (피해 ×1.2)` : '🐯 호랑이가 깨어 있어요 · 가토 받는 피해 −70%'; col = '#FF9A3D'; }
          if (p === 'kiln') { const n = bsAlive('kiln'); t = n ? `🔥 가마 불 ${n} / 3 · 나베시마 받는 피해 −${n * 30}%` : '🔥 가마 불이 모두 꺼졌다! 나베시마를 공격!'; col = '#FF6A3D'; }
          if (p === 'flag') { const n = bsAlive('flag'); t = n ? `🚩 깃발 ${n} / 4 · 모리 받는 피해 −85%` : '🚩 깃발을 모두 꺾었다! 모리를 공격!'; col = '#5AD88A'; }
          if (p === 'order') { t = g.bsStun > 0 ? `📜 명령이 끊겼다! ${g.bsStun.toFixed(1)}초 · 피해 ×1.5` : `📜 날아다니는 명령서를 찢어요 · 이시다 받는 피해 −${G.bsBrush ? 30 : 60}%`; col = '#B36BFF'; } } }
        if (!t) return;
        const bf = (G.bsDrum ? ' · 🥁+10%' : '') + (G.bsBrush && M.bs === 'floor' && M.bi === 3 ? ' · 🖌붓' : ''); t += M.bs === 'floor' ? bf : '';
        // v309 확인: 가운데 위에 두면 장수 머리를 가려서 → 왼쪽 위(내 정보 칸 아래)에 여러 줄로
        c.save(); c.font = '14px "Jua", "Malgun Gothic", sans-serif'; const mw = 300, ln = []; let cur = '';
        t.split(' · ').forEach((seg, k) => { const nx = cur ? cur + ' · ' + seg : seg; if (cur && c.measureText(nx).width > mw) { ln.push(cur); cur = seg; } else cur = nx; }); if (cur) ln.push(cur);
        const w = Math.min(mw, Math.max(...ln.map(q => c.measureText(q).width))) + 24, h = ln.length * 20 + 12, x = 10, y = 92;
        c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, x, y, w, h, 10); c.fill(); c.strokeStyle = col; c.lineWidth = 2; rr(c, x, y, w, h, 10); c.stroke();
        c.fillStyle = '#FFF4D0'; c.textAlign = 'left'; c.textBaseline = 'middle'; ln.forEach((q, k) => c.fillText(q, x + 12, y + 16 + k * 20)); c.restore();
      }
      function bsCastleHtml() {
        const why = bsBlock(BS.entry);
        return `<div style="text-align:center;margin-top:10px;border:2px solid #FFD23F;border-radius:12px;padding:12px;background:rgba(10,14,36,.6)">
          <b style="font-size:18px;color:#FFD23F">🥷 부산왜성 잠입</b>
          <p style="color:#FFF4D0;margin:6px 0">"그대라면 해낼 수 있소. 왜군이 쌓은 부산왜성에 몰래 숨어들어, 보급과 명령을 불태우고 천수각의 원혼을 물리치시오."</p>
          <p style="color:#9AE6FF;margin:4px 0">들어가는 조건: 환생 1번 (Lv2 = 환생 10번 · Lv3 = 환생 20번) · 지금 환생 ${S.reb || 0}번 · 이긴 층 ${bsStr()}/4</p>
          <p style="color:#FFE45C;margin:4px 0">⚠ 마지막 보스 히데요시는 <b>무기 +${BS.minEn}강 이상</b>이어야 피해가 들어가요 (지금 무기 +${bsWpnEn()})</p>
          ${why ? `<p style="color:#FF8A8E;margin:6px 0">${why}</p>` : '<button type="button" class="btn btn-primary" data-bsgo="1">🥷 부산왜성으로 숨어들기</button>'}
          ${Date.now() < BS.openAt ? '<p style="color:#FFE45C;margin:8px 0 0;font-size:13px">🔒 시험 중 (관리자만)</p>' : ''}</div>`;
      }
      /* 구슬 창 (7칸) — 이미 깬 던전은 열자마자 구슬을 받음 (S.orbAt[n] = 받은 때) */
      const ORBS = [
        { n: 1, name: '보라 구슬', where: '저승 10-5 Lv3', who: '오도전륜대왕을 이김', col: '#B36BFF', has: () => !!(S.dg3 || {}).hell },
        { n: 2, name: '황금 구슬', where: '광개토대왕 던전', who: '광개토대왕', col: '#FFD23F', has: () => !!(S.dg3 || {}).sx },
        { n: 3, name: '바다 구슬', where: '이순신 장군님 던전', who: '이순신', col: '#5AB8F5', has: () => !!(S.dg3 || {}).ys },
        { n: 4, name: '불꽃 구슬', where: '진주성 던전', who: '김시민', col: '#FF5A2A', has: () => !!(S.dg3 || {}).jj },
        { n: 5, name: '청록 구슬', where: '탄금대 용소', who: '우륵', col: '#3DDCC0', has: () => !!(S.dg3 || {}).cj },
        { n: 6, name: '주홍 구슬', where: '동래성', who: '송상현', col: '#FF6A3D', has: () => !!(S.dg3 || {}).dr },
        { n: 7, name: '은빛 구슬', where: '부산 · 부산왜성 잠입', who: '정발', col: '#DDE6F5', has: () => !!(S.dg3 || {}).bs }]   // v358 선생님 12/15: 구슬 = 각 던전 Lv3 (저승은 10-5 Lv3) 을 깨야 받음;
      /* v311 선생님 12/11: 역참(마을 이동) 창에서 마을 이름 아래에 그 마을의 던전 표시 (아이콘 + 이름) · 부산왜성 잠입은 열린 사람(지금은 관리자)만 */
      const DGMAP = [
        { v: 2, ic: '👑', name: '광개토대왕 던전', col: '#FFD23F' },
        { v: 4, ic: '🐉', name: '탄금대 용소 (이무기)', col: '#3DDCC0' },
        { v: 6, ic: '🔥', name: '진주성 던전', col: '#FF8A5A' },
        { v: 7, ic: '⚓', name: '이순신 장군님 던전', col: '#5AB8F5' },
        { v: 8, ic: '🛡', name: '동래성 던전', col: '#FF8A6A' },
        { v: 9, ic: '👹', name: '저승문 (저승차사)', col: '#C89BFF' },
        { v: 9, ic: '🌙', name: '부산왜성 잠입', col: '#DDE6F5', ok: () => bsOpen(), adm: () => Date.now() < BS.openAt }];
      const dgOf = vi => DGMAP.filter(d => d.v === vi && (!d.ok || d.ok()));
      const dgTags = vi => { const L = dgOf(vi); return L.length ? `<span class="rg-dgtags">${L.map(d => `<span class="rg-dgtag" style="--c:${d.col}"><i>${d.ic}</i>${d.name}${d.adm && d.adm() ? ' <small>관리자만</small>' : ''}</span>`).join('')}</span>` : ''; };
      /* v321 선생님 12/12: 최종 던전 「시간의 틈」 1차 (관리자만) — 구슬 7개로 10-5 오도전륜대왕을 이기면 맵 가운데 화이트홀 · tg0 장영실 이야기 · 쓰러지면 tg0
       *  S.tgHole = 화이트홀을 처음 연 때 (그 뒤로는 10-5 에 들어가자마자 화이트홀) · S.tgStory = 장영실 이야기를 본 때 */
      const TG = D.TG;
      const tgOpen = () => !!TG && ((Hub.user && TG.only.includes(Hub.user.nickname)) || Date.now() >= TG.openAt);
      const tgOrbs = () => { const A = S.orbAt || {}; return ORBS.filter(o => A[o.n] || o.has()).length; };
      const tgReady = () => tgOpen() && tgOrbs() >= TG.needOrbs && !!MAPBY[TG.entry];
      const tgStart = () => { const m = getMap(TG.entry); return { x: (m.w >> 1) * TS, y: ((m.h >> 1) + 3) * TS }; };
      const tgNpcPos = () => ({ x: ((G.map.w >> 1) + 3) * TS, y: ((G.map.h >> 1) - 1) * TS });
      let tgSayT = 0;
      const tgNpcSprite = () => avatarSprite(AV.normalize(TG.NPC.av), {}, true, 0);   // 마을 사람처럼 아바타로 (그림은 avatarSprite 가 저장해 둠)
      function tgOnEnter(M) {
        G.tgHole = null; if (TG.NPC.img && (M.tg || M.id === TG.gate)) img79(TG.NPC.img);   // 장영실 그림 미리 불러옴
        if (M.id === TG.gate && S.tgHole && tgReady()) G.tgHole = { x: (G.map.w >> 1) * TS, y: (G.map.h >> 1) * TS };
        G.tgK = null; G.tgBtns = null;   // v327 요괴왕 싸움 상태는 맵을 옮기면 지움
        if (!M.tg) return;
        const C = TG.CELLS[M.ti]; if (G.title && C) G.title.sub = C[5] + (M.tg === 'orb' ? ` · 권장 Lv.${M.rec}` : M.tg === 'boss' ? ' · 일곱 구슬을 모두 써요' : '');
        if (M.tg === 'orb') tgSpawn(M);   // v324 맵 보스 · 정예
        if (M.tg === 'boss') setTimeout(() => { if (!(G.map && G.map.M.tg === 'boss') || G.tgK || G.dead) return;   // v327 요괴왕
          if (S.vid && S.vid.tg_king) { tgKingSpawn(); return; }
          G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null;   // v333 요괴왕 등장 영상 (처음 한 번 · 다시 보기는 '영상' 메뉴)
          playMovie('tg_king', { first: true, once: true }).then(() => { G.paused = false; if (G.map && G.map.M.tg === 'boss' && !G.tgK && !G.dead) tgKingSpawn(); }); }, 1500);
        if (M.tg === 'npc' && !S.tgStory) setTimeout(() => { if (G.map && G.map.M.id === TG.entry && !G.dead) tgStory(); }, 900);
      }
      function tgStory() {
        const nick = Hub.user ? Hub.user.nickname : '용사', av = Hub.user ? Hub.user.avatar : AV.normalize({}), me = avatarSprite(av, S.eq, S.hide, 0).toDataURL(), src = TG.NPC.img && img79(TG.NPC.img) ? TIMG + TG.NPC.img + '.png?v=80' : tgNpcSprite().toDataURL();
        const N = TG.NPC, cuts = [{ kind: 'nar2', bg: 'hellfloor10.jpg?v=80', col: '#FFFFFF', small: '최종 던전', big: '시간의 틈', text: '하얀 빛을 지나자 소리가 사라졌다. 거꾸로 흐르는 별 아래, 물방울 하나가 허공에 멈춰 있다…', wait: 3200 },
          { kind: 'say', src: me, name: nick, role: '나', text: '여기는… 어디지? 박물관에서 봤던 그 하얀 빛이랑 똑같아!', side: 'r', col: '#FFE45C', wait: 2600 }]
          .concat(N.story.map((t, k) => ({ kind: 'say', src, name: N.name, role: N.role, text: t.replace('{nick}', nick), side: 'l', col: N.col, wait: k === N.story.length - 1 ? 3600 : 3400 })));
        showToon(cuts, { title: '⏳ 시간의 틈 · 장영실', go: '⬆ 첫 번째 조각으로', done: () => { if (!S.tgStory) { S.tgStory = Date.now(); markDirty(true); } } });
      }
      function tgTick() {
        const H = G.tgHole; if (H && !G.dead && !pane && Math.hypot(G.px - H.x, G.py - H.y) < 56) { G.tgHole = null; G.flash = 0.8; G.shake = 8; enter(TG.entry, tgStart()); return; }
        const M = G.map.M; if (M.tg === 'npc') { const p = tgNpcPos(); if (Math.hypot(G.px - p.x, G.py - p.y) < 110) { if (!S.tgStory) { if (!toon) tgStory(); } else if (Date.now() > tgSayT) { tgSayT = Date.now() + 30000; const L = TG.NPC.lines; say(`장영실: "${L[Math.floor(Math.random() * L.length)]}"`, 5); } } }
      }
      function tgProps(list, now) {
        const H = G.tgHole;
        if (H) list.push({ y: H.y - 60, drp: c => {   // 화이트홀: 흰 소용돌이 + 일곱 구슬 빛 고리 + 밖으로 뿜는 빛 알갱이
          const t = now / 1000, R = 66; c.save(); c.globalCompositeOperation = 'lighter';
          Fx.drawGlow(c, H.x, H.y, R * 3, '#FFFFFF', 0.35 + 0.1 * Math.sin(t * 3)); Fx.drawGlow(c, H.x, H.y, R * 1.6, '#DDF4FF', 0.6);
          ORBS.forEach((o, k) => { const a = t * (1.2 + k * 0.15) + k * 0.9; c.strokeStyle = o.col; c.globalAlpha = 0.75; c.lineWidth = 5; c.beginPath(); c.ellipse(H.x, H.y, R * (0.45 + k * 0.09), R * (0.45 + k * 0.09) * 0.62, 0, a, a + Math.PI * 1.25); c.stroke(); });
          for (let i = 0; i < 18; i++) { const a = i * 2.4 + t * 0.4, d = (t * 70 + i * 41) % (R * 2.2), x = H.x + Math.cos(a) * d, y = H.y + Math.sin(a) * d * 0.62; c.globalAlpha = Math.max(0, 1 - d / (R * 2.2)); c.fillStyle = ORBS[i % 7].col; c.beginPath(); c.arc(x, y, 3.5, 0, Math.PI * 2); c.fill(); }
          c.globalAlpha = 1; c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(H.x, H.y, R * 0.32, R * 0.2, 0, 0, Math.PI * 2); c.fill(); c.restore();
          c.save(); c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText('⏳ 화이트홀 · 시간의 틈', H.x, H.y - R - 18); c.fillStyle = '#FFE45C'; c.fillText('⏳ 화이트홀 · 시간의 틈', H.x, H.y - R - 18); c.restore(); } });
        const M = G.map.M; if (M.tg !== 'npc') return;
        const p = tgNpcPos(), ax = p.x - 7 * TS, ay = p.y;
        list.push({ y: ay, drp: c => {   // 일곱 구슬 제단 (원으로 떠 있음)
          c.save(); c.fillStyle = '#2A2450'; c.strokeStyle = '#9AE6FF'; c.lineWidth = 3; c.beginPath(); c.ellipse(ax, ay, 62, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          c.globalCompositeOperation = 'lighter'; ORBS.forEach((o, k) => { const a = now / 1400 + k * Math.PI * 2 / 7, x = ax + Math.cos(a) * 46, y = ay - 46 + Math.sin(a) * 16; Fx.drawGlow(c, x, y, 26, o.col, 0.7); c.fillStyle = o.col; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); }); c.restore();
          c.save(); c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText('일곱 구슬 제단', ax, ay + 40); c.fillStyle = '#9AE6FF'; c.fillText('일곱 구슬 제단', ax, ay + 40); c.restore(); } });
        list.push({ y: p.y, drp: c => {   // 장영실 (아바타 그림 · 푸른 빛)
          const im = (TG.NPC.img && img79(TG.NPC.img)) || tgNpcSprite(), bob = Math.sin(now / 700) * 3; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, p.x, p.y - 50, 80, TG.NPC.col, 0.25); c.restore();
          if (im) { const h = 104, w = h * (im.naturalWidth || im.width) / (im.naturalHeight || im.height); c.drawImage(im, p.x - w / 2, p.y - h + bob, w, h); }
          c.save(); c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(TG.NPC.name, p.x, p.y - 108); c.fillStyle = TG.NPC.col; c.fillText(TG.NPC.name, p.x, p.y - 108);
          if (!S.tgStory) { c.strokeText('💬', p.x + 34, p.y - 108); c.fillText('💬', p.x + 34, p.y - 108); } c.restore(); } });
      }
      /* ================= v324 「시간의 틈」 2차: 맵 보스 7 · 구슬 버튼 (선생님 12/12 21:52 · 22:08 "계속해줘. 괜찮다") =================
       *  구슬 맵 tg1~7: 위쪽 가운데에 그 맵 보스 · 보스를 이겨야(S.tgb[i]) 위 칸으로 · 화면의 구슬 버튼(G 키) = 그 맵 구슬 1개 · 쿨타임 20초 (헛쓰면 3초)
       *  장치: 1 되살아남(쓰러진 3초 안에 봉인) · 2 사방 즉사기(모으는 5초 안에 방패) · 3 껍데기(깨면 10초 ×1.5) · 4 어둠(등불 15초 · 빛 없으면 0)
       *        5 침묵(풀면 8초 ×1.3) · 6 졸개가 곁에 있으면 −90%(3초 기절시키면 0%) · 7 보는 동안 0(4초 숨어 뒤에서 ×3 · 앞 ×1)
       *  길 요괴 10% = 「시간 무늬 정예」(체력 3배 · 잡으면 구슬 쿨타임 −5초) */
      const tgB = () => S.tgb || (S.tgb = [0, 0, 0, 0, 0, 0, 0, 0]);   // 이긴 맵 보스 (fixSave 전에 불려도 안전)
      const tgCx = () => (G.map.w >> 1) * TS, tgBy = () => 11 * TS;
      function tgBlock(to) { const M = G.map && G.map.M, T = MAPBY[to]; if (!M || !M.tg || !T || !T.tg || T.ti !== M.ti + 1 || M.tg !== 'orb' || tgB()[M.ti]) return ''; return `${TG.BOSSES[M.ti][0]}을(를) 이겨야 다음 조각으로 갈 수 있어요`; }
      const tgBoss = () => G.mons.find(m => m.def.tgBoss && !m.dead && !m.isClone);
      const tgLamps = () => { const x = tgCx(), y = tgBy() + 60; return [[x - 260, y + 40], [x + 260, y + 40], [x, y + 230]]; };
      function tgSpawn(M) {
        const i = M.ti; G.tgOrbCd = 0; G.tgLamp = 0; G.tgHide = 0; G.tgMinStun = 0; G.tgFall = null;
        G.mons.forEach(m => { if (!m.boss && Math.random() < TG.eliteP) { m.tgElite = true; m.max = m.hp = m.max * 3; m.name = '시간 무늬 ' + m.name; } });
        if (tgB()[i]) { if (G.title) G.title.sub = `✅ ${TG.BOSSES[i][0]}을(를) 이겼어요 · 위로 올라가요`; return; }
        const def = Object.assign({}, TG.gens[i]), m = makeMon(def, TG.GLV[i], true);
        m.max = m.hp = Math.round(D.F.monHp(1100) * D.F.boss.hp * def.hpK); m.x = m.hx = tgCx(); m.y = m.hy = tgBy(); m.noRespawn = true; m.skCd = 3;
        if (i === 3) m.tgShell = true;
        if (i === 2) m.tgDoomIn = 10;
        if (i === 5) m.tgHushIn = 12;
        G.mons.push(m); if (i === 6) tgMinions(m, 6);
        G.title = { t: 0, text: `${def.name} (Lv.${TG.GLV[i]})`, sub: `${TG.BOSSES[i][1]} → ${TG.BOSSES[i][2]} (화면의 구슬 버튼 · G 키)` }; G.shake = 10; say(def.say, 5);
      }
      function tgMinions(b, n) {
        const F0 = MAPBY['f76']; if (!F0 || !F0.mon) return; const have = G.mons.filter(q => q.tgMin && !q.dead).length;
        for (let k = 0; k < Math.min(n, 10 - have); k++) { const q = makeMon(Object.assign({}, F0.mon, { name: '그림자 졸개' }), TG.GLV[6] - 25); const a = Math.random() * 6.28;
          q.x = q.hx = b.x + Math.cos(a) * 120; q.y = q.hy = b.y + Math.sin(a) * 70; if (!walkable(q.x, q.y)) { q.x = q.hx = b.x; q.y = q.hy = b.y + 40; } q.noRespawn = true; q.aggro = true; q.tgMin = true; G.mons.push(q); Fx.nova(q.x, q.y - 20, 50, ['dark', 'thunder']); }
      }
      function tgRage(m) {
        if (m.tgRage || m.def.tgBoss === 8 || m.hp > m.max * 0.5) return; m.tgRage = true; const d = m.def, k = d.rageSk;
        m.def = Object.assign({}, d, { frames: Object.assign({}, d.frames, { idle: d.frames.rage, cast2: d.frames.rage }) }); m._pre = 0; img79(d.frames.rage);
        G.title = { t: 0, text: `${d.name} 분노!`, sub: d.skName[k] || (k === 'doom' ? '사방 즉사기를 더 자주 모은다' : k === 'lamp' ? '등불을 삼킨다' : '') }; G.shake = 12; G.flash = 0.3; Fx.nova(m.x, m.y - 80, 160, [m.el, m.el]);
        if (!['doom', 'lamp'].includes(k)) m.skl = d.skills.concat([k, k]);
      }
      function tgDmg(m, dmg) {
        const i = m.def.tgBoss, no = (t, c) => { immTxt(m, t, c || m.def.light); return 0; };
        if (i === 8) return tgKingDmg(m, dmg);   // v327 요괴왕
        if (i === 1) return dmg * 0.6;
        if (i === 2) return m.tgStun > 0 ? dmg * 1.3 : dmg * 0.5;
        if (i === 3) return m.tgShell ? no('철갑 껍데기! 피해 0 · 바다 구슬로 깨요') : dmg * 1.5;
        if (i === 4) return G.tgLamp > 0 ? dmg * 1.3 : no('어둠 속이라 보이지 않는다! · 불꽃 구슬로 등불을 켜요');
        if (i === 5) return m.tgBuff > 0 ? dmg * 1.3 : dmg * 0.6;
        if (i === 6) { if (G.tgMinStun > 0) return dmg; const near = G.mons.some(q => q.tgMin && !q.dead && Math.hypot(q.x - m.x, q.y - m.y) < 360); if (near) { immTxt(m, '졸개 무리가 막는다! −90% · 주홍 구슬', m.def.light); return dmg * 0.1; } return dmg; }
        if (i === 7) { if (!(G.tgHide > 0)) return no('천 개의 눈이 보고 있다! 되돌려짐 · 은빛 구슬로 숨어요'); const back = Math.sign(G.px - m.x) === -(m.tgFace || 1); if (back) { immTxt(m, '뒤치기! ×3', '#FFE45C'); return dmg * 3; } return dmg; }
        return dmg;
      }
      // 보스 매 장면 (true = 이번엔 움직이지 않음)
      function tgBossTick(m, dt) {
        if (m.def.tgBoss === 8) return tgKingTick(m, dt);   // v327 요괴왕
        const i = m.def.tgBoss, now = performance.now(); if (!G.dead) m.aggro = true; tgRage(m);
        if (i === 1 && m.tgDown > 0) { m.tgDown -= dt; m.cast = null; m.slam = null; m._hold = { k: 'down', until: now + 200 }; m.inv2 = Math.max(m.inv2 || 0, 0.15);
          if (m.tgDown <= 0) { m.hp = Math.round(m.max * 0.5); m.inv2 = 0.5; G.title = { t: 0, text: '망령이 되살아났다!', sub: '체력 50%로 · 쓰러진 3초 안에 보라 구슬로 봉인해요' }; Fx.nova(m.x, m.y - 80, 180, ['dark', 'dark']); G.shake = 8; } return true; }
        if (i === 2) {
          if (m.tgStun > 0) { m.tgStun -= dt; m.cast = null; m.slam = null; m._hold = { k: 'hit', until: now + 200 }; return true; }
          if (m.tgDoom) { const J = m.tgDoom; J.t += dt; m.cast = null; m.slam = null; m._hold = { k: 'cast2', until: now + 200 };
            if (J.t >= 5) { m.tgDoom = null; m.tgDoomIn = m.tgRage ? 14 : 22; G.flash = 0.8; G.shake = 22; Fx.nova(G.px, G.py - 30, 220, ['earth', 'earth']);
              if (!G.dead) { float(G.px, G.py - 90, '무너지는 성벽!', '#FF4A3A', true); hitPlayer(m.atk * 7, m.lvl, m.el, m); } }
            return true; }
          if ((m.tgDoomIn -= dt) <= 0) { m.tgDoom = { t: 0, dir: Math.floor(Math.random() * 4) }; G.title = { t: 0, text: '무너지는 성벽!', sub: `${'동서남북'[m.tgDoom.dir]}쪽에서 즉사기를 5초 모은다 · 황금 구슬 「사방신 방패」로 막아요!` }; }
        }
        if (i === 3 && !m.tgShell) { if (m.tgOpen > 0) m.tgOpen -= dt; else if ((m.tgRegrow = (m.tgRegrow || 10) - dt) <= 0) { m.tgShell = true; m.tgRegrow = 0; float(m.x, m.y - m.spr.h - 30, '껍데기가 다시 덮였다!', '#5AB8F5', true); Fx.nova(m.x, m.y - 80, 150, ['water', 'water']); } }
        if (i === 4 && m.tgRage && (m.tgEat = (m.tgEat || 15) - dt) <= 0) { m.tgEat = 15; G.tgLamp = Math.max(0, G.tgLamp - 6); float(m.x, m.y - m.spr.h - 30, '등불 삼키기!', '#FF7A3A', true); newSkill(m, 'meteor', Math.atan2(G.py - m.y, G.px - m.x)); }
        if (i === 5) { if (m.tgBuff > 0) m.tgBuff -= dt;
          if ((m.tgHushIn -= dt) <= 0) { m.tgHushIn = m.tgRage ? 14 : 18; const P = G.pst || (G.pst = {}); P.silence = Math.max(P.silence || 0, 6); G.title = { t: 0, text: '침묵의 숨!', sub: '6초 동안 마법을 쓸 수 없어요 · 청록 구슬 「가야금 소리」로 깨요' }; Fx.nova(G.px, G.py - 30, 120, ['wind', 'wind']); } }
        if (i === 6 && (m.tgSum = (m.tgSum || 12) - dt) <= 0) { m.tgSum = m.tgRage ? 9 : 12; tgMinions(m, 4); float(m.x, m.y - m.spr.h - 30, '졸개 부르기!', '#FF6A3D', true); }
        if (i === 7) { if (!(G.tgHide > 0)) m.tgFace = G.px < m.x ? -1 : 1; else { m.aggro = false; m.cast = null; m._hold = { k: 'idle', until: now + 200 }; m.ifc = m.tgFace; return true; } m.ifc = 0; }
        return false;
      }
      function tgKill(m) {
        if (m.tgElite) { G.tgOrbCd = Math.max(0, (G.tgOrbCd || 0) - 5); float(m.x, m.y - 60, '구슬 쿨타임 −5초', '#FFE45C', true); }
        const i = m.def.tgBoss; if (!i) return;
        if (m.def.tgShadow) { tgShadowKill(m); return; }   // v327 요괴왕 방의 그림자
        if (i === 8) { if (G.tgK) { G.tgK.done = true; const ms = Date.now() - G.tgK.t0; S.tgKBest = Math.min(S.tgKBest || Infinity, ms); if (!(Hub.isAdmin && Hub.isAdmin())) S.tgBest = Math.min(S.tgBest || Infinity, ms); G.tgSpd = null; G.tgTop = null; S.tgKWin = (S.tgKWin || 0) + 1;   /* v328 랭킹: tgBest = 관리자 빼고 최단 (recPairHtml 'tg') */ } tgEnding(m); return; }   // v325 요괴왕 → 엔딩 영상 → 부산진성
        tgB()[i] = 1; markDirty(true); G.tgFall = { x: m.x, y: m.y, im: m.def.frames.down, t: 0 }; G.tgLamp = 0; G.tgHide = 0;
        G.mons.forEach(q => { if (q.tgMin && !q.dead) { q.dead = true; Fx.death(q.x, q.y - 20, q.def.colors, false); } });
        setTimeout(() => { if (!G.map || G.map.M.ti !== i) return; G.title = { t: 0, text: `${m.def.name}을(를) 물리쳤다!`, sub: i < 7 ? '시대의 조각에 색이 돌아왔어요 · 위쪽 다음 조각이 열렸어요' : '일곱 조각을 모두 되찾았어요! 위쪽 요괴왕의 블랙홀이 열렸어요' }; G.flash = 0.6; Fx.nova(tgCx(), tgBy(), 260, [m.el, 'light']); }, 900);
      }
      /* v325 선생님 12/12 23:16 「마지막 최종 보스까지 잡으면 영상 넣자 · 다시 현실로 돌아가는 영상 · 다시 접속하면 부산성에서 시작」
       *  요괴왕을 쓰러뜨리면 → 4초 뒤 영상 tg_end (요괴왕이 일곱 구슬 빛에 부서짐 → 자격루가 다시 돎 → 빛의 터널 → 박물관으로 돌아옴)
       *  → 영상이 끝나면(건너뛰어도) 부산진성 앞 · 영상 중에 창을 닫아도 S.tgBack 으로 다음 접속 때 부산진성 앞에서 시작 */
      function castleFront(id) {
        const map = getMap(id), b = map && map.buildings && map.buildings.find(x => x.type === 'castle');
        return b ? { x: (b.door.x + 0.5) * TS, y: (b.door.y + 1.9) * TS } : null;
      }
      function tgGoHome() {
        S.tgBack = 0; const p = castleFront(TG.home); enter(TG.home, p || 'door', true);
        G.title = { t: 0, text: '부산진성', sub: '현실로 돌아갔다가… 다시 이 땅에 섰다' }; markDirty(true);
      }
      function tgEnding(m) {
        if (G.tgEndRun) return; G.tgEndRun = true;
        const first = !S.tgEnd; S.tgEnd = S.tgEnd || Date.now(); S.tgBack = 1; if (!S.pets.some(p => p.id === 'l6')) { S.pets.push({ u: newUid(), id: 'l6', en: 0 }); restat(); }   /* v328 보상 펫 「옥빛 시계 요정」 1마리 */ markDirty(true); save(true);
        G.mons.forEach(q => { if (!q.dead && q !== m) { q.dead = true; Fx.death(q.x, q.y - 20, q.def.colors, false); } });
        G.tgFall = { x: m.x, y: m.y, im: m.def.frames && m.def.frames.down, t: 0 }; G.flash = 0.8; G.shake = 14;
        setTimeout(() => { G.title = { t: 0, text: '시간을 삼킨 요괴왕을 쓰러뜨렸다!', sub: first ? '🔮 구슬 각성! · 칭호 「시간을 되돌린 자」 · 전설 펫 「옥빛 시계 요정」 · 이장 댁 뽑기에 「천 개의 눈 요괴」' : '멈춘 시간이 다시 흐른다' }; }, 80);   // killMon 의 '보스 처치!' 뒤에
        setTimeout(() => { if (!G.map || G.map.M.tg !== 'boss') { G.tgEndRun = false; return; } G.paused = true;
          playMovie('tg_end', { first: true }).then(() => { G.paused = false; G.tgEndRun = false; tgGoHome(); }); }, 4000);
      }
      // 쓰러진 3초 (망령) — killMon 에서 부름 · true = 아직 안 죽음
      function tgUndie(m) { if (m.def.tgBoss !== 1 || m.tgSealed) return false; m.dead = false; m.hp = 1; m.tgDown = 3; G.title = { t: 0, text: '망령이 쓰러졌다… 3초 뒤 되살아난다!', sub: '지금! 보라 구슬 「명부 봉인」 (G 키 · 구슬 버튼)' }; return true; }
      /* ================= v327 「시간의 틈」 3차: 시간을 삼킨 요괴왕 (선생님 12/13 22:43 "추천대로") =================
       *  TG.K (data.js) · 3단계 · 단계마다 체력이 멈춤(그림자 다 물리침 → 70% · 정지·즉사기·눈 셋 다 풂 → 30% · 일곱 구슬 합체 → 10% 아래)
       *  구슬 7칸 (G = 지금 맞는 구슬 · 버튼 누르기) · 반격 게이지 (아슬아슬하게 피하면 참) · 즉사기 「시간 삼키기」 = 게이지 가득 + 황금 구슬만 버팀 */
      const TK = TG.K;
      const tgKing = () => G.mons.find(m => m.def.tgBoss === 8 && !m.dead);
      const tgShadows = () => G.mons.filter(m => m.def.tgShadow && !m.dead);
      const tgShadowOf = i => G.mons.find(m => m.def.tgShadow && m.def.tgBoss === i && !m.dead);
      const tgHoleXY = () => ({ x: (G.map.w >> 1) * TS, y: ((G.map.h >> 1) + 1) * TS });
      const TK_EL = ['fire', 'water', 'wind', 'earth', 'thunder', 'light', 'dark'];
      function tgKingSpawn() {
        G.tgLamp = 0; G.tgHide = 0; G.tgMinStun = 0; G.tgFall = null;
        const T = G.tgK = { ph: 1, t0: Date.now(), cd: [0, 0, 0, 0, 0, 0, 0, 0], gauge: 0, counter: 0, shield: 0, burn: 0, kStun: 0, shQ: TK.shQ.map(a => a.slice()), shIn: 2.5, shClear: false,
          stop: 0, stopIn: 0, doom: null, doomIn: 0, eye: 0, eyeIn: 0, solved: {}, sw: null, swIn: 0, pullOff: 0, used3: 0, fuseReady: false, fuse: false, fuseT: 0, elT: 0, elI: 6, nearT: 0 };
        const def = Object.assign({}, TK.def), m = makeMon(def, 1500, true), hx = tgHoleXY();
        m.max = m.hp = Math.round(D.F.monHp(1100) * D.F.boss.hp * TK.hpK); m.x = m.hx = hx.x; m.y = m.hy = 8 * TS; m.noRespawn = true; m.skCd = 3; m.skl = TK.PH[0].slice();
        G.mons.push(m); Object.values(def.frames).forEach(f => img79(f));
        G.title = { t: 0, text: `${def.name} (Lv.1500)`, sub: '1단계 「일곱 시대의 그림자」 · 그림자마다 맞는 구슬을 써요 (구슬 7칸 · G 키 · Shift+1~7)' }; G.shake = 16; G.flash = 0.5; say(def.say, 5);
        Fx.nova(m.x, m.y - 80, 260, ['dark', 'dark']); return T;
      }
      function tgShadowSpawn(i, x, y) {
        const def = Object.assign({}, TG.gens[i], { name: TG.BOSSES[i][0] + '의 그림자', tgShadow: true }), m = makeMon(def, TG.GLV[i], true);
        m.max = m.hp = Math.round(D.F.monHp(1100) * D.F.boss.hp * def.hpK * TK.shHpK); if (!walkable(x, y)) { const h = tgHoleXY(); x = h.x; y = h.y; }
        m.x = m.hx = x; m.y = m.hy = y; m.noRespawn = true; m.skCd = 3;
        if (i === 3) m.tgShell = true; if (i === 2) m.tgDoomIn = 9; if (i === 5) m.tgHushIn = 8;
        G.mons.push(m); if (i === 6) tgMinions(m, 5); Object.values(def.frames).forEach(f => img79(f));
        Fx.nova(x, y - 60, 160, [def.el, 'dark']); float(x, y - 200, `${def.name} · ${TG.BOSSES[i][2]}`, def.light, true);
      }
      function tgShadowKill(m) {
        const i = m.def.tgBoss; if (i === 6) G.mons.forEach(q => { if (q.tgMin && !q.dead) { q.dead = true; Fx.death(q.x, q.y - 20, q.def.colors, false); } });
        if (i === 4) G.tgLamp = 0; float(m.x, m.y - 160, `${m.def.name}이(가) 흩어졌다!`, '#FFE45C', true); Fx.nova(m.x, m.y - 60, 200, [m.el || 'dark', 'light']);
      }
      function tgGauge(v) {
        const T = G.tgK; if (!T || T.counter > 0 || T.gauge >= 100) return; T.gauge = Math.min(100, T.gauge + v);
        if (T.gauge >= 100) { G.title = { t: 0, text: '반격 게이지 가득!', sub: T.ph === 3 ? '「시간 삼키기」를 모을 때 황금 구슬로 버티고 8초 반격!' : '황금 구슬을 쓰면 8초 동안 탄이 거꾸로 날아가요' }; Fx.levelUp(G.px, G.py); }
        else if (!(T.nearT > 0)) { T.nearT = 0.5; float(G.px, G.py - 96, '아슬아슬! 반격 +', '#FFE45C'); }
      }
      function tgCounterGo() { const T = G.tgK; T.gauge = 0; T.counter = TK.counterT; G.flash = 0.5; G.shake = 10; Fx.nova(G.px, G.py - 30, 220, ['light', 'light']); }
      function tgKill1(why) { if (godOn()) { float(G.px, G.py - 90, why + ' (무적 아이디라 버팀)', '#FF4A3A', true); return; } G.inv = 0; S.hp = 0; G.texts.push({ x: G.px, y: G.py - 70, text: '즉사!', color: '#FF4A3A', t: 0, big: true }); die(); }
      function tgKingDmg(m, dmg) {
        const T = G.tgK, no = t => { immTxt(m, t, '#E0C0FF'); return 0; }; if (!T) return dmg;
        if (T.fuseT > 0) return no('일곱 구슬의 빛이 모이는 중…');
        dmg *= 1 - TK.cut; if (T.burn > 0) dmg *= 1.3; if (T.kStun > 0) dmg *= 1.2;
        if (T.eye > 0) { if (!(G.tgHide > 0)) return no('천 개의 눈이 보고 있다! 공격이 되돌려진다 · 은빛 구슬로 숨어요');
          if (Math.sign(G.px - m.x) === -(m.tgFace || 1)) { dmg *= 3; immTxt(m, '뒤치기! ×3', '#FFE45C'); }
          if (!T.solved.eye) { T.solved.eye = 1; float(m.x, m.y - m.spr.h - 50, '👁 감시의 눈을 속였다!', '#FFE45C', true); } }
        const fl = T.ph === 1 ? TK.gate[0] : T.ph === 2 ? TK.gate[1] : T.fuse ? 0 : TK.gate[2];
        if (fl && m.hp - dmg < m.max * fl) { dmg = m.hp - m.max * fl; if (dmg < 1) return no(T.ph === 1 ? (T.shClear ? '…' : '일곱 시대의 그림자를 모두 물리쳐야 해요!') : T.ph === 2 ? '멈춘 시간의 장치 셋(정지·즉사기·눈)을 모두 풀어야 해요!' : '일곱 구슬을 모두 써서 「일곱 구슬 합체」!'); }
        return dmg;
      }
      function tgKingPhase(m, ph) {
        const T = G.tgK; T.ph = ph; T.cd = [0, 0, 0, 0, 0, 0, 0, 0]; T.gauge = Math.min(100, T.gauge + 30); S.hp = Math.min(ST.hp, S.hp + Math.round(ST.hp * 0.3)); m.skl = TK.PH[ph - 1].slice();   // 단계가 바뀌면 구슬이 다시 빛남 · 반격 +30 · 체력 +30% m.cast = null; m.slam = null; m.inv2 = 1.5; G.flash = 0.6; G.shake = 18; Fx.nova(m.x, m.y - 80, 300, ['dark', 'light']);
        if (ph === 2) { T.stopIn = TK.stop.first; T.doomIn = TK.doom.first; T.eyeIn = TK.eye.first; G.title = { t: 0, text: '2단계 「멈춘 시간」', sub: '시간 정지(보라) · 사방 즉사기(황금) · 감시의 눈(은빛) — 셋을 모두 풀어야 30% 아래로!' }; say('요괴왕: "시간이 멈춘 곳에서 네가 무엇을 할 수 있느냐!"', 4); }
        if (ph === 3) { m.el = 'dark'; T.swIn = TK.sw.first; T.stop = 0; T.doom = null; T.eye = 0; m.def = Object.assign({}, m.def, { frames: Object.assign({}, m.def.frames, { idle: m.def.frames.rage, cast2: m.def.frames.rage }) }); m._pre = 0;
          G.title = { t: 0, text: '3단계 「시간 삼키기」', sub: '블랙홀이 끌어당긴다! 일곱 구슬을 한 번씩 모두 쓰면 「일곱 구슬 합체」 · 즉사기는 반격 게이지 가득 + 황금 구슬로!' }; say('요괴왕: "모든 시간은 결국 내 안으로 돌아온다…!"', 4); }
      }
      // 요괴왕 매 장면 (true = 이번엔 움직이지 않음)
      function tgKingTick(m, dt) {
        const T = G.tgK, now = performance.now(); if (!T || T.done) return true;
        if (!G.dead) m.aggro = !(G.tgHide > 0); if (!(G.tgHide > 0)) m.tgFace = G.px < m.x ? -1 : 1;
        if (T.fuseT > 0) { m.cast = null; m.slam = null; m._hold = { k: 'hit', until: now + 200 }; return true; }
        if (T.kStun > 0) { m.cast = null; m.slam = null; m._hold = { k: 'hit', until: now + 200 }; return true; }
        if (T.ph === 1) {
          const sh = tgShadows();
          if (!sh.length && T.shQ.length && (T.shIn -= dt) <= 0) { const pr = T.shQ.shift(); pr.forEach((i, k) => tgShadowSpawn(i, m.x + (pr.length === 1 ? 0 : k ? 280 : -280), m.y + 3 * TS)); T.shIn = 2.5;
            G.title = { t: 0, text: '일곱 시대의 그림자!', sub: pr.map(i => `${TG.BOSSES[i][0]} → ${TG.BOSSES[i][2]}`).join(' · ') }; }
          if (!tgShadows().length && !T.shQ.length && !T.shClear) { T.shClear = true; G.title = { t: 0, text: '일곱 그림자를 모두 물리쳤다!', sub: '이제 요괴왕을 70% 아래로!' }; G.flash = 0.4; }
          if (T.shClear && m.hp <= m.max * TK.gate[0] + 2) tgKingPhase(m, 2);
        } else if (T.ph === 2) {
          if ((T.elT += dt) >= TK.elRot) { T.elT = 0; T.elI = (T.elI + 1) % 7; m.el = TK_EL[T.elI]; float(m.x, m.y - m.spr.h - 40, `속성이 바뀌었다: ${ELEM[m.el].name}`, ELEM[m.el].color, true); }
          const busy = T.stop > 0 || T.doom;
          if (!busy && (T.stopIn -= dt) <= 0) { T.stopIn = TK.stop.every; T.stop = TK.stop.t; G.flash = 0.6; G.title = { t: 0, text: '⏸ 시간 정지!', sub: `몸이 멈췄다! ${TK.stop.t}초 안에 보라 구슬 「명부 봉인」으로 풀어요` }; }
          if (!busy && (T.doomIn -= dt) <= 0) { T.doomIn = TK.doom.every; T.doom = { t: 0, dir: Math.floor(Math.random() * 4) }; G.title = { t: 0, text: '사방 즉사기!', sub: `${'동서남북'[T.doom.dir]}쪽에서 ${TK.doom.t}초 모은다 · 황금 구슬 「사방신 방패」로 막아요!` }; }
          if (!(T.eye > 0) && (T.eyeIn -= dt) <= 0) { T.eyeIn = TK.eye.every; T.eye = TK.eye.t; G.title = { t: 0, text: '👁 감시의 눈!', sub: '보이는 동안 공격이 되돌려진다 · 은빛 구슬로 숨어 뒤에서 치면 ×3' }; }
          if (T.stop > 0) { const P = G.pst || (G.pst = {}); P.stun = Math.max(P.stun || 0, 0.2); if ((T.stop -= dt) <= 0) { T.stop = 0; P.stun = 0; G.shake = 14; float(G.px, G.py - 90, '멈춘 시간이 무너진다!', '#FF4A3A', true); hitPlayer(m.atk * 4, m.lvl, 'dark', m); } }
          if (T.doom && (T.doom.t += dt) >= TK.doom.t) { T.doom = null; G.flash = 0.8; G.shake = 22; Fx.nova(G.px, G.py - 30, 240, ['dark', 'earth']); if (!G.dead) tgKill1('사방 즉사기!'); }
          if (T.eye > 0) T.eye -= dt;
          const S3 = T.solved; if (S3.stop && S3.doom && S3.eye && m.hp <= m.max * TK.gate[1] + 2) tgKingPhase(m, 3);
        } else {
          const h = tgHoleXY(), dx = h.x - G.px, dy = h.y - G.py, d = Math.hypot(dx, dy);
          if (T.pullOff > 0) T.pullOff -= dt; else if (!G.dead && d > 30) { const v = 70 + 120 * Math.max(0, 1 - d / 700); movePlayer(dx / d * v * dt, dy / d * v * dt);
            if (d < 80 && (T.coreT = (T.coreT || 0) - dt) <= 0) { T.coreT = 0.5; hitPlayer(m.atk * 0.6, m.lvl, 'dark', m); } }
          if (!T.sw && (T.swIn -= dt) <= 0) { T.sw = { t: 0 }; T.swIn = TK.sw.every; G.title = { t: 0, text: '즉사기 「시간 삼키기」!', sub: T.gauge >= 100 ? `${TK.sw.t}초 안에 황금 구슬! (반격 게이지 가득)` : `반격 게이지가 가득 차야 황금 구슬로 버텨요! (지금 ${Math.floor(T.gauge)}%)` }; G.shake = 10; }
          if (T.sw && (T.sw.t += dt) >= TK.sw.t) { const ok = T.sw.ok; T.sw = null; G.flash = 1; G.shake = 26; Fx.nova(h.x, h.y - 30, 400, ['dark', 'dark']); if (!ok && !G.dead) tgKill1('시간 삼키기!'); }
          if (!m.kLast && m.hp <= m.max * 0.2) { m.kLast = true; m.def = Object.assign({}, m.def, { aspd: (m.def.aspd || 1) * 1.4 }); m.spd *= 1.3; float(m.x, m.y - m.spr.h - 40, '최후의 발악!', '#FF4A3A', true); G.shake = 12; }
        }
        if (T.counter > 0) G.shots.forEach(s => { if (!s.mine && !s.ghost && Math.hypot(s.x - G.px, s.y - G.py + 24) < 150) { s.vx *= -1.3; s.vy *= -1.3; s.mine = true; s.hit = new Set(); s.els = ['light']; s.dmg = Math.max(ST.atk, ST.mag) * 6; s.pierce = false; s.life = 2; s.color = '#FFE45C'; s.color2 = '#FFFFFF'; } });
        return G.tgHide > 0 ? (m.cast = null, m._hold = { k: 'idle', until: now + 200 }, true) : false;
      }
      function tgKingTimers(dt) {
        const T = G.tgK; if (!T) return; for (let n = 1; n <= 7; n++) if (T.cd[n] > 0) T.cd[n] -= dt;
        ['counter', 'shield', 'burn', 'kStun', 'nearT'].forEach(k => { if (T[k] > 0) T[k] -= dt; });
        if (T.fuseT > 0 && (T.fuseT -= dt) <= 0) { T.fuseT = 0; const m = tgKing(); if (m) { const d = Math.round(m.max * TK.fuseCut); G.flash = 1; G.shake = 30; Fx.nova(m.x, m.y - 80, 420, ['light', 'light']);
          float(m.x, m.y - m.spr.h - 60, `일곱 구슬 합체! −${d.toLocaleString()}`, '#FFE45C', true); if (m.hp - d <= 0) { m.hp = 0; killMon(m); } else m.hp -= d; } }
      }
      function tgKingHint(n) {   // 지금 이 구슬을 쓰면 좋은가
        const T = G.tgK; if (!T) return false; const s = tgShadowOf(n);
        if (n === 1) return (s && s.tgDown > 0) || T.stop > 0;
        if (n === 2) return (s && !!s.tgDoom) || !!T.doom || (!!T.sw && T.gauge >= 100) || (T.ph < 3 && T.gauge >= 100);
        if (n === 3) return !!(s && s.tgShell);
        if (n === 4) return !!s && !(G.tgLamp > 0);
        if (n === 5) return (G.pst && G.pst.silence > 0) || !!(s && s.tgHushIn < 2);
        if (n === 6) return G.mons.some(q => q.tgMin && !q.dead);
        if (n === 7) return !(G.tgHide > 0) && (!!s || T.eye > 0);
        return false;
      }
      function tgKingOrbAuto() {
        const T = G.tgK; if (!T) return; if (T.fuseReady && !T.fuse) { tgFuse(); return; }
        for (let n = 1; n <= 7; n++) if (T.cd[n] <= 0 && tgKingHint(n)) { tgKingOrb(n); return; }
        if (T.ph === 3) for (let n = 1; n <= 7; n++) if (T.cd[n] <= 0 && !(T.used3 >> n & 1)) { tgKingOrb(n); return; }
        say('지금 쓸 구슬을 화면 아래 구슬 칸에서 골라 눌러요', 2);
      }
      function tgKingOrb(n) {
        const T = G.tgK, M = G.map && G.map.M; if (!T || !M || M.tg !== 'boss' || G.dead || T.done) return;
        if (T.cd[n] > 0) { say(`${ORBS[n - 1].name}이 아직 빛을 모으는 중이에요 (${Math.ceil(T.cd[n])}초)`, 1.4); return; }
        const o = ORBS[n - 1], s = tgShadowOf(n), k = tgKing(); let ok = true, t = '';
        if (n === 1) { if (s && s.tgDown > 0) { s.tgSealed = true; s.tgDown = 0; s.inv2 = 0; killMon(s); t = '그림자 망령을 봉인했다!'; }
          else if (T.stop > 0) { T.stop = 0; if (G.pst) G.pst.stun = 0; if (!T.solved.stop) { T.solved.stop = 1; } t = '⏸ 멈춘 시간을 풀었다!'; }
          else { T.pullOff = 6; t = T.ph === 3 ? '6초 동안 블랙홀이 멈췄다' : '명부의 빛이 나를 감쌌다'; } }
        else if (n === 2) {
          if (T.sw) { if (T.gauge >= 100) { T.sw.ok = true; tgCounterGo(); t = '사방신 방패 + 반격! 「시간 삼키기」를 버텼다 · 8초 반격'; } else { ok = false; t = `반격 게이지가 가득 차야 버틸 수 있어요 (${Math.floor(T.gauge)}%)`; } }
          else if (T.doom) { T.doom = null; T.solved.doom = 1; T.kStun = 4; t = '사방신 방패! 즉사기를 막았다 · 요괴왕 4초 기절'; }
          else if (s && s.tgDoom) { s.tgDoom = null; s.tgDoomIn = 18; s.tgStun = 6; t = '사방신 방패! 그림자 거인의 즉사기를 막았다'; }
          else { T.shield = 6; if (T.ph < 3 && T.gauge >= 100) { tgCounterGo(); t = '사방신 방패 + 반격! 8초 동안 탄이 거꾸로'; } else t = '6초 동안 받는 피해 −50%'; } }
        else if (n === 3) { if (s && s.tgShell) { s.tgShell = false; s.tgOpen = 10; s.tgRegrow = 10; t = '거북선 돌격! 그림자 고래의 껍데기가 깨졌다'; Fx.nova(s.x, s.y - 80, 220, ['water', 'fire']); }
          else { if (k) { const d0 = Math.round(k.max * 0.03); const d = Math.max(0, Math.min(d0, tgKingDmg(k, d0 / (1 - TK.cut)))); if (d > 0) { k.hp -= d; float(k.x, k.y - k.spr.h - 30, '거북선 돌격! −' + d.toLocaleString(), '#5AB8F5', true); if (k.hp <= 0) { k.hp = 0; killMon(k); } } Fx.nova(k.x, k.y - 80, 240, ['water', 'fire']); } t = '거북선 돌격!'; } }
        else if (n === 4) { G.tgLamp = 15; T.burn = 10; t = '세 등불! 어둠이 걷히고 10초 동안 요괴왕 받는 피해 ×1.3'; }
        else if (n === 5) { if (G.pst) { G.pst.silence = 0; G.pst.stun = T.stop > 0 ? G.pst.stun : 0; } if (s) s.tgBuff = 8; const hh = Math.round(ST.hp * 0.25); S.hp = Math.min(ST.hp, S.hp + hh); t = `가야금 소리! 침묵이 풀리고 체력 +${hh}`; }
        else if (n === 6) { const mins = G.mons.filter(q => q.tgMin && !q.dead); G.tgMinStun = 3; mins.forEach(q => { q.stun = 3; Fx.nova(q.x, q.y - 20, 50, ['earth', 'fire']); }); if (k) { T.kStun = Math.max(T.kStun, 3); k.cast = null; } t = mins.length ? '기왓장 비! 졸개와 요괴왕이 3초 기절' : '기왓장 비! 요괴왕이 3초 기절 (받는 피해 ×1.2)'; }
        else if (n === 7) { G.tgHide = 4; t = '그림자 숨기! 4초 동안 보이지 않는다 · 뒤로 돌아가 치세요 (×3)'; }
        T.cd[n] = ok ? TK.orbCd : 3;
        if (!ok) { say('🔮 ' + t, 2.6); return; }
        G.title = { t: 0, text: `🔮 ${o.name} 「${TK.orbName[n]}」`, sub: t }; G.flash = 0.35; Fx.nova(G.px, G.py - 30, 140, [n === 2 ? 'light' : 'light', 'light']);
        if (T.ph === 3 && !(T.used3 >> n & 1)) { T.used3 |= 1 << n; if (T.used3 === 0xFE && !T.fuseReady) { T.fuseReady = true; setTimeout(() => { G.title = { t: 0, text: '🌈 일곱 구슬이 함께 운다!', sub: '가운데 「일곱 구슬 합체」 버튼 (G 키)' }; }, 900); } }
      }
      function tgFuse() {
        const T = G.tgK; if (!T || !T.fuseReady || T.fuse || T.fuseT > 0) return; T.fuse = true; T.fuseT = 2.6; T.pullOff = 99; T.sw = null; G.flash = 0.8; G.shake = 16;
        G.title = { t: 0, text: '🌈 일곱 구슬 합체!', sub: '일곱 빛이 하얀 빛이 되어 블랙홀을 덮는다!' }; say('장영실: "지금일세! 일곱 매듭을 하나로!"', 3);
      }
      function tgKingDraw(list, now) {   // 블랙홀 · 화이트홀 · 감시의 눈 · 즉사기 · 그림자 기운
        const T = G.tgK, m = tgKing(); if (!T) return; const t = now / 1000, h = tgHoleXY();
        tgShadows().forEach(s => list.push({ y: s.y - 1, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, s.x, s.y - 70, 150, '#6A3DFF', 0.35 + 0.1 * Math.sin(t * 4)); c.restore(); } }));
        if (T.ph === 3 || T.fuseT > 0) list.push({ y: h.y - 400, drp: c => {
          const R = 70, f = T.fuseT > 0 ? 1 - T.fuseT / 2.6 : T.fuse ? 1 : 0; c.save();
          if (f < 1) { c.globalAlpha = 1 - f; c.fillStyle = 'rgba(20,0,40,.55)'; c.beginPath(); c.ellipse(h.x, h.y, R * 3.6, R * 2.2, 0, 0, Math.PI * 2); c.fill();
            c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) { c.strokeStyle = ['#B36BFF', '#6A3DFF', '#FF4ADB', '#9AE6FF'][k]; c.lineWidth = 5; c.globalAlpha = (0.55 - k * 0.1) * (1 - f); const a = -t * (1.5 + k * 0.4) + k; c.beginPath(); c.ellipse(h.x, h.y, R * (1.3 + k * 0.5), R * (0.8 + k * 0.3), 0, a, a + Math.PI * 1.4); c.stroke(); }
            for (let i = 0; i < 20; i++) { const a = i * 1.9 - t * 0.8, d = R * 3.4 - ((t * 90 + i * 37) % (R * 3)); c.globalAlpha = 0.8 * (1 - f); c.fillStyle = '#E0C0FF'; c.beginPath(); c.arc(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.6, 3, 0, Math.PI * 2); c.fill(); }
            c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1 - f; c.fillStyle = '#050010'; c.beginPath(); c.ellipse(h.x, h.y, R, R * 0.62, 0, 0, Math.PI * 2); c.fill(); }
          if (T.fuseT > 0 || T.fuse) { const r2 = R * (0.4 + f * 3); c.globalCompositeOperation = 'lighter'; c.globalAlpha = T.fuseT > 0 ? 1 : Math.max(0, 0.6 - (performance.now() % 1) * 0); Fx.drawGlow(c, h.x, h.y, r2 * 2.2, '#FFFFFF', 0.6); ORBS.forEach((o, k) => { const a = t * 2.4 + k * Math.PI * 2 / 7; c.strokeStyle = o.col; c.lineWidth = 6; c.beginPath(); c.ellipse(h.x, h.y, r2 * (0.6 + k * 0.08), r2 * (0.6 + k * 0.08) * 0.62, 0, a, a + Math.PI * 1.2); c.stroke(); }); }
          c.restore(); } });
        if (m && T.eye > 0) list.push({ y: m.y + 5, drp: c => { const x = m.x, y = m.y - m.spr.h * 0.55, op = Math.min(1, (TK.eye.t - T.eye) * 3, T.eye * 3); c.save(); c.globalAlpha = op; c.fillStyle = '#F4F0FF'; c.strokeStyle = '#B36BFF'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, 70, 30 * op, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          const ix = x + Math.max(-30, Math.min(30, (G.px - x) * 0.05)); c.fillStyle = '#B30040'; c.beginPath(); c.arc(ix, y, 20 * op, 0, Math.PI * 2); c.fill(); c.fillStyle = '#100010'; c.beginPath(); c.arc(ix, y, 9 * op, 0, Math.PI * 2); c.fill(); c.restore();
          if (G.tgHide > 0) { c.save(); c.font = '18px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFE45C'; const bx = m.x - (m.tgFace || 1) * 130; c.strokeText('⬇ 여기서 치면 ×3', bx, m.y - 40); c.fillText('⬇ 여기서 치면 ×3', bx, m.y - 40); c.restore(); } } });
        if (T.doom) { const J = T.doom, dv = [[1, 0], [-1, 0], [0, 1], [0, -1]][J.dir]; list.push({ y: G.py + 4, drp: c => { const k = Math.min(1, J.t / TK.doom.t); c.save(); c.globalAlpha = 0.25 + 0.35 * k; c.fillStyle = '#FF4A3A'; c.beginPath(); c.arc(G.px, G.py, 120 + 140 * k, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1; c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFE45C'; const s = `${'동서남북'[J.dir]}쪽 즉사기 ${(TK.doom.t - J.t).toFixed(1)}초 · 황금 구슬!`; c.strokeText(s, G.px + dv[0] * 300, G.py + dv[1] * 200); c.fillText(s, G.px + dv[0] * 300, G.py + dv[1] * 200); c.restore(); } }); }
      }
      function drawTgKingHud(c, now) {
        const T = G.tgK; G.tgBtns = []; if (!T || T.done) return; const m = tgKing(), p = 0.5 + 0.5 * Math.sin(now / 160);
        c.save();
        if (T.stop > 0) { c.fillStyle = 'rgba(200,205,230,.38)'; c.fillRect(0, 0, W, H); }
        if (T.sw) { const k = Math.min(1, T.sw.t / TK.sw.t), g = c.createRadialGradient(W / 2, H / 2, Math.max(40, (1 - k) * W * 0.6), W / 2, H / 2, W * 0.75); g.addColorStop(0, 'rgba(10,0,30,0)'); g.addColorStop(1, `rgba(10,0,30,${0.55 + 0.4 * k})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
        if (T.counter > 0) { c.strokeStyle = '#FFE45C'; c.globalAlpha = 0.5 + 0.4 * p; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14); c.globalAlpha = 1; }
        // 단계 띠 (위)
        const S3 = T.solved, need = T.ph === 1 ? (T.shClear ? '그림자 모두 물리침 ✅ · 요괴왕을 70%까지' : `남은 그림자 ${T.shQ.reduce((a, q) => a + q.length, 0) + tgShadows().length}/7`) : T.ph === 2 ? `⏸ 정지 ${S3.stop ? '✅' : '⬜'}  🛡 즉사기 ${S3.doom ? '✅' : '⬜'}  👁 눈 ${S3.eye ? '✅' : '⬜'}` : (T.fuse ? '🌈 합체 끝 · 마무리!' : `🌈 합체까지 구슬 ${7 - [1, 2, 3, 4, 5, 6, 7].filter(n => T.used3 >> n & 1).length}개`);
        const ttl = ['', '1단계 일곱 시대의 그림자', '2단계 멈춘 시간', '3단계 시간 삼키기'][T.ph] + ' · ' + need;
        c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(ttl).width + 28; c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, W / 2 - tw / 2, 80, tw, 28, 10); c.fill(); c.strokeStyle = '#B36BFF'; c.lineWidth = 2; rr(c, W / 2 - tw / 2, 80, tw, 28, 10); c.stroke(); c.fillStyle = '#FFF4D0'; c.fillText(ttl, W / 2, 95);
        // 반격 게이지
        { const gw = Math.min(320, W * 0.5), gx = W / 2 - gw / 2, gy = 118, full = T.gauge >= 100; c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, gx - 4, gy - 4, gw + 8, 22, 8); c.fill();
          c.fillStyle = T.counter > 0 ? '#FFFFFF' : full ? (p > 0.5 ? '#FFE45C' : '#FFB020') : '#FFD23F'; rr(c, gx, gy, gw * (T.counter > 0 ? T.counter / TK.counterT : T.gauge / 100), 14, 6); c.fill();
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; const gt = T.counter > 0 ? `반격! ${Math.ceil(T.counter)}초` : full ? '반격 게이지 가득 · 황금 구슬!' : `반격 게이지 ${Math.floor(T.gauge)}%`; c.strokeText(gt, W / 2, gy + 7); c.fillStyle = '#FFFFFF'; c.fillText(gt, W / 2, gy + 7); }
        // 즉사기 초읽기
        if (T.sw) { const s = `시간 삼키기 ${(TK.sw.t - T.sw.t).toFixed(1)}초 · ${T.gauge >= 100 ? '황금 구슬!' : '반격 게이지가 부족해요!'}`; c.font = 'bold 30px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 7; c.strokeStyle = '#1D2340'; c.strokeText(s, W / 2, H * 0.32); c.fillStyle = '#FF6AD5'; c.fillText(s, W / 2, H * 0.32); }
        if (T.stop > 0) { const s = `⏸ 시간 정지 ${T.stop.toFixed(1)}초 · 보라 구슬!`; c.font = 'bold 28px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 7; c.strokeStyle = '#1D2340'; c.strokeText(s, W / 2, H * 0.4); c.fillStyle = '#E0C0FF'; c.fillText(s, W / 2, H * 0.4); }
        // 구슬 7칸
        const R = G.touch ? 26 : 28, gap = R * 2 + 10, row = !G.touch;
        for (let n = 1; n <= 7; n++) {
          const o = ORBS[n - 1], x = row ? W / 2 + (n - 4) * gap : 44 + (n > 4 ? gap : 0), y = row ? H - 132 : 150 + ((n - 1) % 4) * gap, cd = T.cd[n], hint = cd <= 0 && tgKingHint(n), need3 = T.ph === 3 && !T.fuse && !(T.used3 >> n & 1);
          G.tgBtns.push({ x, y, r: R + 6, n });
          if (hint) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, R * 2.6, o.col, 0.35 + 0.35 * p); c.globalCompositeOperation = 'source-over'; }
          c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(x, y, R + 4, 0, Math.PI * 2); c.fill();
          const im = img79('orb' + n); if (im) c.drawImage(im, x - R, y - R, R * 2, R * 2); else { c.fillStyle = o.col; c.beginPath(); c.arc(x, y, R - 4, 0, Math.PI * 2); c.fill(); }
          if (cd > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / TK.orbCd)); c.closePath(); c.fill(); c.font = '17px "Jua", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText(String(Math.ceil(cd)), x, y); c.fillStyle = '#FFFFFF'; c.fillText(String(Math.ceil(cd)), x, y); }
          c.lineWidth = 3; c.strokeStyle = hint ? '#FFFFFF' : o.col; c.beginPath(); c.arc(x, y, R + 2, 0, Math.PI * 2); c.stroke();
          if (T.ph === 3 && (T.used3 >> n & 1)) { c.font = '14px sans-serif'; c.fillStyle = '#7DFFC4'; c.fillText('✔', x + R - 2, y - R + 4); } else if (need3) { c.strokeStyle = '#FFE45C'; c.setLineDash([4, 4]); c.beginPath(); c.arc(x, y, R + 8, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
          if (!G.touch) { c.font = '10px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(n + ' ' + TK.orbName[n], x, y + R + 12); } if (!G.touch) { c.fillStyle = o.col; c.fillText(n + ' ' + TK.orbName[n], x, y + R + 12); }   // v328 Shift+숫자 단축키 번호
        }
        if (!G.touch) { c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; const s = 'G = 지금 맞는 구슬 · Shift+1~7 = 그 구슬 · 눌러서도 써요'; c.strokeText(s, W / 2, H - 132 - R - 16); c.fillStyle = '#FFE45C'; c.fillText(s, W / 2, H - 132 - R - 16); }
        // 일곱 구슬 합체 버튼
        if (T.fuseReady && !T.fuse) { const x = W / 2, y = H * 0.58, r = 50; G.tgBtns.push({ x, y, r: r + 8, n: 'fuse' }); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, r * 2.6, '#FFFFFF', 0.4 + 0.3 * p); c.globalCompositeOperation = 'source-over';
          ORBS.forEach((o, k) => { const a = now / 600 + k * Math.PI * 2 / 7; c.fillStyle = o.col; c.beginPath(); c.arc(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10), 7, 0, Math.PI * 2); c.fill(); });
          c.fillStyle = '#FFFFFF'; c.strokeStyle = '#B36BFF'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke(); c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#1D2340'; c.fillText('일곱 구슬', x, y - 9); c.fillText(G.touch ? '합체!' : '합체! (G)', x, y + 11); }
        c.restore();
      }
      function tgHint() {   // 지금 구슬을 쓰면 좋은 때 (버튼 반짝)
        const M = G.map.M, b = tgBoss(); if (!b) return M.orb === 4 ? G.tgLamp <= 0 : false;
        const i = b.def.tgBoss; return i === 1 ? b.tgDown > 0 : i === 2 ? !!b.tgDoom : i === 3 ? !!b.tgShell : i === 4 ? !(G.tgLamp > 0) : i === 5 ? (G.pst && G.pst.silence > 0) || b.tgHushIn < 2 : i === 6 ? G.mons.some(q => q.tgMin && !q.dead) : i === 7 ? !(G.tgHide > 0) : false;
      }
      /* ===== v328 보상 ① 구슬 각성 (선생님 12/12) — 요괴왕을 처음 이기면(S.tgEnd) 사냥터·던전에서도 일곱 구슬 기술 · 쿨 60초씩 (S.awCd = 끝 시각) · 마을·건물·시간의 틈·대전 제외
       *  쓰는 법: 오른쪽 구슬 7칸 누르기 · Shift+1~7 · 효과 = data.js TG.AW */
      const AWv = () => TG.AW;
      function awOk() { const M = G.map && G.map.M; return !!(S && S.tgEnd && M && !G.room && M.kind !== 'village' && M.kind !== 'room' && !M.tg && !M.arena && !G.duel && !G.rintro && !G.dpend); }
      const awLeft = n => Math.max(0, (((S && S.awCd) || {})[n] || 0) - Date.now()) / 1000;
      function awUse(n) {
        if (!S || G.dead || pane) return; const A = AWv();
        if (!S.tgEnd) { say('요괴왕을 이기면 일곱 구슬이 각성해요', 2); return; }
        if (!awOk()) { say('구슬 각성은 사냥터·던전에서만 쓸 수 있어요 (마을·대전 안 됨)', 2); return; }
        const left = awLeft(n), o = ORBS[n - 1]; if (left > 0) { say(`${o.name}이 아직 빛을 모으는 중이에요 (${Math.ceil(left)}초)`, 1.4); return; }
        S.awCd = Object.assign({}, S.awCd, { [n]: Date.now() + A.cd * 1000 }); markDirty(true);
        const near = r => G.mons.filter(m => !m.dead && !m.pvp && mDist(m, G.px, G.py - 24) < r); let t = '';
        if (n === 1) { let k = 0; near(A.seal.r).forEach(m => { if (!m.boss && !m.def.boss && m.hp <= m.max * A.seal.cut) { k++; float(m.x, m.y - 40, '봉인!', '#C9A0FF'); killMon(m); } else hitMon(m, ST.mag * A.seal.pow, ['dark']); }); Fx.nova(G.px, G.py - 24, A.seal.r, ['dark', 'light']); t = k ? `${k}마리를 명부에 봉인했다!` : '명부의 빛이 퍼졌다'; }
        else if (n === 2) { G.awShield = A.shield.t; Fx.nova(G.px, G.py - 24, 90, ['light', 'earth']); t = `${A.shield.t}초 동안 받는 피해 −${Math.round(A.shield.cut * 100)}%`; }
        else if (n === 3) { near(A.ship.r).forEach(m => hitMon(m, ST.mag * A.ship.pow, ['water', 'fire'])); Fx.nova(G.px, G.py - 24, A.ship.r, ['water', 'fire']); G.shake = Math.max(G.shake, 10); t = '거북선이 돌격했다!'; }
        else if (n === 4) { G.awLamp = A.lamp.t; Fx.nova(G.px, G.py - 24, 120, ['fire', 'light']); t = `${A.lamp.t}초 동안 주는 피해 +${Math.round(A.lamp.dmg * 100)}% · 체력 회복`; }
        else if (n === 5) { if (G.pst) ['stun', 'silence', 'curse', 'fear', 'charm', 'slow', 'root'].forEach(k => { G.pst[k] = 0; }); const hh = Math.round(ST.hp * A.song.heal), mm = Math.round(ST.mp * A.song.mp); S.hp = Math.min(ST.hp, S.hp + hh); S.mp = Math.min(ST.mp, S.mp + mm); Fx.nova(G.px, G.py - 24, 110, ['water', 'light']); t = `가야금 소리! 체력 +${hh.toLocaleString()} · 마나 +${mm.toLocaleString()}`; }
        else if (n === 6) { const ms = near(A.tile.r); ms.forEach(m => { hitMon(m, ST.mag * A.tile.pow, ['earth']); if (!m.dead) { m.stun = Math.max(m.stun || 0, m.boss || m.def.boss ? A.tile.bossStun : A.tile.stun); m.cast = m.boss || m.def.boss ? m.cast : null; } }); Fx.nova(G.px, G.py - 24, A.tile.r, ['earth', 'fire']); t = ms.length ? `기왓장 비! ${ms.length}마리 기절` : '기왓장 비!'; }
        else if (n === 7) { G.awHide = A.hide.t; Fx.burst(G.px, G.py - 28, 24, Fx.pal('dark')); t = `${A.hide.t}초 동안 보이지 않는다 · 주는 피해 +${Math.round(A.hide.dmg * 100)}%`; }
        G.texts.push({ x: G.px, y: G.py - 86, text: `🔮 ${TG.K.orbName[n]}!`, color: o.col, t: 0, big: true }); say('🔮 ' + t, 2.2); G.flash = Math.max(G.flash || 0, 0.2);
      }
      function awTick(dt) {
        if (G.duel) { G.awShield = G.awLamp = G.awHide = 0; return; }
        if (G.awShield > 0) G.awShield -= dt; if (G.awHide > 0) G.awHide -= dt;
        if (G.awLamp > 0) { G.awLamp -= dt; if (!G.dead && S.hp < ST.hp) S.hp = Math.min(ST.hp, S.hp + ST.hp * AWv().lamp.heal * dt); }
      }
      function drawAwHud(c, now) {
        G.awBtns = null; if (!awOk() || G.dead) return; G.awBtns = [];
        const R = G.touch ? 12 : 14, gap = R * 2 + 5;   // v328 선생님 12/14: 조금 작게 (다른 화면과 겹침) c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let n = 1; n <= 7; n++) {
          const o = ORBS[n - 1], x = G.touch ? 22 + ((n - 1) % 2) * (gap) : W - 24, y = G.touch ? 150 + Math.floor((n - 1) / 2) * gap : 215 + (n - 1) * gap, cd = awLeft(n);
          G.awBtns.push({ x, y, r: R + 4, n });
          c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(x, y, R + 3, 0, Math.PI * 2); c.fill();
          const im = img79('orb' + n); if (im) c.drawImage(im, x - R, y - R, R * 2, R * 2); else { c.fillStyle = o.col; c.beginPath(); c.arc(x, y, R - 3, 0, Math.PI * 2); c.fill(); }
          if (cd > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / AWv().cd)); c.closePath(); c.fill(); c.font = '11px "Jua", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(String(Math.ceil(cd)), x, y); c.fillStyle = '#FFFFFF'; c.fillText(String(Math.ceil(cd)), x, y); }
          c.lineWidth = 2; c.strokeStyle = o.col; c.beginPath(); c.arc(x, y, R + 1, 0, Math.PI * 2); c.stroke();
          if (!G.touch) { c.font = '10px "Jua", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(String(n), x - R - 6, y); c.fillStyle = '#FFE45C'; c.fillText(String(n), x - R - 6, y); }
        }
        if (!G.touch) { c.font = '10px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.textAlign = 'right'; c.strokeText('Shift+번호', W - 52, 215 + 6 * gap); c.fillStyle = '#FFE45C'; c.fillText('Shift+번호', W - 52, 215 + 6 * gap); c.textAlign = 'center'; }
        const st = [G.awShield > 0 && `🛡 ${Math.ceil(G.awShield)}`, G.awLamp > 0 && `🏮 ${Math.ceil(G.awLamp)}`, G.awHide > 0 && `👤 ${Math.ceil(G.awHide)}`].filter(Boolean).join('  ');
        if (st) { const sx = G.touch ? 10 : W - 52, sy = G.touch ? 150 + 4 * gap : 215; c.textAlign = G.touch ? 'left' : 'right'; c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText(st, sx, sy); c.fillStyle = '#FFE45C'; c.fillText(st, sx, sy); }
        c.restore();
      }
      function tgOrbUse() {
        const M = G.map && G.map.M; if (M && M.tg === 'boss' && !G.dead && !G.room) { tgKingOrbAuto(); return; }   // v327
        if (!M || M.tg !== 'orb' || G.dead || G.room) return;
        if (G.tgOrbCd > 0) { say(`구슬이 아직 빛을 모으는 중이에요 (${Math.ceil(G.tgOrbCd)}초)`, 1.4); return; }
        const o = ORBS[M.orb - 1], b = tgBoss(), i = M.orb; let ok = false, t = '';
        if (i === 1) { if (b && b.tgDown > 0) { ok = true; b.tgSealed = true; b.tgDown = 0; b.inv2 = 0; t = '명부 봉인! 망령이 다시는 일어나지 못한다'; killMon(b); } else t = '망령이 쓰러졌을 때 써야 봉인돼요'; }
        else if (i === 2) { if (b && b.tgDoom) { ok = true; b.tgDoom = null; b.tgDoomIn = b.tgRage ? 14 : 22; b.tgStun = 6; t = '사방신 방패! 즉사기를 막았다 · 거인 6초 기절, 받는 피해 +30%'; } else t = '거인이 즉사기를 모을 때 써야 막아져요'; }
        else if (i === 3) { if (b && b.tgShell) { ok = true; b.tgShell = false; b.tgOpen = 10; b.tgRegrow = 10; t = '거북선 돌격! 껍데기가 깨졌다 · 10초 동안 피해 ×1.5'; Fx.nova(b.x, b.y - 80, 220, ['water', 'fire']); } else t = '껍데기가 없을 때는 쓸 필요가 없어요'; }
        else if (i === 4) { ok = true; G.tgLamp = 15; t = '세 등불! 15초 동안 어둠이 걷힌다 (그림자 피해 ×1.3)'; }
        else if (i === 5) { ok = true; if (G.pst) G.pst.silence = 0; if (b) b.tgBuff = 8; t = '가야금 소리! 침묵이 풀리고 8초 동안 피해 ×1.3'; }
        else if (i === 6) { const mins = G.mons.filter(q => q.tgMin && !q.dead); if (mins.length) { ok = true; G.tgMinStun = 3; mins.forEach(q => { q.stun = 3; hitMon(q, Math.max(ST.atk, ST.mag) * 3, ['earth']); Fx.nova(q.x, q.y - 20, 50, ['earth', 'fire']); }); t = '기왓장 비! 졸개가 3초 기절 · 그동안 왕에게 피해가 그대로'; } else t = '졸개가 없을 때는 쓸 필요가 없어요'; }
        else if (i === 7) { ok = true; G.tgHide = 4; t = '그림자 숨기! 4초 동안 눈에 보이지 않는다 · 뒤로 돌아가 치세요 (×3)'; }
        G.tgOrbCd = ok ? TG.orbCd : 3;
        if (ok) { G.title = { t: 0, text: `🔮 ${o.name}`, sub: t }; G.flash = 0.35; Fx.nova(G.px, G.py - 30, 140, ['light', 'light']); } else say('🔮 ' + t, 2.6);
      }
      function tgTick2(dt) {
        if (G.tgOrbCd > 0) G.tgOrbCd -= dt; if (G.tgLamp > 0) G.tgLamp -= dt; if (G.tgHide > 0) G.tgHide -= dt; if (G.tgMinStun > 0) G.tgMinStun -= dt;
        if (G.tgFall && (G.tgFall.t += dt) > 2.2) G.tgFall = null;
        if (G.tgK) tgKingTimers(dt);   // v327
      }
      // 보스 둘레 그림 (껍데기 · 즉사기 방향 · 봉인 원 · 등불 · 정예 무늬 · 쓰러지는 그림)
      function tgProps2(list, now) {
        const M = G.map.M; if (M.tg !== 'orb' && M.tg !== 'boss') return; const t = now / 1000, b = M.tg === 'boss' ? null : tgBoss();
        if (M.tg === 'boss') tgKingDraw(list, now);   // v327
        G.mons.forEach(m => { if (m.tgElite && !m.dead) list.push({ y: m.y - 1, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#FFD23F'; c.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5); c.lineWidth = 3; c.beginPath(); c.ellipse(m.x, m.y, 26, 10, 0, 0, Math.PI * 2); c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + t; c.beginPath(); c.moveTo(m.x + Math.cos(a) * 20, m.y + Math.sin(a) * 7); c.lineTo(m.x + Math.cos(a) * 26, m.y + Math.sin(a) * 10); c.stroke(); } c.restore(); } }); });
        if (M.orb === 4) tgLamps().forEach(([x, y], k) => list.push({ y, drp: c => { const on = G.tgLamp > 0; c.save(); c.fillStyle = '#3A2A1A'; c.fillRect(x - 4, y - 70, 8, 70); c.fillStyle = on ? '#FFB050' : '#4A3A2A'; c.strokeStyle = '#1D2340'; c.lineWidth = 3; rr(c, x - 16, y - 100, 32, 34, 8); c.fill(); c.stroke();
          if (on) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 84, 90 + 8 * Math.sin(t * 7 + k), '#FFB050', 0.55); } c.restore(); } }));
        if (G.tgFall) { const F = G.tgFall, im = img79(F.im); if (im) list.push({ y: F.y, drp: c => { const h = 300, w = h * im.naturalWidth / im.naturalHeight; c.save(); c.globalAlpha = Math.max(0, 1 - F.t / 2.2); c.drawImage(im, F.x - w / 2, F.y - h + F.t * 20, w, h); c.restore(); } }); }
        (M.tg === 'boss' ? tgShadows() : b ? [b] : []).forEach(b => { const i = b.def.tgBoss;   // v327 요괴왕 방 = 그림자마다
        if (i === 3 && b.tgShell) list.push({ y: b.y + 2, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#9AE6FF'; c.lineWidth = 6; c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 3); c.beginPath(); c.ellipse(b.x, b.y - 150, 170, 175, 0, 0, Math.PI * 2); c.stroke(); Fx.drawGlow(c, b.x, b.y - 150, 190, '#5AB8F5', 0.18); c.restore(); } });
        if (i === 1 && b.tgDown > 0) list.push({ y: b.y + 3, drp: c => { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#B36BFF'; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y - 20, 120, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (b.tgDown / 3)); c.stroke(); c.restore();
          c.save(); c.font = '20px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.fillStyle = '#E0C0FF'; const s = `🔮 봉인! ${b.tgDown.toFixed(1)}초`; c.strokeText(s, b.x, b.y - 330); c.fillText(s, b.x, b.y - 330); c.restore(); } });
        if (i === 2 && b.tgDoom) { const J = b.tgDoom, dv = [[1, 0], [-1, 0], [0, 1], [0, -1]][J.dir]; list.push({ y: G.py + 4, drp: c => { const k = Math.min(1, J.t / 5); c.save(); c.globalAlpha = 0.25 + 0.35 * k; c.fillStyle = '#FF4A3A';
          const cx = G.px + dv[0] * 300, cy = G.py + dv[1] * 200; c.beginPath(); c.arc(G.px, G.py, 120 + 120 * k, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.fillStyle = '#FFE45C'; const s = `${'동서남북'[J.dir]}쪽 즉사기 ${(5 - J.t).toFixed(1)}초 · 황금 구슬!`; c.strokeText(s, cx, cy); c.fillText(s, cx, cy); c.restore(); } }); }
        if (i === 7 && G.tgHide > 0) list.push({ y: b.y + 2, drp: c => { c.save(); c.font = '18px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.fillStyle = '#DDE6F5'; c.strokeText('?? 어디 갔지…', b.x, b.y - 330); c.fillText('?? 어디 갔지…', b.x, b.y - 330); const bx = b.x - (b.tgFace || 1) * 120; c.fillStyle = '#FFE45C'; c.strokeText('⬇ 여기서 치면 ×3', bx, b.y - 40); c.fillText('⬇ 여기서 치면 ×3', bx, b.y - 40); c.restore(); } });
        });
      }
      // 꺼진 등불의 성: 어둠 (나 둘레만 조금 · 등불이 켜지면 밝음)
      function tgMood(c, now, cx, cy) {
        const M = G.map.M; if (M.tg !== 'orb' || M.orb !== 4 || tgB()[4]) return;
        const cv = G._tgDk || (G._tgDk = document.createElement('canvas')); if (cv.width !== W) { cv.width = W; cv.height = H; } const d = cv.getContext('2d');
        d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H); d.fillStyle = G.tgLamp > 0 ? 'rgba(6,4,20,.35)' : 'rgba(6,4,20,.9)'; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r) => { const g = d.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill(); };
        hole(G.px - cx, G.py - 30 - cy, 150); if (G.tgLamp > 0) tgLamps().forEach(([x, y]) => hole(x - cx, y - 84 - cy, 320));
        c.drawImage(cv, 0, 0);
      }
      // 화면: 구슬 버튼 (PC 오른쪽 아래 · 휴대폰 아래 가운데) + 보스 장치 알림
      function drawTgHud(c, now) {
        G.tgBtn = null; const M = G.map.M; if (M.tg !== 'orb') return;
        const o = ORBS[M.orb - 1], R = 34, x = G.touch ? 96 : W - 70, y = G.touch ? 296 : H - 150, cd = G.tgOrbCd || 0, hint = cd <= 0 && tgHint(), p = 0.5 + 0.5 * Math.sin(now / 160);
        G.tgBtn = { x, y, r: R + 6 };
        c.save(); if (hint) { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y, R * 2.6, o.col, 0.35 + 0.35 * p); c.globalCompositeOperation = 'source-over'; }
        c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(x, y, R + 4, 0, Math.PI * 2); c.fill();
        const im = img79('orb' + M.orb); if (im) c.drawImage(im, x - R, y - R, R * 2, R * 2); else { c.fillStyle = o.col; c.beginPath(); c.arc(x, y, R - 4, 0, Math.PI * 2); c.fill(); }
        if (cd > 0) { c.fillStyle = 'rgba(10,14,36,.7)'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / TG.orbCd)); c.closePath(); c.fill(); c.font = '20px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; c.strokeText(String(Math.ceil(cd)), x, y); c.fillStyle = '#FFFFFF'; c.fillText(String(Math.ceil(cd)), x, y); }
        c.lineWidth = 3; c.strokeStyle = hint ? '#FFFFFF' : o.col; c.beginPath(); c.arc(x, y, R + 2, 0, Math.PI * 2); c.stroke();
        c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#0A0E24'; const lb = (G.touch ? '' : 'G · ') + o.name; c.strokeText(lb, x, y - R - 14); c.fillStyle = o.col; c.fillText(lb, x, y - R - 14);
        const b = tgBoss(); if (b) { const i = b.def.tgBoss, st = i === 1 ? (b.tgDown > 0 ? '쓰러짐! 지금 봉인' : '받는 피해 −40% · 쓰러지면 3초 안에 봉인') : i === 2 ? (b.tgStun > 0 ? `기절 ${Math.ceil(b.tgStun)}초 · 피해 ×1.3` : b.tgDoom ? '즉사기 모으는 중! 방패' : `받는 피해 −50% · 즉사기까지 ${Math.ceil(b.tgDoomIn)}초`) : i === 3 ? (b.tgShell ? '껍데기 · 피해 0' : b.tgOpen > 0 ? `껍데기 깨짐 ${Math.ceil(b.tgOpen)}초 · ×1.5` : '껍데기가 다시 자라는 중') : i === 4 ? (G.tgLamp > 0 ? `등불 ${Math.ceil(G.tgLamp)}초 · ×1.3` : '어둠 · 피해 0') : i === 5 ? (b.tgBuff > 0 ? `가야금 ${Math.ceil(b.tgBuff)}초 · ×1.3` : `받는 피해 −40% · 침묵까지 ${Math.ceil(Math.max(0, b.tgHushIn))}초`) : i === 6 ? (G.tgMinStun > 0 ? `졸개 기절 ${Math.ceil(G.tgMinStun)}초 · 피해 그대로` : `졸개 ${G.mons.filter(q => q.tgMin && !q.dead).length}마리 · 곁에 있으면 −90%`) : (G.tgHide > 0 ? `숨음 ${G.tgHide.toFixed(1)}초 · 뒤에서 ×3` : '보는 동안 피해 0');
          const s = `${b.def.name}${b.tgRage ? ' (분노)' : ''} · ${st}`; c.font = '15px "Jua", "Malgun Gothic", sans-serif'; const tw = c.measureText(s).width + 28; c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, W / 2 - tw / 2, 74, tw, 28, 10); c.fill(); c.strokeStyle = b.def.light; c.lineWidth = 2; rr(c, W / 2 - tw / 2, 74, tw, 28, 10); c.stroke(); c.fillStyle = '#FFF4D0'; c.fillText(s, W / 2, 89); }
        c.restore();
      }
      function orbSync(loud) {
        if (!S || !drOpen()) return; const A = S.orbAt || (S.orbAt = {}); let nw = [];
        ORBS.forEach(o => { if (!A[o.n] && o.has()) { A[o.n] = Date.now(); nw.push(o); } });
        if (nw.length && loud !== false) setTimeout(() => say('🔮 ' + nw.map(o => `${o.n}번째 구슬(${o.name})`).join(' · ') + '을(를) 얻었어요! 메뉴 → 구슬에서 볼 수 있어요', 6), 1200);
      }
      function orbHtml() {
        const A = S.orbAt || {}, n = ORBS.filter(o => A[o.n]).length, dt = t => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
        return `<p style="text-align:center;margin:4px 0 12px;color:#FFE45C">모은 구슬 <b>${n}</b> / 7 · 일곱 구슬을 모두 모으면 「시간을 삼킨 요괴왕」에게 갈 수 있어요</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">${ORBS.map(o => { const got = !!A[o.n];
            return `<div style="border:2px solid ${got ? o.col : '#2A3A6A'};border-radius:12px;padding:10px;text-align:center;background:${got ? 'linear-gradient(180deg,rgba(255,255,255,.10),rgba(0,0,0,.2))' : 'rgba(10,14,36,.6)'}">
              <img src="games/action/rpg/img/v79/orb${o.n}.png?v=301" alt="" style="width:72px;height:72px;${got ? 'filter:drop-shadow(0 0 10px ' + o.col + ')' : 'filter:brightness(.18) sepia(1) hue-rotate(190deg);opacity:.8'}">
              <div style="font-size:15px;color:${got ? o.col : '#9AE6FF'}"><b>${o.n}. ${got ? o.name : '???'}</b></div>
              <small style="display:block;color:#FFF4D0">${o.where}</small><small style="display:block;color:#BDE8FF">${got ? o.who + ' · ' + dt(A[o.n]) : o.n === 7 && !bsOpen() ? '추후 업데이트' : '아직 얻지 못했어요'}</small></div>`; }).join('')}</div>`;
      }
      function jjBlock(to) {
        const T = MAPBY[to]; if (!T || !T.jj) return '';
        if (!jjAdm()) return '진주성 던전은 12월 4일(금) 오후 1시에 열려요';
        if (T.jj === 'shrine' && !S.jjg[T.ji]) return `${JJ.gens[T.ji].name}을(를) 이겨야 ${JJ.ARM[T.ji].shrine.split(' · ')[0]}에 들어갈 수 있어요`;
        return '';
      }
      function jjSoulTalk(n) {
        const i = n.ai, A = JJ.ARM[i];
        if (S.jjl[i]) { n.say = `${A.clock} 등불의 ${A.colName} 불이 그대를 지켜 줄 것이오.`; n.sayT = 3; return; }
        const lit = () => {
          if (S.jjl[i]) return; S.jjl[i] = 1; save(true); const c = jjLit();
          G.title = { t: 0, text: `${A.clock} 등불에 ${A.colName} 불이 켜졌다!`, sub: c === 3 ? '등불 셋이 모두 켜졌다! 촉석루 앞 마당 한가운데에 블랙홀이 열렸어요' : `켜진 등불 ${c}/3 · 촉석루 앞 마당으로 돌아가 보세요` };
          G.flash = 0.45; Fx.burst(n.x, n.y - 50, 40, Fx.pal(i === 0 ? 'wind' : i === 1 ? 'water' : 'fire'), { min: 60, max: 200, shape: 'star', lmin: 0.5, lmax: 1.1 }); };
        if ((D.MOVIES || []).some(m => m.id === 'jj_shrine' + i)) { G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null; playMovie('jj_shrine' + i, { first: true, once: true }).then(() => { G.paused = false; lit(); }); return; }   // v333 황진·논개 사당도 영상 (영상이 있으면 영상 · 없으면 웹툰)   // v282 선생님 12/4: 김시민 사당 = 웹툰 → 애니메이션 (처음 한 번만 · 다시 보기는 '영상' 메뉴)
        showToon(jjCuts(i), { title: `🏯 ${A.shrine}`, go: `🔥 ${A.colName} 불 받기`, done: lit });
      }
      function jjHole(map) {   // 블랙홀 가운데 = 마당 한가운데
        if (jjLit() < 3 || G.dead) return false;
        const hx = (map.w >> 1) * TS, hy = (map.h >> 1) * TS;
        if (Math.hypot(G.px - hx, (G.py - hy) / 0.62) < 70) { G.flash = 0.6; enter(JJ.bossMap, { from: JJ.hub }); return true; }
        if (Math.hypot(G.px - hx, G.py - hy) < 160 && Math.random() < 0.3) Fx.emit({ x: G.px + rand(-14, 14), y: G.py - rand(0, 40), vx: (hx - G.px) * 1.2, vy: (hy - G.py) * 1.2, life: 0.5, size: 2.5, color: pick(['#B07AFF', '#3CE8D8', '#FFFFFF']), g: 0 });
        return false;
      }
      function jjKill(m) {
        const d = m.def;
        if (d.jjGen != null) { const i = d.jjGen; if (!S.jjg[i]) { S.jjg[i] = 1; G.title = { t: 0, text: `${d.name}을(를) 이겼다!`, sub: `${JJ.ARM[i].shrine.split(' · ')[0]}의 문이 열렸다 · 안쪽으로 가서 ${JJ.ARM[i].hero}의 넋을 만나세요` }; G.flash = 0.45; save(true); } return; }
        if (!d.jjBoss) return;
        /* v262 선생님 12/1: 진주성의 무한 갑옷 100% → 10% · 촉석루 의병(전설 세트, 부위 무작위) 30% · 나머지 60% 는 없음 (가방이 가득 차면 창고로) */
        const US = D.SETS.ui, roll = Math.random(); let gid = null, jjNm = '';
        if (roll < US.spDrop) {
          const u = newUid(), base = ITEMS.arJJ, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0])).slice(0, 2);
          S.gear[u] = { b: 'arJJ', en: 0, q: rollQ(), op: [['undy', 2]].concat(good.map(q => [q, OPTS[q].max]), rest) };
          gid = regGear(u, S.gear[u]); jjNm = '진주성의 무한 갑옷';
        } else if (roll < US.spDrop + US.drop) { gid = makeSetGear('ui'); jjNm = gid ? ITEMS[gid].name.replace(/^\+\d+ /, '') : ''; }
        const got = gid ? addItem(gid, 1) : false;
        if (gid && !got) S.store.push({ id: gid, n: 1 });   // v224 가방이 가득 차면 창고로 (보상이 사라지지 않게 · 창고가 차 있어도 넣음)
        S.jjg = [0, 0, 0]; S.jjl = [0, 0, 0]; S.jjWin = (S.jjWin || 0) + 1; if (!S.jjAt) { S.jjAt = Date.now(); setTimeout(() => say('🏅 타이틀 「진주성 던전을 토벌한 자」를 얻었어요! (스탯 창에서 고를 수 있어요)', 6), 7000); setTimeout(() => { if (Hub.extraTop) Hub.extraTop(GAME, 'jj').then(t => { G.jjFirst = t ? t.user_id : ''; if (net) net.retrack(); }).catch(() => {}); }, 6000); }
        const jT = bossTimeRec('jj');   // v279 선생님 12/4: 진주성 던전 최단 기록 (보스 방 영상이 끝난 때부터 우키타를 이길 때까지)
        G.title = { t: 0, text: '우키타 히데이에를 이겼다!', sub: jT + (!gid ? '이번에는 장비가 나오지 않았어요 (무한 갑옷 10% · 의병 세트 30%)' : got ? jjNm + '을(를) 얻었다!' : '가방이 가득 차서 ' + jjNm + '을(를) 창고에 넣었어요 (마을 창고에서 꺼내세요)') }; G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py);
        save(true); setTimeout(() => submitRank(0, true), 800);
        /* v268 선생님 12/1: 승리 웹툰(세 넋 말풍선) → 애니메이션 13초 (자막) · 그 뒤 '역사 이야기' 한 장은 그대로 · 무한 갑옷이 10% 라 논개 대사 바꿈 */
        setTimeout(() => { if (!(G.map && G.map.M.jj === 'boss')) return; G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null; playMovie('jj_win', { first: true, once: true }).then(() => { G.paused = false; if (G.map && G.map.M.jj === 'boss' && toonEl) showToon([
          { kind: 'nar2', bg: 'jj_shrine1.png?v=224', col: '#FFD23F', small: '역사 이야기', big: '그 뒤의 우키타 히데이에', text: '실제 우키타 히데이에는 1600년 세키가하라 전투에서 지고 <b>하치조지마</b> 섬으로 유배되어, 50년 가까이 섬을 떠나지 못하고 84세에 세상을 떠났다.', wait: 4200 }
        ], { title: '🏯 진주성을 되찾았다!', go: '확인', auto: 6000, done: () => { if (G.map && G.map.M.jj === 'boss') { enter(JJ.entry, { from: JJ.home }); say('진주성 던전이 처음으로 돌아갔어요. 왜장 셋을 다시 이기고 등불을 켜면 또 도전할 수 있어요', 5); } } }); }); }, 3500);
      }
      // ── 즉사기 ──
      const jjRocks = () => { const map = G.map, cx = map.w >> 1, cy = map.h >> 1; return JJ.BOSS_ROCK.map(([dx, dy]) => ({ x: (cx + dx) * TS, y: (cy + dy) * TS, r: 44 })); };
      function jjDoomStart(m, k) {
        const map = G.map, cx = (map.w >> 1) * TS, cy = (map.h >> 1) * TS;
        m.cast = null; m.slam = null; G.bfx = G.bfx.filter(f => f.m !== m);
        const J = m.jd = { k, t: 0 };
        if (k === 'wall') {
          Fx.burst(m.x, m.y - 60, 30, Fx.pal('dark'), { min: 60, max: 180 }); m.x = cx; m.y = cy + 20; Fx.burst(m.x, m.y - 60, 40, Fx.pal('dark'), { min: 60, max: 220, shape: 'star' });
          G.title = { t: 0, text: '진주성 총공격!', sub: '4초 안에 바위 뒤에 숨어라! (우키타 - 바위 - 나 일직선)' };
        } else {
          const c = Math.floor(Math.random() * 3); J.c = c; J.rings = [];
          const R0 = 64, ok = (x, y) => canStand(map, x, y) && Math.abs(x - cx) < 14 * TS && Math.abs(y - cy) < 9 * TS && Math.hypot(x - m.x, y - m.y) > 150 && J.rings.every(q => Math.hypot(q.x - x, q.y - y) > 170);
          const put = (cc, near) => { for (let i = 0; i < 80; i++) { const x = near ? G.px + Math.cos(i * 2.4) * rand(130, 300) : cx + rand(-13, 13) * TS, y = near ? G.py + Math.sin(i * 2.4) * rand(90, 220) : cy + rand(-8, 8) * TS; if (ok(x, y)) { J.rings.push({ x, y, c: cc, r: R0 }); return; } } };
          put(c, true); put(c, false); [0, 1, 2].filter(q => q !== c).forEach(q => { put(q, false); put(q, false); });
          const RC = JJ.RINGS[c]; G.title = { t: 0, text: '세 깃발 군령!', sub: `머리 위 링과 같은 「${RC.ch}」 링 안으로! (${RC.hero}의 불)` };
        }
        G.shake = 10; G.flash = 0.3; float(m.x, m.y - m.spr.h - 40, k === 'wall' ? '진주성 총공격!' : '세 깃발 군령!', '#FFD23F', true);
      }
      function jjDoomTick(m, dt) {
        if (!m.jjQ) m.jjQ = JJ.DOOM.slice();
        if (!m.jd) { if (m.jjQ.length && m.hp <= m.max * m.jjQ[0].at) { jjDoomStart(m, m.jjQ.shift().k); return true; } return false; }
        const J = m.jd; J.t += dt; m.cast = null; m.slam = null; m.face = G.px < m.x ? -1 : 1;
        if (Math.random() < 0.5) Fx.emit({ x: m.x + rand(-60, 60), y: m.y - rand(0, 140), vx: rand(-20, 20), vy: rand(-80, -20), g: -10, life: 0.8, size: 3, color: J.k === 'wall' ? pick(['#FF4A3A', '#FFD23F']) : JJ.RINGS[J.c].col });
        if (J.t < JJ.castTime) return true;
        const px = G.px, py = G.py - 16, bx = m.x, by = m.y - 30;
        let safe;
        if (J.k === 'wall') safe = jjRocks().some(r => { const vx = px - bx, vy = py - by, L2 = vx * vx + vy * vy || 1, t = clamp(((r.x - bx) * vx + (r.y - by) * vy) / L2, 0, 1); return Math.hypot(bx + vx * t - r.x, by + vy * t - r.y) < r.r && t < 0.97; });
        else safe = J.rings.some(q => q.c === J.c && Math.hypot(G.px - q.x, (G.py - q.y) / 0.62) < q.r);
        m.jd = null; m.skCd = 1.4; G.flash = 0.8; G.shake = 18;
        Fx.nova(bx, by, 520, J.k === 'wall' ? ['fire', 'dark'] : [['fire', 'wind', 'water'][J.c], 'light']);
        if (G.dead) return true;
        if (safe) { float(G.px, G.py - 90, '피했다!', '#9AF0B0', true); }
        else if (godOn()) float(G.px, G.py - 90, '즉사기! (무적 아이디라 버팀)', '#FF4A3A', true);
        else { G.inv = 0; S.hp = 0; G.texts.push({ x: G.px, y: G.py - 70, text: '즉사!', color: '#FF4A3A', t: 0, big: true }); die(); }
        return true;
      }
      // ── 그리기 ──
      function jjGlows(map, cx, cy, now) {
        const k = map.M.jj, mx = map.w >> 1, my = map.h >> 1;
        if (k === 'hub') { JJ.ARM.forEach((A, i) => { if (!S.jjl[i]) return; const [dx, dy] = JJ.HUB_LAMP[A.dir]; glowLights.push({ x: (mx + dx + 0.5) * TS - cx, y: (my + dy + 1) * TS - 100 - cy, r: 150 + 10 * Math.sin(now / 200 + i), col: A.col, a: 0.95 }); });
          if (jjLit() === 3) glowLights.push({ x: mx * TS - cx, y: my * TS - cy, r: 200, col: '#B07AFF', a: 0.9 }); }
        if (k === 'shrine') glowLights.push({ x: mx * TS - cx, y: 13.6 * TS - 50 - cy, r: 150, col: JJ.ARM[map.M.ji].col, a: 0.85 });
        if (k === 'boss') { G.mons.forEach(m => { if (m.jd && !m.dead) glowLights.push({ x: m.x - cx, y: m.y - 60 - cy, r: 260, col: m.jd.k === 'wall' ? '#FF4A3A' : JJ.RINGS[m.jd.c].col, a: 0.9 }); });
          G.mons.forEach(m => { if (m.jd && m.jd.rings) m.jd.rings.forEach(q => glowLights.push({ x: q.x - cx, y: q.y - cy, r: 90, col: JJ.RINGS[q.c].col, a: 0.7 })); }); }
      }
      function drawJjGround(c, now) {
        const th = G.map.jjTheme;   // v224 꾸미기: 벚꽃잎 · 민들레 홀씨 · 나비
        if (th === 'cherry' && Math.random() < 0.3) Fx.emit({ x: G.px + rand(-520, 520), y: G.py - rand(240, 320), vx: rand(10, 45), vy: rand(30, 60), g: 4, life: 5, size: rand(2.5, 4), color: pick(['#FFC6DD', '#FFB3D1', '#FFFFFF', '#FF9CC4']) });
        if (th === 'dandelion' && Math.random() < 0.15) Fx.emit({ x: G.px + rand(-520, 520), y: G.py + rand(-260, 260), vx: rand(15, 35), vy: rand(-20, -5), g: -2, life: 4, size: 2.5, color: '#FFFFFF' });
        if ((th === 'dandelion' || th === 'mix') && Math.random() < 0.05) Fx.emit({ x: G.px + rand(-480, 480), y: G.py + rand(-240, 240), vx: rand(-25, 25), vy: rand(-25, 10), g: 0, life: 2.5, size: 4, color: pick(['#FFE45C', '#FF8AB0', '#9AE6FF', '#FFFFFF']) });
        G.mons.forEach(m => {
          const J = m.jd; if (!J || m.dead) return; const k = Math.min(1, J.t / JJ.castTime), pulse = 0.5 + 0.5 * Math.sin(now / 120);
          c.save();
          if (J.k === 'ring') J.rings.forEach(q => {
            const RC = JJ.RINGS[q.c], hit = q.c === J.c;
            c.fillStyle = RC.col; c.globalAlpha = 0.22 + (hit ? 0.12 * pulse : 0); c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * 0.62, 0, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 0.95; c.lineWidth = 5; c.strokeStyle = RC.col; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * 0.62, 0, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 2; c.strokeStyle = '#FFFFFF'; c.beginPath(); c.ellipse(q.x, q.y, q.r - 7, (q.r - 7) * 0.62, 0, 0, Math.PI * 2); c.stroke();
            c.font = '30px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.strokeText(RC.ch, q.x, q.y); c.fillStyle = '#FFFFFF'; c.fillText(RC.ch, q.x, q.y);
          });
          else {
            const bx = m.x, by = m.y - 30;
            c.globalAlpha = 0.16 + 0.1 * pulse; c.fillStyle = '#FF3A2A'; c.fillRect(0, 0, G.map.w * TS, G.map.h * TS);   // 성 전체가 붉게
            c.globalAlpha = 0.42; c.fillStyle = '#3DDC84';
            jjRocks().forEach(r => { const a = Math.atan2(r.y - by, r.x - bx), d = Math.hypot(r.x - bx, r.y - by), s = Math.asin(Math.min(1, (r.r - 6) / d)), L = 1400;
              c.beginPath(); c.moveTo(r.x + Math.cos(a + Math.PI / 2) * (r.r - 6), r.y + Math.sin(a + Math.PI / 2) * (r.r - 6)); c.lineTo(bx + Math.cos(a + s) * L, by + Math.sin(a + s) * L); c.lineTo(bx + Math.cos(a - s) * L, by + Math.sin(a - s) * L); c.lineTo(r.x + Math.cos(a - Math.PI / 2) * (r.r - 6), r.y + Math.sin(a - Math.PI / 2) * (r.r - 6)); c.closePath(); c.fill(); });
            c.globalAlpha = 0.8; c.strokeStyle = '#FF4A3A'; c.lineWidth = 4; c.beginPath(); c.arc(bx, by + 30, 40 + 480 * k, 0, Math.PI * 2); c.stroke();
          }
          c.restore();
        });
      }
      function drawJjTop(c, now) {
        G.mons.forEach(m => {
          const J = m.jd; if (!J || m.dead) return;
          const top = m.y - (m.spr ? m.spr.h : 300) - 60 + Math.sin(now / 200) * 6;
          c.save();
          if (J.k === 'ring') { const RC = JJ.RINGS[J.c];
            c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, m.x, top, 90, RC.col, 0.6); c.globalCompositeOperation = 'source-over';
            c.lineWidth = 12; c.strokeStyle = '#1D2340'; c.beginPath(); c.ellipse(m.x, top, 62, 30, 0, 0, Math.PI * 2); c.stroke();
            c.lineWidth = 8; c.strokeStyle = RC.col; c.beginPath(); c.ellipse(m.x, top, 62, 30, 0, 0, Math.PI * 2); c.stroke();
            c.font = '34px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#1D2340'; c.strokeText(RC.ch, m.x, top - 46); c.fillStyle = RC.col; c.fillText(RC.ch, m.x, top - 46);
          } else { c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, m.x, m.y - 120, 160 + 60 * (J.t / JJ.castTime), '#FF4A3A', 0.5 + 0.3 * Math.sin(now / 90)); }
          c.restore();
        });
      }
      function drawJjHud(c, now) {
        const m = G.mons.find(q => q.jd && !q.dead); if (!m) return; const J = m.jd, left = Math.max(0, JJ.castTime - J.t), n = Math.ceil(left);
        const col = J.k === 'wall' ? '#FF4A3A' : JJ.RINGS[J.c].col, msg = J.k === 'wall' ? '바위 뒤에 숨어라!' : `「${JJ.RINGS[J.c].ch}」 링 안으로!`;
        c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(14,18,44,.78)'; rr(c, W / 2 - 170, 64, 340, 84, 12); c.fill(); c.strokeStyle = col; c.lineWidth = 3; rr(c, W / 2 - 170, 64, 340, 84, 12); c.stroke();
        const pop = 1 + 0.25 * (1 - (left - Math.floor(left)));
        c.font = Math.round(44 * pop) + 'px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 6; c.strokeStyle = '#1D2340'; c.strokeText(String(n), W / 2 - 120, 106); c.fillStyle = '#FFD23F'; c.fillText(String(n), W / 2 - 120, 106);
        c.font = '22px "Jua", "Malgun Gothic", sans-serif'; c.strokeText(msg, W / 2 + 26, 96); c.fillStyle = col; c.fillText(msg, W / 2 + 26, 96);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFFFFF'; c.fillText(J.k === 'wall' ? '진주성 총공격 · 즉사기' : '세 깃발 군령 · 즉사기', W / 2 + 26, 124);
        c.restore();
      }
      function drawJjSoul(c, n, now) {
        const A = JJ.ARM[n.ai], im = img79(n.def.img), bob = Math.sin(now / 520 + n.ai) * 6, H0 = n.def.h || 104;
        c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, n.x, n.y - H0 * 0.5 + bob, 90 + 8 * Math.sin(now / 300), A.col, 0.55); c.restore();
        c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(n.x, n.y, 26, 6, 0, 0, Math.PI * 2); c.fill();
        let top = n.y - H0;
        if (im) { const h = H0, w = Math.round(im.naturalWidth * h / im.naturalHeight), y = Math.round(n.y - h - 8 + bob); c.save(); c.globalAlpha = 0.92; c.drawImage(im, n.x - w / 2, y, w, h); c.restore(); top = y; }
        if (Math.random() < 0.3) Fx.emit({ x: n.x + rand(-26, 26), y: n.y - rand(10, H0), vx: rand(-8, 8), vy: rand(-40, -15), g: -6, life: 1.0, size: 2.5, color: A.col });
        npcTags(c, n, top, now);
      }
      // v227 꾸미기 그림 미리 줄여 두기 (300px 그림을 매 장면 줄여 그리면 느림 → 8px 단위 크기·좌우 뒤집기별로 한 번만 만들어 둠)
      const DECO_C = new Map();
      function decoBmp(name, im, dw, flip) {
        const W = Math.max(8, Math.round(dw / 8) * 8), H = Math.round(W * im.height / im.width), k = name + '|' + W + '|' + (flip ? 1 : 0);
        let cv = DECO_C.get(k); if (cv) return cv;
        if (DECO_C.size > 300) DECO_C.clear();
        cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        if (flip) { x.translate(W, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, W, H); DECO_C.set(k, cv); return cv;
      }
      function drawJjObj(c, o, now) {
        const cx = o.x + o.img.width / 2, by = o.sy;
        if (o.jjGate) {   // 진주 12시 · 진주성 던전 입구
          const im = img79('jj_gate');
          if (im) { const w = 340, h = w * im.height / im.width; c.drawImage(im, cx - w / 2, o.y + o.img.height - h + 4, w, h); }   // v229 정면 성문 (Gemini) 크게
          else { c.fillStyle = '#3A2A1E'; c.fillRect(cx - 90, o.y + 60, 180, 100); c.fillStyle = '#120C18'; c.beginPath(); c.ellipse(cx, o.y + 160, 50, 70, 0, Math.PI, 0); c.fill(); }
          c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText('🏯 진주성 던전', cx, o.y + o.img.height + 18); c.fillStyle = '#FFD23F'; c.fillText('🏯 진주성 던전', cx, o.y + o.img.height + 18);
          return;
        }
        if (o.jj === 'deco') {   // v224 꾸미기 나무·꽃·연꽃
          const im = img79(o.im); if (!im) return;
          if (o.pond) { c.drawImage(im, o.x, o.y, o.pw, o.ph); return; }
          const bm = decoBmp(o.im, im, o.dw, o.flip), w = bm.width, h = bm.height, sway = o.flat || o.still ? 0 : Math.sin(now / 1400 + o.bx * 0.01) * 0.018;   // v227 렉 줄이기: 미리 줄여 둔 그림(크기 그대로 찍기)
          if (!o.flat && !o.noSh) { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(o.bx, o.by - 2, w * 0.3, w * 0.08, 0, 0, Math.PI * 2); c.fill(); }
          if (!sway) { c.drawImage(bm, Math.round(o.bx - w / 2), Math.round(o.by - h + 4)); if (o.drFire) drFireFx(c, o.bx, o.by - h * 0.62, w * 0.7, now); return; }   // v306 불타는 나무
          c.save(); c.translate(o.bx, o.by); c.transform(1, 0, sway, 1, 0, 0); c.drawImage(bm, -w / 2, -h + 4); c.restore();
          return;
        }
        if (o.jj === 'lamp') {
          const A = JJ.ARM[o.ai], lit = !!S.jjl[o.ai], im = img79('jj_lamp'), w = 84, h = im ? w * im.height / im.width : 140, x = cx - w / 2, y = by - h + 6;
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(cx, by, 30, 8, 0, 0, Math.PI * 2); c.fill();
          if (im) c.drawImage(im, x, y, w, h); else { c.fillStyle = '#8C8776'; c.fillRect(cx - 10, by - 90, 20, 90); c.fillRect(cx - 28, by - 120, 56, 34); c.fillStyle = '#5E5A4C'; c.fillRect(cx - 34, by - 130, 68, 12); }
          const fy = y + h * 0.36, fl = 0.85 + 0.15 * Math.sin(now / 90 + o.ai * 2);
          c.save(); c.globalCompositeOperation = 'lighter';
          if (lit) { Fx.drawGlow(c, cx, fy, 70 * fl, A.col, 0.85); Fx.drawGlow(c, cx, fy, 26 * fl, '#FFFFFF', 0.7); if (Math.random() < 0.35) Fx.emit({ x: cx + rand(-8, 8), y: fy, vx: rand(-10, 10), vy: rand(-60, -30), g: -10, life: 0.7, size: 3, color: A.col }); }
          else Fx.drawGlow(c, cx, fy, 16, '#555566', 0.25);
          c.restore();
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#1D2340';
          const lb = `${A.clock} · ${A.hero} ${lit ? '🔥' : '(꺼짐)'}`; c.strokeText(lb, cx, by + 14); c.fillStyle = lit ? A.col : '#FFFFFF'; c.fillText(lb, cx, by + 14);
          return;
        }
        if (o.jj === 'hole') {   // v224 더 크고 화려하게: 빛기둥 · 겹 고리 · 번개 · 도는 별
          if (jjLit() < 3) { c.save(); c.globalAlpha = 0.35; c.strokeStyle = '#B07AFF'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.ellipse(cx, by + 40, 90, 44, 0, 0, Math.PI * 2); c.stroke(); c.restore(); return; }
          const hy = (G.map.h >> 1) * TS, im = img79('jj_hole'), t = now / 1000, s2 = 1 + 0.07 * Math.sin(t * 2.2), R = 175 * s2;
          c.save(); c.globalCompositeOperation = 'lighter';
          const beam = c.createLinearGradient(0, hy - 520, 0, hy); beam.addColorStop(0, 'rgba(176,122,255,0)'); beam.addColorStop(1, 'rgba(176,122,255,.55)'); c.fillStyle = beam; c.fillRect(cx - 70 - 10 * Math.sin(t * 3), hy - 520, 140 + 20 * Math.sin(t * 3), 520);
          Fx.drawGlow(c, cx, hy, R * 2.1, '#8A4AFF', 0.6); Fx.drawGlow(c, cx, hy, R * 1.3, '#3CE8D8', 0.35);
          c.restore();
          c.save(); c.translate(cx, hy); c.scale(1, 0.62);
          c.save(); c.rotate(t * 0.9); if (im) c.drawImage(im, -R, -R, R * 2, R * 2); else { const g = c.createRadialGradient(0, 0, 8, 0, 0, R); g.addColorStop(0, '#000000'); g.addColorStop(0.55, '#1A0A30'); g.addColorStop(0.8, '#7A3AFF'); g.addColorStop(1, 'rgba(60,232,216,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill(); } c.restore();
          c.globalCompositeOperation = 'lighter';
          [[R * 1.08, '#D8B8FF', 1.6, 5], [R * 1.25, '#3CE8D8', -1.1, 3], [R * 1.42, '#FF8AE0', 0.7, 2]].forEach(([rr2, col, sp, lw]) => { c.strokeStyle = col; c.lineWidth = lw; for (let k2 = 0; k2 < 3; k2++) { const a0 = t * sp + k2 * 2.09; c.beginPath(); c.arc(0, 0, rr2, a0, a0 + 1.3); c.stroke(); } });
          for (let i = 0; i < 10; i++) { const a = t * (1.2 + i * 0.05) + i * 0.63, rr2 = R * (1.1 + 0.35 * ((i * 37) % 10) / 10); Fx.drawGlow(c, Math.cos(a) * rr2, Math.sin(a) * rr2, 10, i % 2 ? '#FFFFFF' : '#D8B8FF', 0.9); }
          if (Math.sin(t * 7) > 0.92) { c.strokeStyle = '#E8D8FF'; c.lineWidth = 3; c.beginPath(); let a = Math.random() * 6.28, x = Math.cos(a) * R * 1.5, y = Math.sin(a) * R * 1.5; c.moveTo(x, y); for (let k2 = 0; k2 < 6; k2++) { x *= 0.78; y *= 0.78; c.lineTo(x + rand(-14, 14), y + rand(-14, 14)); } c.stroke(); }
          c.restore();
          for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, d = rand(170, 300); Fx.emit({ x: cx + Math.cos(a) * d, y: hy + Math.sin(a) * d * 0.62, vx: -Math.cos(a) * d * 1.5, vy: -Math.sin(a) * d * 0.95, life: 0.65, size: rand(2, 3.5), color: pick(['#B07AFF', '#3CE8D8', '#FFFFFF', '#FF8AE0']), g: 0 }); }
          c.font = '17px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#1D2340'; c.strokeText('블랙홀 · 촉석루 본진', cx, hy + R * 0.62 + 30); c.fillStyle = '#E8D8FF'; c.fillText('블랙홀 · 촉석루 본진', cx, hy + R * 0.62 + 30);
          return;
        }
        if (o.jj === 'shrine') {   // v224 더 크고 화려하게: 뒤쪽 빛무리 · 돌아가는 빛살 · 떠오르는 불빛
          const im = img79('jj_shrine' + o.ai), A = JJ.ARM[o.ai], w = 470, h = im ? w * im.height / im.width : 320, top = by - h + 8, mid = top + h * 0.45, t = now / 1000;
          { const rg = c.createRadialGradient(cx, mid, 20, cx, mid, 340); rg.addColorStop(0, A.col + '99'); rg.addColorStop(0.55, A.col + '33'); rg.addColorStop(1, A.col + '00'); c.fillStyle = rg; c.beginPath(); c.ellipse(cx, mid, 340, 300, 0, 0, Math.PI * 2); c.fill(); }   // 바닥 빛무리 (낮에도 보이게)
          c.save(); c.globalCompositeOperation = 'lighter';
          Fx.drawGlow(c, cx, mid, 300 + 20 * Math.sin(t * 1.3), A.col, 0.7);
          c.translate(cx, mid); c.rotate(t * 0.15);
          for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); const g = c.createLinearGradient(0, 0, 0, -330); g.addColorStop(0, A.col + 'AA'); g.addColorStop(1, A.col + '00'); c.fillStyle = g; c.beginPath(); c.moveTo(-14, 0); c.lineTo(0, -330); c.lineTo(14, 0); c.closePath(); c.fill(); }
          c.restore();
          if (im) c.drawImage(im, cx - w / 2, top, w, h);
          else { c.fillStyle = '#5A2A1E'; c.fillRect(cx - 180, by - 140, 360, 140); c.fillStyle = '#2E3A4A'; c.beginPath(); c.moveTo(cx - 230, by - 130); c.lineTo(cx, by - 270); c.lineTo(cx + 230, by - 130); c.closePath(); c.fill(); }
          c.save(); c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 14; i++) { const ph = (t * 0.25 + i / 14) % 1, x = cx + Math.sin(i * 7.3 + t * 0.8) * (150 + 60 * Math.sin(i)), y = by + 10 - ph * (h + 120), a = Math.sin(ph * Math.PI);
            Fx.drawGlow(c, x, y, 18 + 6 * Math.sin(t * 3 + i), A.col, 0.75 * a); Fx.drawGlow(c, x, y, 5, '#FFFFFF', 0.9 * a); }
          c.restore();
          if (Math.random() < 0.6) Fx.emit({ x: cx + rand(-w * 0.45, w * 0.45), y: by - rand(0, h * 0.7), vx: rand(-10, 10), vy: rand(-50, -20), g: -6, life: 1.2, size: rand(2, 4), color: pick([A.col, '#FFFFFF', '#FFE45C']) });
          return;
        }
        if (o.jj === 'rock') {
          const im = img79('jj_rock'); c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(cx, by - 6, 54, 14, 0, 0, Math.PI * 2); c.fill();
          if (im) { const w = 124, h = w * im.height / im.width; c.drawImage(im, cx - w / 2, by - h + 2, w, h); }
          else { c.fillStyle = '#6E6A60'; c.beginPath(); c.ellipse(cx, by - 46, 54, 50, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#8C8776'; c.beginPath(); c.ellipse(cx - 10, by - 60, 34, 28, 0, 0, Math.PI * 2); c.fill(); }
        }
      }
      /* ================= v172 이순신 장군님 던전 ================= */
      const YS = D.YS, ysHave = () => S.ysp.filter(Boolean).length, isAdm = () => !!(Hub.isAdmin && Hub.isAdmin() && Hub.user && YS.only.includes(Hub.user.nickname));   // v174 관리자 '파워복복'만
      function spawnYs(M) {
        const k = M.ys, cx = G.map.w * TS / 2, cy = (G.map.h >> 1) * TS, mk = (def, lv, dx, dy) => { const m = makeMon(def, lv, true); m.noRespawn = true; m.x = m.hx = cx + dx; m.y = m.hy = cy + dy; return m; };
        if (k === 'gen') { const i = M.yi, g = YS.gens[i]; if (!S.ysp[i]) { G.mons.push(mk(Object.assign({ ysGen: i }, g), M.rec, 0, 120)); G.title = { t: 0, text: `${g.name} (Lv.${dgLv(M.rec)})`, sub: g.say }; G.shake = 6; } else say(`${g.name}의 벽화 조각은 이미 되찾았어요`, 3); return; }
        if (k === 'all' && S.ysMural && !S.ysAll) { const pick4 = YS.gens.map((g, i) => i).sort(() => Math.random() - 0.5).slice(0, YS.allN || 4).sort((a, b) => a - b);   /* v199 선생님 11/24: 회합이 어렵다는 말 → 아홉 중 무작위 넷만 (들어올 때마다 새로 뽑음) */ pick4.forEach((i, j) => { const g = YS.gens[i], [dx, dy] = [[-300, 20], [300, 20], [-300, 230], [300, 230]][j];   /* 사방신 회합과 같은 자리 */ G.mons.push(mk(Object.assign({ ysGen: i, allRoom: true }, g, { bh: 210 }), YS.lv.all, dx, dy)); }); G.title = { t: 0, text: '왜장 넷이 나타났다!', sub: `아홉 중 무작위 넷: ${pick4.map(i => YS.gens[i].name).join(' · ')} · 저마다 통하지 않는 원소가 둘씩 있다` }; G.shake = 10; return; }
        if (k === 'boss' && (!S.ysMural || S.ysAll)) { const E7 = Object.keys(ELEM).slice(), imm4 = []; while (imm4.length < 4) imm4.push(E7.splice(Math.floor(Math.random() * E7.length), 1)[0]);   /* v178 선생님 11/23: 도전할 때마다 4가지 원소를 무작위로 무시 */ G.mons.push(mk(Object.assign({}, YS.boss, { immune: imm4 }), YS.lv.boss, 0, 140)); G.ysNav = null; G.title = { t: 0, text: `${YS.boss.name} (Lv.${dgLv(YS.lv.boss)})`, sub: `이번 도전: ${imm4.map(e => ELEM[e].name).join('·')} 공격이 통하지 않는다!` }; G.shake = 12; G.flash = 0.4; return; }
        if (k === 'npc') G.npcs = [{ key: 'ysnpc', def: YS.npc, x: (G.map.w >> 1) * TS + 70, y: ((G.map.h >> 1) + 0.6) * TS, face: -1, ph: 1, smith: true }];
      }
      // 들어갈 수 있는지 (막히면 까닭) — 입구 = 광개토대왕을 이긴 사람(관리자는 시험용으로 통과) · 회합 = 벽화 완성 · 본진 = 회합을 깸
      function ysBlock(to) {
        const T = MAPBY[to]; if (!T || !T.ys) return '';
        // v182 선생님 11/23: 광개토대왕을 못 이긴 사람도 누구나 들어갈 수 있음 (예전: 광개토대왕을 이긴 사람만)
        if (T.ys === 'boss' && S.ysMural && !S.ysAll) return '이순신 장군님 벽화가 완성되어 왜장들이 깨어났다! 회합에서 나타난 왜장 넷을 모두 이겨야 본진이 열린다';   // v173 선생님 11/20: 벽화가 없으면 회합은 빈 방 · 본진은 그냥 열림
        return '';
      }
      function ysKill(m) {
        const d = m.def;
        if (d.ysBoss) {   // v173 이순신 장군의 신발 + 던전 처음으로 (조각·벽화·회합 모두 지움 — 선생님 11/20)
          /* v252 선생님 11/30: 이순신 장군의 신발(전설 특별) 10% (예전 100%) · v255 선생님 12/1: 바람 사냥꾼(전설 세트, 부위 무작위) 30% · 나머지 60% 는 없음 */
          const WS = D.SETS.wh, roll = Math.random(); let got = false, gotNm = ''; const ysSp = roll < WS.spDrop;
          if (ysSp) {
          const u = newUid(), base = ITEMS.btYi, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0]) && o[0] !== 'spdP').slice(0, 2);
          S.gear[u] = { b: 'btYi', en: 0, q: rollQ(), op: [['spdP', base.spdOpt]].concat(good.map(q => [q, OPTS[q].max]), rest) };
          got = addItem(regGear(u, S.gear[u]), 1); gotNm = '이순신 장군의 신발';
          } else if (roll < WS.spDrop + WS.drop) { const id = makeSetGear('wh'); got = !!id && addItem(id, 1); gotNm = id ? ITEMS[id].name.replace(/^\+\d+ /, '') : ''; }
          S.ysp = S.ysp.map(() => 0); S.ysMural = 0; S.ysAll = 0; S.ysWin = (S.ysWin || 0) + 1;
          const firstYs = !S.ysAt; if (firstYs) S.ysAt = Date.now(); if (!S.petOpen.ysY) { S.petOpen.ysY = 1; setTimeout(() => say('👑 이장 댁 펫 뽑기에 「이순신」(전설) · 「거북선」(영웅)이 나오기 시작해요! · 타이틀 「이순신과 함께한 자」를 얻었어요', 6), 2500); }   // v182 첫 공략 시각 · 이순신 펫 · 타이틀
          setTimeout(() => submitRank(0, true), 800); setTimeout(() => { G.ysTop = null; }, 4500);
          const yT = bossTimeRec('ys');
          G.title = { t: 0, text: '와키자카 야스하루를 이겼다!', sub: yT + (!gotNm ? '이번에는 특별한 장비가 나오지 않았어요' : got ? `${gotNm}을(를) 얻었다!` : `가방이 가득 차서 ${gotNm}을(를) 못 받았어요…`) }; G.flash = 0.6; G.shake = 14; Fx.levelUp(G.px, G.py);
          save(true); setTimeout(() => { if (!G.dead && G.map && G.map.M.ys === 'boss') { enter(YS.entry, { from: YS.home }); say('이순신 장군님 던전이 처음으로 돌아갔어요. 왜장 아홉을 다시 이기면 또 도전할 수 있어요', 5); } }, 6000);
          return;
        }
        if (d.ysGen == null) return;
        if (d.allRoom) { if (G.mons.every(x => x.dead || !x.def.allRoom)) { S.ysAll = 1; if (!S.petOpen.ysT) { S.petOpen.ysT = 1; setTimeout(() => say('🐢 회합을 이겼어요! 이장 댁 펫 뽑기에 영웅 「거북선」이 열렸어요', 5), 3000); }   /* v214 */ G.title = { t: 0, text: '회합의 왜장 넷을 모두 이겼다!', sub: '아래쪽 와키자카 야스하루의 본진이 열렸어요' }; G.flash = 0.5; save(true); bagWarn(); } return; }
        if (!S.ysp[d.ysGen]) { S.ysp[d.ysGen] = 1; const n = ysHave(); G.title = { t: 0, text: `${d.name}을(를) 이겼다!`, sub: `벽화 조각을 되찾았다 (${n}/9)` + (n === 9 ? ' · 왜장의 길목의 빈 벽화 틀로 가서 맞춰 보세요' : '') }; G.flash = 0.45; save(true); }
      }
      // 3×3 밀기 퍼즐: 0~8 = 조각 자리 (8 = 빈칸) · 열 때마다 무작위로 섞음 (빈칸을 300번 움직여서 늘 풀 수 있게)
      function ysShuffle() {
        const b = [0, 1, 2, 3, 4, 5, 6, 7, 8]; let e = 8, prev = -1;
        for (let k = 0; k < 300; k++) { const x = e % 3, y = Math.floor(e / 3), nb = []; if (x > 0) nb.push(e - 1); if (x < 2) nb.push(e + 1); if (y > 0) nb.push(e - 3); if (y < 2) nb.push(e + 3); const c2 = nb.filter(q => q !== prev); const q = c2[Math.floor(Math.random() * c2.length)]; b[e] = b[q]; b[q] = 8; prev = e; e = q; }
        if (b.every((v, i) => v === i)) return ysShuffle(); return b;
      }
      function ysSlide(i) {
        const P = tab.ysPz; if (!P || P.done) return; const e = P.b.indexOf(8), ex = e % 3, ey = Math.floor(e / 3), x = i % 3, y = Math.floor(i / 3);
        if (Math.abs(ex - x) + Math.abs(ey - y) !== 1) return;
        P.b[e] = P.b[i]; P.b[i] = 8; P.moves++;
        if (P.b.every((v, k) => v === k)) { P.done = true; S.ysMural = 1; S.ysAll = 0; save(true); setTimeout(() => { if (pane === 'ysmural') closePanel(); G.paused = true; G.keys = {}; G.btnDown = {}; G.joy = null; playMovie('ys_mural', { first: true, once: true }).then(() => { G.paused = false; G.flash = 0.5; say('이순신의 축복을 받았어요! (이 던전 안에서만) 아래쪽 왜장들의 회합이 열렸어요', 5); }); }, 1400); }   // v270 선생님 12/1: 웹툰 → 애니메이션 (벽화를 완성할 때마다) · v173 벽화 완성 → 이순신 장군 웹툰
      }
      /* v173 선생님 11/20: 벽화를 완성하면 벽화에서 이순신 장군이 나와 축복 (웹툰 · Gemini 그림 img/v79/toon_ys1~3.jpg · ys_yi.png) */
      const ysCuts = () => {
        const av = Hub.user ? Hub.user.avatar : AV.normalize({}), me = avatarSprite(av, S.eq, S.hide, 0).toDataURL(), nick = Hub.user ? Hub.user.nickname : '나';
        return [
          { kind: 'pic', img: 'toon_ys1.jpg', fx: 'shake', sfx: '우우웅…', cap: '마지막 조각이 맞춰지자 <b>벽화가 빛나기 시작했다</b>!', wait: 2800 },
          { kind: 'pic', img: 'toon_ys2.jpg', fx: 'flash', sfx: '번쩍!!', sfxCls: 'big l', cap: '벽화 속에서 <b>이순신 장군</b>이 걸어 나온다!', wait: 2800 },
          { kind: 'say', img: 'ys_yi', name: '이순신 장군', role: '삼도수군통제사', text: '죽고자 하는 자는 살 것이고, 살고자 하는 자는 죽을 것이다. 용감한 그대여, 그대를 위해 나도 함께 하겠다.', side: 'l', king: true, col: '#FFD23F', wait: 4200 },
          { kind: 'say', src: me, name: nick, role: '나', text: '장군님…! 함께 싸우겠습니다!', side: 'r', col: '#9AE6FF', wait: 2200 },
          { kind: 'pic', img: 'toon_ys3.jpg', sfx: '화아악', cap: '<b>이순신의 축복</b>을 받았다! (이 던전 안에서만 · 벽화가 완성되어 있는 동안)', wait: 3200 }
        ];
      };
      // 와키자카 피 10%: 무적 + 속박 마법 + 왜선 8척이 둘러싸고 10초 동안 대포 (한 발 1,000만) · 축복이 있으면 거북선 방패(10초 무적) → 왜선·거북선이 안개처럼 사라지고 광폭화 (피 50% · 이동·공격 2배)
      function ysNavStart(m) {
        if (m.ysPh) return;
        m.ysPh = 1; m.ysInv = true; m.dead = false; m.hp = Math.max(1, Math.ceil(m.max * 0.1)); m.burn = null; m.cast = null; m.slam = null; m.stun = 0;
        const n = 8, ships = []; for (let i = 0; i < n; i++) ships.push({ a: -Math.PI / 2 + (i + 0.5) / n * Math.PI * 2, cd: 1.1 + i * 0.13 + Math.random() * 0.4, fire: 0 });
        G.ysNav = { m, t: 0, dur: 10, bless: !!S.ysMural, ships, balls: [], R0: Math.min(W, H) * 0.44, cx: G.px, cy: G.py - 20, fade: 0, done: false };
        G.pst = G.pst || {}; G.pst.stun = 10.4; G.pst.slow = 0;   // 100% 속박 (못 움직이고 마법·공격도 못 씀)
        G.title = { t: 0, text: '와키자카: 「꼼짝 마라!」', sub: '속박 마법에 걸려 움직일 수 없다! 왜선이 사방을 둘러쌌다…' }; G.shake = 12; G.flash = 0.35;
        Fx.nova(G.px, G.py - 10, 90, ['dark', 'dark']);
      }
      function ysCannon() {
        if (godOn() || (G.yiGuard && G.yiGuard.t > 0)) { G.texts.push({ x: G.px, y: G.py - 70, text: '무적', color: '#FFD23F', t: 0, big: true }); return; }   // v176 · v213 필사즉생
        const dmg = 10000000; S.hp -= dmg; G.hurt = 0.45; G.shake = Math.max(G.shake, 14);
        G.texts.push({ x: G.px + rand(-10, 10), y: G.py - 70, text: '-' + fmtN(dmg), color: '#FF4A3A', t: 0, big: true, dmg: true, hurt: true }); vib(80);
        if (S.hp <= 0) { S.hp = 0; G.pst.stun = 0; die(); }
      }
      function ysNavTick(dt) {
        const N = G.ysNav, m = N.m; N.t += dt;
        if (N.t < N.dur) {
          if (N.t > 0.9 && !G.dead) N.ships.forEach(sh => {
            if (sh.fire > 0) sh.fire -= dt;
            if ((sh.cd -= dt) <= 0) { sh.cd = rand(0.8, 1.4); sh.fire = 0.3; const p = ysShipPos(N, sh); N.balls.push({ x0: p.x, y0: p.y - 18, t: 0, d: rand(0.65, 0.85) }); G.shake = Math.max(G.shake, 3); }
          });
        }
        N.balls = N.balls.filter(b => {
          b.t += dt; if (b.t < b.d) return true;
          const ix = G.px + rand(-6, 6), iy = G.py - 26;
          if (N.bless) { Fx.nova(ix + (b.x0 - ix) * 0.18, iy + (b.y0 - iy) * 0.18, 30, ['light', 'water']); if (!(N.txtT > N.t - 0.7)) { N.txtT = N.t; G.texts.push({ x: ix + (b.x0 - ix) * 0.2, y: iy - 20 + (b.y0 - iy) * 0.2, text: '막았다!', color: '#9AE6FF', t: 0 }); } G.shake = Math.max(G.shake, 4); }
          else if (!G.dead) { Fx.nova(ix, iy, 50, ['fire', 'fire']); ysCannon(); }
          return false;
        });
        if (N.t >= N.dur) {
          N.fade += dt;
          if (N.fade >= 1.8 && !N.done) {
            N.done = true; G.ysNav = null; if (G.pst) G.pst.stun = 0;
            if (m && !m.dead) {   // 광폭화
              m.ysPh = 2; m.ysInv = false; m.hp = Math.round(m.max * 0.5); m.spd *= 2; m.atk *= 2; m.cd = 0.6; m.aggro = true;
              G.title = { t: 0, text: '와키자카 야스하루가 광폭해졌다!', sub: '피가 절반까지 돌아왔다 · 이동 속도와 공격력 2배! 마지막 싸움이다' }; G.shake = 16; G.flash = 0.5;
              Fx.nova(m.x, m.y - 40, 160, ['fire', 'dark']);
            }
          }
        }
      }
      const ysShipPos = (N, sh) => ({ x: N.cx + Math.cos(sh.a) * N.R0 * 1.15, y: N.cy + Math.sin(sh.a) * N.R0 * 0.78 });
      function drawShipShape(c, x, y, s, flip, turtle) {   // 그림이 없을 때 코드로 그린 배
        c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
        c.fillStyle = turtle ? '#3A5A3A' : '#5A3A22'; c.beginPath(); c.moveTo(-60, -10); c.lineTo(60, -10); c.lineTo(46, 14); c.lineTo(-46, 14); c.closePath(); c.fill();
        c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.stroke();
        if (turtle) { c.fillStyle = '#4A7A4A'; c.beginPath(); c.ellipse(0, -10, 50, 18, 0, Math.PI, 0); c.fill(); c.stroke(); c.fillStyle = '#C0A060'; for (let i = -40; i <= 40; i += 12) { c.beginPath(); c.moveTo(i - 3, -20); c.lineTo(i, -28); c.lineTo(i + 3, -20); c.fill(); } c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(60, -16, 9, 0, Math.PI * 2); c.fill(); c.stroke(); }
        else { c.fillStyle = '#7A4A2A'; c.fillRect(-30, -42, 50, 32); c.strokeRect(-30, -42, 50, 32); c.fillStyle = '#F0E8D8'; c.fillRect(-4, -92, 40, 46); c.strokeRect(-4, -92, 40, 46); c.fillStyle = '#FF4A3A'; c.beginPath(); c.arc(16, -69, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1D2340'; c.fillRect(-6, -96, 4, 86); }
        c.restore();
      }
      function drawYsNav(c, now) {
        const N = G.ysNav; if (!N) return;
        const fade = N.t < N.dur ? 1 : Math.max(0, 1 - N.fade / 1.8), app = Math.min(1, N.t / 0.9), A = app * fade;
        if (N.t < N.dur && !G.dead) { c.save(); c.globalAlpha = 0.8 * A; c.strokeStyle = '#B07AFF'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(G.px, G.py - 18 - k * 16, 30 - k * 3, 9, 0, now / 300 + k, now / 300 + k + Math.PI * 1.6); c.stroke(); } c.restore(); }   // 속박 사슬
        if (N.bless) {   // 거북선 방패
          const ta = Math.min(1, N.t / 0.6) * fade, pul = 1 + 0.04 * Math.sin(now / 150);
          c.save(); c.globalAlpha = ta * 0.55; const g = c.createRadialGradient(G.px, G.py - 30, 20, G.px, G.py - 30, 105 * pul); g.addColorStop(0, 'rgba(154,230,255,0.05)'); g.addColorStop(0.75, 'rgba(154,230,255,0.28)'); g.addColorStop(1, 'rgba(255,210,63,0.8)'); c.fillStyle = g; c.beginPath(); c.arc(G.px, G.py - 30, 105 * pul, 0, Math.PI * 2); c.fill();
          c.globalAlpha = ta * 0.9; c.strokeStyle = '#FFD23F'; c.lineWidth = 3; c.stroke(); c.restore();
          const tim = img79('ys_turtle'), ty = G.py + 70 - (1 - Math.min(1, N.t / 0.6)) * 30;
          c.save(); c.globalAlpha = ta;
          if (tim) { const tw = 260, th = tw * tim.naturalHeight / tim.naturalWidth; c.drawImage(tim, G.px - tw / 2, ty - th * 0.75, tw, th); } else drawShipShape(c, G.px, ty, 0.95, false, true);
          c.restore();
        }
        const sim = img79('ys_ship');
        N.ships.forEach(sh => {   // 왜선 8척
          const p = ysShipPos(N, sh), flip = p.x > G.px, bob = Math.sin(now / 400 + sh.a * 3) * 4;
          c.save(); c.globalAlpha = A;
          if (sim) { const sw = 170, shh = sw * sim.naturalHeight / sim.naturalWidth; c.translate(p.x, p.y + bob); if (flip) c.scale(-1, 1); c.drawImage(sim, -sw / 2, -shh * 0.8, sw, shh); } else drawShipShape(c, p.x, p.y + bob, 0.85, flip, false);
          c.restore();
          if (sh.fire > 0 && N.t < N.dur) { c.save(); c.globalAlpha = sh.fire / 0.3; c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(p.x + (flip ? -52 : 52), p.y - 18, 16, 0, Math.PI * 2); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(p.x + (flip ? -52 : 52), p.y - 18, 7, 0, Math.PI * 2); c.fill(); c.restore(); }
        });
        N.balls.forEach(b => {   // 포탄 (포물선 · 방패가 있으면 방패 앞에서 멈춤)
          const k = b.t / b.d, kk = k * (N.bless ? 0.82 : 1), x = b.x0 + (G.px - b.x0) * kk, y = b.y0 + (G.py - 26 - b.y0) * kk - Math.sin(Math.PI * kk) * 70;
          c.save(); c.fillStyle = '#1D2340'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = '#FF9A3D'; c.beginPath(); c.arc(x + 3, y - 3, 3, 0, Math.PI * 2); c.fill(); c.restore();
        });
        if (N.t >= N.dur) { c.save(); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = N.R0 * (0.6 + 0.5 * ((i * 37) % 10) / 10), x = N.cx + Math.cos(a) * r * 1.1, y = N.cy + Math.sin(a) * r * 0.75; c.globalAlpha = 0.45 * Math.sin(Math.PI * Math.min(1, N.fade / 1.8)); c.fillStyle = '#F0F4FF'; c.beginPath(); c.arc(x, y, 60 + (i % 4) * 14, 0, Math.PI * 2); c.fill(); } c.restore(); }   // 안개처럼 사라짐
      }
      function drawYsBless(c, now) {   // 왼쪽 위 칸 아래: 이순신의 축복
        const x = 8, y = 96, w = 150, h = 26, k = 0.75 + 0.25 * Math.sin(now / 400);
        c.save(); c.fillStyle = '#1D2340'; rr(c, x, y, w, h, 7); c.fill(); c.strokeStyle = `rgba(255,210,63,${k})`; c.lineWidth = 2; rr(c, x, y, w, h, 7); c.stroke();
        c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#FFD23F'; c.fillText('⚓ 이순신의 축복', x + 10, y + h / 2 + 1); c.restore();
      }
      function ysPaneHtml(fr) {
        const n = ysHave(), img = 'games/action/rpg/img/v79/' + YS.mural + '.jpg?v=172', P = tab.ysPz;
        let h = fr ? head(YS.frame.name, '왜장의 길목 · 왜군이 벽화를 떼어 간 자리') : head(YS.npc.name, '이순신 장군님 던전 어귀 · 혼자 들어온 곳 (다른 사람은 보이지 않아요)');
        if (P) {
          h += `<p class="sub">조각을 눌러 빈칸으로 밀어요. 그림이 제자리에 오면 벽화가 완성돼요. (움직인 수 ${P.moves})</p><div class="rg-ys-pz${P.done ? ' done' : ''}">`
            + P.b.map((v, i) => v === 8 && !P.done ? `<button type="button" class="rg-ys-t blank" disabled></button>` : `<button type="button" class="rg-ys-t" data-yss="${i}" style="background-image:url(${img});background-position:${(v % 3) * 50}% ${Math.floor(v / 3) * 50}%"></button>`).join('') + '</div>';
          h += P.done ? '<p style="text-align:center;color:#FFD23F;font-weight:bold;margin:8px 0">✨ 벽화 완성! 아래쪽 왜장들의 회합이 열렸어요</p><div class="rg-srvact"><button type="button" class="rg-mini" data-x>닫기</button></div>'
            : '<div class="rg-srvact"><button type="button" class="rg-mini ghost" data-yspz="0">그만하기</button><button type="button" class="rg-mini ghost" data-yspz="1">다시 섞기</button></div>';
          return h;
        }
        h += `<div class="rg-fuse" style="text-align:left;line-height:1.7">${(fr ? (S.ysMural ? ['이순신 장군님 벽화가 제자리에 걸려 은은하게 빛나고 있다.'] : n >= 9 ? ['빈 벽화 틀 앞에 서자 지니고 있던 조각 아홉 개가 함께 울린다. 조각을 밀어서 제자리에 맞춰 보자.'] : ['왜군이 벽화를 떼어 가고 못 자국만 남은 빈 틀이다.', `왜장을 이겨 조각 아홉을 모두 되찾아 오면 여기서 벽화를 맞출 수 있다. (지금 ${n}/9)`]) : YS.npc.lines).map(l => `<p style="margin:0 0 6px">${l}</p>`).join('')}</div>`;
        h += `<div class="rg-ys-have">${S.ysp.map((v, i) => `<div class="${v ? 'on' : ''}" style="${v ? `background-image:url(${img});background-position:${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%` : ''}">${v ? '' : '?'}</div>`).join('')}</div>`;
        h += `<p class="sub" style="text-align:center">되찾은 벽화 조각 <b style="color:#FFD23F">${n}/9</b>${S.ysMural ? ' · 벽화 완성 ✔ (왜장들의 회합 열림)' : ''}${S.ysAll ? ' · 본진 열림 ✔' : ''}</p>`;
        h += `<div class="rg-srvact">${S.ysMural || !fr ? '' : `<button type="button" class="rg-mini" data-yspz="1"${n < 9 ? ' disabled' : ''}>🧩 벽화 맞추기${n < 9 ? ' (조각 9개 필요)' : ''}</button>`}<button type="button" class="rg-mini ghost" data-x>닫기</button></div>`;
        if (!fr) {   // v182 이순신 던전을 먼저 깬 10명 (서버 기록 · 날짜·시간 · 관리자 시험은 기록 안 됨)
          const esc2 = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]), K = G.ysTop, fmt = v => { const d = new Date(9e12 - v); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
          if (!K && !G.ysTopReq && Hub.extraTopN) { G.ysTopReq = 1; Hub.extraTopN(GAME, 'ys', 10).then(r => { G.ysTop = r || []; G.ysTopReq = 0; if (pane === 'ysnpc') renderPanel(); }).catch(() => { G.ysTop = []; G.ysTopReq = 0; if (pane === 'ysnpc') renderPanel(); }); }
          h += recPairHtml('ys', '#9AE6FF', '', '와키자카를 가장 빨리 이긴 용사 10명', `<div class="rg-king10" style="border-color:#9AE6FF"><b class="tt" style="color:#9AE6FF">⚓ 이순신 장군님 던전을 먼저 깬 용사 10명</b>${!K ? '<p class="sub">불러오는 중…</p>' : !K.length ? '<p class="sub">아직 아무도 와키자카를 이기지 못했어요. 첫 번째 용사가 되어 보세요!</p>' : `<ol>${K.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small>${fmt(r.value)}</small></li>`).join('')}</ol>`}</div>`, fmt, esc2);
        }
        return h;
      }
      /* v250 선생님 11/30: 저승 관문 보스(옥졸 3단계 · 판관 4단계 · 대왕 5단계)는 잡으면 5분 동안 다시 안 나옴 — 지도를 나갔다 와도 그대로 (S.hellCd['관문-단계'] = 다시 나오는 시각)
       *  그 사이 그 단계에 있으면 위쪽에 남은 시간 · 시간이 되면 그 자리에서 다시 나옴 (현자·저승 사자 장비 드랍을 아끼려고) */
      const hellCdLeft = (gate, st) => Math.max(0, Math.min(D.HELL.bossCdMin * 60000, ((S.hellCd || {})[gate + '-' + st] || 0) - Date.now()));   // v251 3분보다 길게 남은 옛 기록(5분)도 3분으로
      function hellWaitFor(def, lv, kind) {
        const H = G.hellRun; if (!H) return;
        H.phase = 'boss'; G.hellWait = { at: Date.now() + hellCdLeft(H.gate, H.stage), def, lv, kind, gate: H.gate, stage: H.stage };
        const left = Math.ceil(hellCdLeft(H.gate, H.stage) / 1000);
        G.title = { t: 0, text: `${def.name}은(는) 쉬는 중`, sub: `${Math.floor(left / 60)}분 ${left % 60}초 뒤에 다시 나타나요 (잡은 뒤 ${D.HELL.bossCdMin}분)` };
      }
      function hellWaitTick() {
        const W = G.hellWait, H = G.hellRun; if (!W) return;
        if (!H || !G.map || !G.map.M.hell || H.gate !== W.gate || H.stage !== W.stage || H.phase === 'done') { G.hellWait = null; return; }
        if (Date.now() < W.at) return;
        G.hellWait = null; const g = D.HELL.gates[W.gate - 1];
        G.mons.push(makeMon(W.def, W.lv, true)); G.title = { t: 0, text: `${W.def.name} 등장! (Lv.${dgLv(W.lv, W.def)})`, sub: W.def.say || '' }; G.shake = 8;
        bossCut(g, W.kind);
      }
      function drawHellWait(c) {
        const HW = G.hellWait; if (!HW) return;
        const left = Math.max(0, Math.ceil((HW.at - Date.now()) / 1000)), t = `⏳ ${HW.def.name} 다시 나타나기까지 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        c.save(); c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const w = c.measureText(t).width + 30, x = W / 2, y = 112;
        c.fillStyle = 'rgba(10,14,36,.82)'; rr(c, x - w / 2, y - 15, w, 30, 15); c.fill(); c.strokeStyle = '#B36BFF'; c.lineWidth = 2; rr(c, x - w / 2, y - 15, w, 30, 15); c.stroke();
        c.fillStyle = '#FFE9A8'; c.fillText(t, x, y + 1); c.restore();
      }
      /* v261 선생님 12/1: 저승 10-5 오도전륜대왕 → 전륜대왕의 면류관(전설 특별) 10% · 현자(전설 세트, 부위 무작위) 30% · 나머지 60% 는 없음 */
      function hellKingDrop() {
        const SS = D.SETS.sg, roll = Math.random(); let got = false, nm = '';
        if (roll < SS.spDrop) {
          const u = newUid(), base = ITEMS.hmJR, good = base.goodOpts.slice().sort(() => Math.random() - 0.5).slice(0, 1), rest = rollOpts(9, 6).filter(o => !good.includes(o[0]) && o[0] !== 'magP').slice(0, 2);
          S.gear[u] = { b: 'hmJR', en: 0, q: rollQ(), op: [['magP', base.fixOpt.magP]].concat(good.map(q => [q, OPTS[q].max]), rest) };
          got = addItem(regGear(u, S.gear[u]), 1); nm = '전륜대왕의 면류관';
        } else if (roll < SS.spDrop + SS.drop) { const id = makeSetGear('sg'); got = !!id && addItem(id, 1); nm = id ? ITEMS[id].name.replace(/^\+\d+ /, '') : ''; }
        if (!nm) return '이번에는 특별한 장비가 나오지 않았어요';
        save(true); return got ? `${nm}을(를) 얻었다!` : `가방이 가득 차서 ${nm}을(를) 못 받았어요…`;
      }
      function hellKill(m) {
        const H = G.hellRun; if (!H || H.phase === 'done') return;
        const g = D.HELL.gates[H.gate - 1];
        if (m.boss) { m.noRespawn = true; S.hellCd = S.hellCd || {}; S.hellCd[H.gate + '-' + H.stage] = Date.now() + D.HELL.bossCdMin * 60000; markDirty(true);
          const lastKing = H.gate >= D.HELL.gates.length && H.stage === 5, dropTx = lastKing ? hellKingDrop() : '';   // v261 10-5 오도전륜대왕: 면류관 10% · 현자 30%
          hellClear(); if (dropTx && G.title) G.title.sub = dropTx + (G.title.sub ? ' · ' + G.title.sub : ''); return; }   // v250 5분 쉼
        H.kills++;
        if (H.phase === 'mob' && H.kills >= D.HELL.kills) {
          G.mons.forEach(x => { x.noRespawn = true; });   // 50마리를 채우면 더 안 나옴
          if (H.stage <= 2) { hellClear(); return; }
          const who = H.stage === 3 ? g.guard : g.judge; H.phase = 'boss';
          if (hellCdLeft(H.gate, H.stage) > 0) { hellWaitFor(who, H.lv + (D.HELL.midPlus || 0), H.stage === 3 ? 'guard' : 'judge'); return; }   // v250
          G.mons.push(makeMon(who, H.lv + (D.HELL.midPlus || 0), true)); G.title = { t: 0, text: `${who.name} 등장! (Lv.${dgLv(H.lv + (D.HELL.midPlus || 0), who)})`, sub: who.say }; G.shake = 8; bossCut(g, H.stage === 3 ? 'guard' : 'judge');   // v130 보스 자기소개 컷
        }
      }
      /* v131 환생: Lv.1 · 경험치 0 · 스탯 모두 돌려받고 (환생 횟수 × 20) 포인트 · 마법은 기본 마법(마법 화살)만 · 장비·가방·골드·저승 기록은 그대로 · 솔뫼 마을에서 다시 시작 */
      function doRebirth() {
        if (!S.rebReady || (S.reb || 0) >= D.REBIRTH.max) return;
        S.reb = (S.reb || 0) + 1; S.rebReady = false; S.lv = 1; S.exp = 0;
        D.STAT.keys.forEach(q => { S.stat[q] = 0; }); S.sp = S.reb * D.REBIRTH.bonus;
        S.skills = ['magicarrow']; S.slots = ['magicarrow', null, null, null]; S.fslots = [null, null, null, null]; S.alt = { s: [null, null, null, null], f: [null, null, null, null] }; S.setNo = 1;   // v215
        S.home = 'v1'; restat(); S.hp = ST.hp; S.mp = ST.mp;
        pane = null; panel.hidden = true; G.paused = false;
        enter('v1', 'door');
        G.title = { t: 0, text: `${S.reb}번째 환생!`, sub: `Lv.1 · 스탯 포인트 ${S.sp}개를 받았어요 (스탯 창에서 나눠 주세요)` }; G.flash = 0.5; Fx.levelUp(G.px, G.py);
        markDirty(true); save(true); G.lastSubmit = 0; submitRank(); if (net) net.retrack();   // v134 환생하자마자 환생 횟수 기록
      }
      function hellClear() {
        const H = G.hellRun; if (!H || H.phase === 'done') return; H.phase = 'done';
        const idx = (H.gate - 1) * 5 + H.stage, first = idx > (S.hell || 0);
        if (first) S.hell = idx;
        const last = H.stage >= 5, nx = last ? null : `h${H.gate}-${H.stage + 1}`;
        G.title = { t: 0, text: `${H.gate}-${H.stage} 통과!`, sub: last ? (H.gate >= D.HELL.gates.length ? `${D.HELL.gates[H.gate - 1].king}을(를) 이기고 명부를 되찾았어요! 저승의 질서가 돌아왔어요` : `${D.HELL.gates[H.gate - 1].king}의 시험을 이겼어요! 제${H.gate + 1}관문이 열렸어요`) : '잠시 뒤 다음 단계로 내려가요' }; G.flash = 0.4; Fx.levelUp(G.px, G.py);
        const final = last && H.gate >= D.HELL.gates.length;   // v131 마지막 관문 대왕 → 환생할 수 있음
        if (final && (S.reb || 0) < D.REBIRTH.max) S.rebReady = true;
        if (final && tgReady() && G.map && G.map.M.id === TG.gate) {   // v321 구슬 7개 → 맵 가운데 화이트홀 (나가지 않고 그대로 머묾)
          const fst = !S.tgHole; if (fst) S.tgHole = Date.now(); G.tgHole = { x: (G.map.w >> 1) * TS, y: (G.map.h >> 1) * TS };
          setTimeout(() => { if (!G.map || G.map.M.id !== TG.gate || G.dead) return; G.title = { t: 0, text: '일곱 구슬이 함께 울립니다…', sub: '윤회의 바퀴가 거꾸로 돌며 맵 가운데에 화이트홀이 열렸어요! 들어가면 시간의 틈으로 가요' }; G.flash = 0.7; G.shake = 10; Fx.nova(G.tgHole ? G.tgHole.x : G.px, G.tgHole ? G.tgHole.y : G.py, 160, ['light', 'light']); }, 2500);
          markDirty(true); if (first) submitRank();
          if (S.rebReady) setTimeout(() => { if (!G.dead && !pane && G.map && G.map.M.id === TG.gate) openPanel('rebirth', { first: true }); }, 6000);
          return; }
        markDirty(true); if (first) submitRank();
        setTimeout(() => { if (G.hellRun !== H || G.dead || !G.map || !G.map.M.hell) return; if (nx && MAPBY[nx]) { if (dgKeyOf(MAPBY[nx]) === 'hell') { openPanel('dgtier', { to: nx, how: 'L', k: 'hell', auto: true }); return; } enter(nx, 'L'); } /* v360 선생님 12/15: 10-4 다음 10-5 는 단계 창을 띄움 (고르지 않고 닫으면 저승 마을로) */ else { enter('v9', 'door'); if (final && S.rebReady) setTimeout(() => { if (!G.dead && !pane) openPanel('rebirth', { first: true }); }, 1200); } }, 4000);
      }
      const rankScore = () => ((S.hell || 0) > 0 ? 1000 + S.hell : S.lv);   // v69 랭킹: 지옥을 깨면 1000 + 깬 단계
      const hellTxt = n => (n > 0 ? `${Math.ceil(n / 5)}-${n - (Math.ceil(n / 5) - 1) * 5}` : '-');
      // v224 선생님 11/28 '장애물에 끼여 못 움직이는 몬스터': 나무·바위에 둘러싸인 좁은 틈(이어진 빈 칸 30칸 미만)은 몬스터가 나오는 자리에서 뺌
      function tileFree(map, x, y) { return x > 0 && y > 0 && x < map.w - 1 && y < map.h - 1 && !solidAt(map, x * TS + 16, y * TS + 20); }
      function openSpawns(map) {
        if (map._spOk && map._spOk.src === map.spawns && map._spOk.n === (map.objs || []).length) return map._spOk.list;
        const room = q => { const s0 = [Math.floor(q.x / TS), Math.floor(q.y / TS)], seen = new Set([s0 + '']), qu = [s0]; let n = 0;
          while (qu.length && n < 30) { const [x, y] = qu.shift(); n++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!seen.has(k)) { seen.add(k); if (tileFree(map, x + a, y + b)) qu.push([x + a, y + b]); } } }
          return n >= 30; };
        const ok = (map.spawns || []).filter(q => tileFree(map, Math.floor(q.x / TS), Math.floor(q.y / TS)) && room(q)).map(q => ({ x: Math.floor(q.x / TS) * TS + 16, y: Math.floor(q.y / TS) * TS + 20 }));   // 칸 한가운데에 세움 (빈 칸 사이 좁은 틈에 끼지 않게)
        map._spOk = { src: map.spawns, n: (map.objs || []).length, list: ok.length ? ok : map.spawns }; return map._spOk.list;
      }
      function spawnPoint() {
        const sp = openSpawns(G.map); if (!sp || !sp.length) return { x: G.px, y: G.py };   // v335 몬스터 자리가 없는 맵(보스 방 등)에서 부르기 → 멈추던 오류 막음
        let p = pick(sp);
        for (let i = 0; i < 12 && Math.hypot(p.x - G.px, p.y - G.py) < 260; i++) p = pick(sp);
        return p;
      }
      // v83 보스 자리: 지도 62% 지점 큰길 — 그 칸이 바위·나무면 가장 가까운 빈 칸 (전에는 바위 속에 나와 못 움직이는 일이 있었음)
      function bossPoint(def) {
        if (G.map.bossAt) return { x: G.map.bossAt.x, y: G.map.bossAt.y };   // v132 결전장: 정해진 자리
        const x0 = G.map.w * TS * 0.62; let y0 = (G.map.mid + 1) * TS;
        if (def && def.bh >= 250) for (let ty = G.map.h - 4; ty > G.map.mid + 1; ty--) { const y = ty * TS; if (y - def.bh - 40 > 0 && ![-40, 0, 40].some(dx => solidAt(G.map, x0 + dx, y - 4) || solidAt(G.map, x0 + dx, y - 70))) { y0 = y; break; } }   // v150 큰 보스(사방신)는 아래쪽에 서야 머리까지 지도 안에 들어옴
        let best = { x: x0, y: y0 }, bd = 1e9;   // v150 큰 보스(사방신)는 아래쪽에 서야 머리까지 지도 안에 들어옴
        if (!solidAt(G.map, x0, y0 - 4) && !solidAt(G.map, x0 - 20, y0 - 4) && !solidAt(G.map, x0 + 20, y0 - 4)) return best;
        G.map.spawns.forEach(q => { const d = Math.hypot(q.x - x0, q.y - y0); if (d < bd && !solidAt(G.map, q.x - 20, q.y - 4) && !solidAt(G.map, q.x + 20, q.y - 4)) { bd = d; best = q; } });
        return { x: best.x, y: best.y };
      }
      /* ═══ v358 던전 3단계 (Lv1·Lv2·Lv3) — data.js DGT ═══
       *  dgKey = 지금 지도가 어느 던전인지 · dgTier = 고른 단계(S.dgSel) · 저승 Lv1 은 예전 숫자 그대로(0 을 돌려줌)
       *  makeMon 이 '지금 레벨'을 단계 레벨로 바꿈 (lvl0 = 예전 레벨 → 경험치·골드는 예전 레벨 × rw) */
      const DGT = D.DGT;
      const dgKeyOf = M => !M ? null : M.sx ? 'sx' : M.ys ? 'ys' : M.jj ? 'jj' : M.cj ? 'cj' : M.dr ? 'dr' : M.bs ? 'bs' : M.hell && M.gate === 10 && M.stage === 5 ? 'hell' : null;   // 저승은 10-5 만 (선생님 12/15 23:14)
      const dgClr = k => Math.floor(+((S.dgClr || {})[k]) || 0);   // 깬 가장 높은 단계
      const dgOpen = (k, t) => (S.reb || 0) >= dgNeed(k, t) && (t === 1 || dgClr(k) >= t - 1);   // 앞 단계를 깨야 다음 단계
      const dgSelOf = k => clamp(Math.floor(+((S.dgSel || {})[k]) || 1), 1, 3);
      const dgTierRaw = () => { const k = dgKeyOf(G.map && G.map.M); return k ? dgSelOf(k) : 0; };
      const dgTier = () => { const k = dgKeyOf(G.map && G.map.M); if (!k) return 0; const t = dgSelOf(k); return k === 'hell' && t === 1 ? 0 : t; };   // 0 = 예전 숫자 그대로
      const dgNeed = (k, t) => (k === 'hell' ? DGT.hellReb : [DGT.t[1].reb, DGT.t[2].reb, DGT.t[3].reb])[t - 1];
      const dgLerp = (r, x) => Math.round(r[0] + (r[1] - r[0]) * clamp(x, 0, 1));
      function dgRemap(def, lvl, boss) {   // → { lv, role } 또는 null (바꾸지 않음)
        const t = dgTier(); if (!t) return null; const k = dgKeyOf(G.map.M), T = DGT.t[t];
        if (k === 'hell') { const M = G.map.M, g = D.HELL.gates[M.gate - 1], x = (M.gate - 1) / 9;
          if (!boss) return { lv: dgLerp(T.mob, x), role: 'mob' };
          return g && def === g.boss ? { lv: dgLerp(T.boss, x), role: 'boss' } : { lv: dgLerp(T.gen, x), role: 'gen' }; }
        const C = DGT.dg[k]; if (!C || !C.mob) return null;
        if (!boss) return { lv: dgLerp(T.mob, C.mob[1] > C.mob[0] ? (lvl - C.mob[0]) / (C.mob[1] - C.mob[0]) : 0.5), role: 'mob' };
        if (lvl >= C.boss) return { lv: dgLerp(T.boss, C.bx), role: 'boss' };
        return { lv: dgLerp(T.gen, C.gen[1] > C.gen[0] ? (lvl - C.gen[0]) / (C.gen[1] - C.gen[0]) : (k === 'sx' && G.map.M.sx === 'all' ? 1 : 0.5)), role: 'gen' };
      }
      function dgResetProg(k) {   // v360 선생님 12/15: 단계를 바꾸면 그 던전의 '이긴 장수·사방신·층' 기록을 지움 (앞 단계에서 이긴 장수로 다음 단계 장수를 건너뛰지 않게)
        if (k === 'sx') { D.SASIN.gods.forEach(q => { S.sasin[q] = 0; }); S.sasinAll = 0; }
        else if (k === 'ys') { S.ysp = S.ysp.map(() => 0); S.ysMural = 0; S.ysAll = 0; }
        else if (k === 'jj') { S.jjg = [0, 0, 0]; S.jjl = [0, 0, 0]; }
        else if (k === 'cj') S.cjg = [0, 0, 0, 0];
        else if (k === 'dr') S.drg = [0, 0, 0, 0];
        else if (k === 'bs') { S.bsg = [0, 0, 0, 0]; S.bsQuiet = [0, 0, 0, 0]; G.bsPend = null; }
        markDirty(true);
      }
      const dgMobLv = lv => { const r = dgRemap({}, lv, false); return r ? r.lv : lv; };
      const dgLv = (lv, def) => { const r = G.map && dgRemap(def || {}, lv, true); return r ? r.lv : lv; };   // v372 오류 점검 12/16: 보스·장수 등장 글씨도 단계 레벨로 (예전 = 바뀌기 전 레벨이 보였음)
      function tierSk(m, list) {   // 단계 스킬 비율 (앞에서부터) · 데스마크는 남김
        if (!m.dgT || !list || !list.length) return list; const r = DGT.t[m.dgT].sk; if (r >= 1) return list;
        const n = Math.max(1, Math.round(list.length * r)); if (n >= list.length) return list;
        const out = list.slice(0, n); if (list.includes('deathmark') && !out.includes('deathmark')) out[n - 1] = 'deathmark'; return out;
      }
      function makeMon(def, lvl, boss) {
        const RM = dgRemap(def, lvl, boss), lvl0 = lvl; if (RM) lvl = RM.lv;   // v358 던전 단계
        lvl = RM ? clamp(lvl, 1, 1000) : clamp(lvl, 1, G.map && G.map.M.hell ? D.HELL.maxMonLv : G.map && G.map.M.tg ? 1500 : G.map && G.map.M.bs ? 1100 : G.map && G.map.M.dr ? 1000 : G.map && G.map.M.cj ? 800 : G.map && G.map.M.jj ? 700 : G.map && G.map.M.ys ? 520 : G.map && G.map.M.sx ? D.SASIN.lv.king : D.MAX_LV); /* v150 사신의 땅 Lv.150~400 */ const F = D.F, B = F.boss;   // v69 저승 몬스터는 Lv.100 넘음
        const p = boss ? bossPoint(def) : spawnPoint();
        const sc = boss ? 6 : 3, spr = monSprite(def, sc);
        const hp = Math.round(F.monHp(lvl) * (boss ? B.hp : 1));
        const m = { def, name: def.name, lvl, boss: !!boss, kind: boss ? 'boss' : def.kind, x: p.x, y: p.y, hx: p.x, hy: p.y, hp, max: hp,
          atk: Math.round(F.monAtk(lvl) * (boss ? B.atk : 1)), mdef: F.monDef(lvl), spr, r: boss ? 30 : 14, hr: def.bh >= 250 ? Math.round(def.bh * 0.3) : 0,   // v150 큰 그림(사방신)은 맞는 범위도 크게
          exp: Math.round(F.monExp(lvl) * (boss ? B.exp : 1)), gold: Math.round(F.monGold(lvl) * (boss ? B.gold : 1)),
          spd: (boss ? 137 : def.kind === 'shoot' ? 60 : 80) * (def.spdK || 1), cd: rand(0.5, 1.5), wt: 0, wx: 0, wy: 0, aggro: false, flash: 0,   /* v157 선생님 11/17: 모든 보스 이동 속도 1.3배 (70 → 91) · v171 선생님 11/20: 1.5배 더 (91 → 137) */
          burn: null, slow: 0, stun: 0, dead: false, respawn: 0, slam: null, el: def.el || null, cast: null, skCd: 2.5 };
        m.lvl0 = lvl0;
        if (RM) { const rw = DGT.t[dgTier()].rw, l0 = clamp(lvl0, 1, 1500); m.dgT = dgTier(); m.dgRole = RM.role; m.exp = Math.round(F.monExp(l0) * (boss ? B.exp : 1) * rw); m.gold = Math.round(F.monGold(l0) * (boss ? B.gold : 1) * rw); }   // v358 경험치·골드 = 예전 레벨 × 1·3·9
        else if (G.map && G.map.M.hell && boss && D.HELL.gates[G.map.M.gate - 1] && def === D.HELL.gates[G.map.M.gate - 1].boss) m.dgRole = 'boss';   // 저승 Lv1 대왕도 즉사기
        if (boss && !def.skills && !def.noSkill) { const FS = { fire: 'mines', water: 'bomb', wind: 'laser', earth: 'mines', thunder: 'laser', light: 'laser', dark: 'bomb' }; m.skl = ['slam', 'fan', FS[m.el] || 'laser']; }   // v173 사냥터 보스도 기술 3개 (기본 2 + 속성별 1)
        return m;
      }

      function immTxt(m, t, col) { if ((m.immT || 0) > performance.now()) return; m.immT = performance.now() + 400; G.texts.push({ x: m.x + rand(-10, 10), y: m.y - m.spr.h - 10, text: t, color: col, t: 0 }); }
      /* ---------- 전투: 피해 계산 ---------- */
      /* v256 선생님 12/1: 던전 보스 빨리 잡기 기록 — 보스 방에 들어간 때부터 보스를 이길 때까지 (ms)
       *  서버 extra: kingT·ysT = 9e9 − 가장 빠른 ms (클수록 빠름 → extraTopN 큰 순서 그대로) · 관리자 시험은 기록 안 함 */
      const SPD_K = 9e9;
      const spdTxt = ms => { ms = Math.max(0, Math.round(ms)); const m = Math.floor(ms / 60000), sec = (ms % 60000) / 1000; return m + ':' + (sec < 10 ? '0' : '') + sec.toFixed(1); };
      function bossTimeRec(key) {   // key = 'king' | 'ys' | 'jj' → S.kingBest / S.ysBest / S.jjBest · 돌려주는 글 = 이긴 화면 아래 줄
        if (!G.bossT0) return '';
        const ms = Date.now() - G.bossT0; G.bossT0 = 0; if (ms < 1000) return '';
        const k = key + 'Best', best = S[k] || 0, isNew = !best || ms < best;
        if (isNew && !(Hub.isAdmin && Hub.isAdmin())) S[k] = ms;
        G[key + 'Spd'] = null;   // NPC 창 목록 새로
        return `⏱ ${spdTxt(ms)}${isNew ? ' 내 최고 기록!' : ` (내 최고 ${spdTxt(best)})`} · `;
      }
      function recPairHtml(key, color, firstTitle, spdTitle, firstList, fmt, esc2) {   // 왼쪽 = 먼저 깬 10명 (원래 목록) · 오른쪽 = 빨리 잡은 10명
        const T = G[key + 'Spd'];
        if (!T && !G[key + 'SpdReq'] && Hub.extraTopN) { G[key + 'SpdReq'] = 1; Hub.extraTopN(GAME, key + 'T', 10).then(r => { G[key + 'Spd'] = r || []; G[key + 'SpdReq'] = 0; renderPanel(); }).catch(() => { G[key + 'Spd'] = []; G[key + 'SpdReq'] = 0; renderPanel(); }); }
        const mine = S[key + 'Best'] ? `<p class="sub" style="margin:6px 0 0">내 최고 기록 <b style="color:#7DFFC4">${spdTxt(S[key + 'Best'])}</b></p>` : '';
        const right = `<div class="rg-king10" style="border-color:${color}"><b class="tt" style="color:${color}">⏱ ${spdTitle}</b>${!T ? '<p class="sub">불러오는 중…</p>' : !T.length ? '<p class="sub">아직 기록이 없어요. 보스 방에 들어간 때부터 보스를 이길 때까지 걸린 시간이 기록돼요!</p>' : `<ol>${T.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small class="t">${spdTxt(SPD_K - r.value)}</small></li>`).join('')}</ol>`}${mine}</div>`;
        return `<div class="rg-rec2">${firstList}${right}</div>`;
      }
      // v262 촉석루 의병: ① 체력 50% 아래 주는 피해 +10 · ③ 의병의 함성(체력 30% 아래 → 5초 받는 피해 −30% · 주는 피해 +20% · 60초마다) · 대전은 절반
      function uiDmg(pvp) {
        let v = 0;
        if (ST.setLowDmg && S.hp < ST.hp * 0.5) v += ST.setLowDmg;
        if (G.rallyT > 0 && ST.setRally) v += ST.setRally;
        return pvp || (G.duel && G.duel.st !== 'end') ? v / 2 : v;
      }
      function uiRallyCheck() {
        if (!ST.setRally || G.dead || S.hp <= 0 || S.hp >= ST.hp * 0.3 || G.rallyT > 0) return;
        const SS = D.SETS.ui || {}; if (Date.now() < (G.rallyAt || 0) + (SS.rallyCd || 60) * 1000) return;
        G.rallyAt = Date.now(); G.rallyT = SS.rallySec || 5;
        G.title = { t: 0, text: '의병의 함성!', sub: `${G.rallyT}초 동안 받는 피해 −${SS.rallyDr || 30}% · 주는 피해 +${ST.setRally}%` }; G.shake = Math.max(G.shake, 6);
        Fx.burst(G.px, G.py - 30, 18, Fx.pal('fire'));
      }
      /* v272 열두 줄 가야금 (세트) · 이무기 특별 무기 둘 */
      const wpnB = () => { const w = S.eq && S.eq.weapon && ITEMS[S.eq.weapon]; return w ? (ITEMS[w.base] || w) : null; };   // 낀 무기의 바탕 장비(stIm·swIm 확인)
      function gyDmg(pvp) { const v = ST.setNote ? (G.notes || 0) * ST.setNote : 0; return pvp || (G.duel && G.duel.st !== 'end') ? v / 2 : v; }
      function gyNote(m, opt) {
        if (!ST.setNote || (opt && (opt.gust || opt.refl || opt.tan || opt.psn))) return;
        const SS = D.SETS.gy || {}, now = performance.now(); G.noteT = 0;
        if (now < (G.noteAt || 0) + (SS.noteGap || 0.4) * 1000) return; G.noteAt = now;
        G.notes = Math.min(SS.noteMax || 12, (G.notes || 0) + 1);
        G.texts.push({ x: G.px + rand(-10, 10), y: G.py - 78, text: '♪' + G.notes, color: '#5AB8FF', t: 0 });
        if (G.notes >= (SS.noteMax || 12) && ST.setTan && !(G.duel && G.duel.st !== 'end')) gyTan();
      }
      function gyTan() {   // 「탄금!」 둘레 적 2초 기절 + 공격력·마력 중 큰 쪽 ×3 · 음표 0
        const SS = D.SETS.gy || {}; G.notes = 0;
        G.title = { t: 0, text: '탄금(彈琴)!', sub: '열두 줄이 한꺼번에 울린다' }; G.shake = Math.max(G.shake, 8); G.flash = Math.max(G.flash || 0, 0.25);
        Fx.nova(G.px, G.py - 30, SS.tanR || 230, ['water', 'light']); Fx.burst(G.px, G.py - 40, 24, Fx.pal('water'), { min: 80, max: 260 });
        const base = Math.max(ST.atk, ST.mag) * (SS.tanK || 3);
        G.mons.slice().forEach(m => { if (m.dead) return; if (Math.hypot(m.x - G.px, m.y - G.py) > (SS.tanR || 230)) return;
          if (!m.def.noCC) m.stun = Math.max(m.stun || 0, SS.tanStun || 2); hitMon(m, base, [], { tan: true, noStun: true }); });
      }
      function imPsn(m, dmg, opt) {   // 이무기 비늘 검: 맞힐 때 10% 독 3초 (0.5초마다 맞힌 피해의 6%)
        if (opt && (opt.psn || opt.tan || opt.refl)) return; const B = wpnB(); if (!B || !B.imSword || m.dead) return;
        if (Math.random() >= B.imSword / 100) return;
        m.psn = { t: 3, dps: dmg * 0.06, tick: 0.5 }; float(m.x, m.y - (m.spr ? m.spr.h : 40) - 30, '독!', '#7DFF6A');
      }
      // v261 현자 ③: 10초마다 준비되는 '현자의 깨달음' — 다음 공격 마법 하나 피해 +50% (대전 +25%) · 회복·보호막 마법은 안 씀
      function sageMul(sk) {
        if (!ST.setSage || !G.sageReady || sk.kind === 'heal' || sk.kind === 'shield') return 1;
        G.sageReady = false; G.sageT = ((D.SETS.sg || {}).sageSec || 10);
        float(G.px, G.py - 96, '현자의 깨달음!', '#C79BFF');
        return 1 + ST.setSage / 100 * (G.duel && G.duel.st !== 'end' ? 0.5 : 1);
      }
      // v255 바람 사냥꾼: 이동 속도(① 대전 절반 · ③ 순풍 +15%) · ② 돌풍 (공격이 맞으면 확률로 바람 칼날 한 번 더)
      function windSpd() {
        let v = ST.spd || 0;
        if (ST.setSpd && G.duel && G.duel.st !== 'end') v -= ST.setSpd / 2;
        if (G.tailT > 0 && ST.setTail) v += ST.setTail;
        if (petOn('imugi')) v += G.petP.spd * pvpK();   // v328 이무기 펫
        return Math.min(D.STAT.spdMax || 100, v);
      }
      function gustTry(m, opt, pvp) {
        if (!ST.setGust || (opt && (opt.refl || opt.gust))) return;
        if (Math.random() >= ST.setGust / 100 * (pvp ? 0.5 : 1)) return;
        const base = Math.max(ST.atk, ST.mag) * ((D.SETS.wh || {}).gustK || 0.5);
        setTimeout(() => {
          if (m.dead || (!m.pvp && !G.mons.includes(m))) return;
          float(m.x, m.y - (m.spr ? m.spr.h : 40) - 34, '돌풍!', '#9EDCFF');
          Fx.burst(m.x, m.y - (m.spr ? m.spr.h / 2 : 20), 12, Fx.pal('wind'), { min: 60, max: 160 });
          hitMon(m, base, ['wind'], { gust: true, noStun: true });
        }, 160);
      }
      /* v275 효과음 (선생님 12/4 "효과음 넣자 · 너무 크지 않게") — 파일 없이 Web Audio 로 그때그때 만듦
       *  · v275b 선생님 "띵 하는 고주파·가벼움 → 묵직하게": 높은 음 모두 뺌 · 전체 2.6kHz 위 깎음 · 살짝 포화 · 갈색 잡음
       *  · 타격음: 낮은 '퍽' (둔탁한 잡음 + 쿵) · 높낮이 ±8% 무작위 · 치명은 '쾅' 이 한 번 더 · 0.05초 안에 여러 번 맞으면 한 번만
       *  · 마법 소리: 원소마다 다름 (불 화르륵 · 물 철썩 · 바람 휘익 · 땅 쿠궁 · 번개 콰직 · 빛 웅 · 어둠 우웅) · 융합·큰 마법은 바닥 울림 더함
       *  · v275c 선생님 "가벼운 것과 묵직한 것을 상황에 맞게 섞어": 평타·기본 마법 = 가벼움(처음 소리) · 치명·보스·큰 마법·융합 = 묵직함 (sfxHit·sfxCast 위 설명)
       *  · 크기: SND.vol (묵직한 길 포화 앞 0.22) · SND.volL (가벼운 길 0.4) · SND.fin (마지막 0.5 · 가장 큰 소리가 최대치의 약 40%) · 메뉴 「효과음 끄기」 로 끔 (이 기기에 기억 · gogogogo.sfxMuted) */
      const SND = { vol: 0.22, volL: 0.4, fin: 0.5, ac: null, out: null, noise: null, last: {} };
      SND.muted = (() => { try { return localStorage.getItem('gogogogo.sfxMuted') === '1'; } catch (e) { return false; } })();
      /* v351 선생님 12/15 「설정」 창 — 이 기기에 저장 (gogogogo.rpgSet)
       *  화면: 밝기·채도·대비 (게임 화면 canvas 에 CSS filter) · 화면 흔들림 켜기/끄기
       *  소리: 음악 크기(설정 파일 0.35 × %) · 효과음 크기(SND.fin × %) · 켜기/끄기는 예전 버튼과 같은 값
       *  전투: 자동 체력 물약(기본 30% 아래면 마심 · 0 = 끔) · 자동 마나 물약(기본 끔) · 1초에 한 번 · 결투·계급전(대전) 중엔 안 마심 */
      const SET_KEY = 'gogogogo.rpgSet', SETD = { bri: 100, sat: 100, con: 100, shake: true, bgmV: 100, sfxV: 100, hpAuto: 30, mpAuto: 0,
        dmgNum: 'all', getTxt: true, fxK: 100, peerFx: 'all', names: 'all', cb: 'off', txt: 100, btn: 100, left: false, vib: true, chat: true, keys: {} };   // v351 두 번째 묶음 (선생님 "할 수 있는 설정 다")
      const SET = Object.assign({}, SETD, (() => { try { return JSON.parse(localStorage.getItem(SET_KEY) || '{}') || {}; } catch (e) { return {}; } })()); SET.keys = Object.assign({}, SET.keys || {});
      function setSave() { try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) { /* noop */ } }
      function setApply() {
        const f = (SET.bri === 100 && SET.sat === 100 && SET.con === 100 ? '' : `brightness(${SET.bri}%) saturate(${SET.sat}%) contrast(${SET.con}%)`) + (SET.cb !== 'off' ? (cbSvg(), ` url(#rgCb_${SET.cb})`) : '');
        Fx.fxK = SET.fxK / 100;
        const z = String(SET.txt / 100); if (panel.style.getPropertyValue('--rgz') !== z) panel.style.setProperty('--rgz', z);
        const cb2 = $('#rgChatBox'); if (cb2 && cb2.hidden === !!SET.chat) cb2.hidden = !SET.chat;
        if (G.tbSig !== SET.btn + '|' + SET.left) { G.tbSig = SET.btn + '|' + SET.left; tbLayout(); }
        if (canvas.style.filter !== f) canvas.style.filter = f;
        if (SND.finG) SND.finG.gain.value = SND.fin * SET.sfxV / 100;
        const a = BGM.audio, st = window.GoSettings && window.GoSettings.get(GAME), base = st && st.bgm && st.bgm.volume != null ? st.bgm.volume : 0.35, v = Math.max(0, Math.min(1, base * SET.bgmV / 100));
        if (a && Math.abs(a.volume - v) > 0.005) a.volume = v;
      }
      /* v351 색약 보정: 색 보정 행렬(daltonize, sRGB 근사) 을 SVG 필터로 만들어 게임 화면에 씌움 — 적록(1형·2형)·청황 */
      function cbSvg() {
        if (document.getElementById('rgCbSvg')) return;
        const sim = { p: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], d: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]], t: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] };
        const sh = { p: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], d: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], t: [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]] };
        const mat = k => { const S2 = sim[k], E = sh[k], R = []; for (let i = 0; i < 3; i++) { const row = []; for (let j = 0; j < 3; j++) { let v = i === j ? 1 : 0; for (let q = 0; q < 3; q++) v += E[i][q] * ((q === j ? 1 : 0) - S2[q][j]); row.push(+v.toFixed(4)); } R.push(row.join(' ') + ' 0 0'); } return R.join(' ') + ' 0 0 0 1 0'; };
        const d = document.createElement('div'); d.id = 'rgCbSvg'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        d.innerHTML = `<svg width="0" height="0" aria-hidden="true">${['p', 'd', 't'].map(k => `<filter id="rgCb_${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${mat(k)}"/></filter>`).join('')}</svg>`;
        document.body.appendChild(d);
      }
      /* v351 휴대폰 버튼 크기·왼손 모드: TB 원래 자리(TB0)를 오른쪽 아래 구석 기준으로 키우고, 왼손이면 좌우를 뒤집음 */
      function tbLayout() {
        try { if (!TB) return; } catch (e) { return; }
        if (!G.TB0) G.TB0 = JSON.parse(JSON.stringify(TB));
        const k = SET.btn / 100;
        Object.keys(G.TB0).forEach(n => { const b0 = G.TB0[n], x = W - (W - b0.x) * k, y = H - (H - b0.y) * k; TB[n] = { x: SET.left ? W - x : x, y, r: b0.r * k }; });
      }
      const KEYACT = [['atk', 'Space', '기본 공격'], ['s1', 'Digit1', '마법 1'], ['s2', 'Digit2', '마법 2'], ['s3', 'Digit3', '마법 3'], ['s4', 'Digit4', '마법 4'], ['fq', 'KeyQ', '융합 Q'], ['fw', 'KeyW', '융합 W'], ['fe', 'KeyE', '융합 E'], ['fr', 'KeyR', '융합 R'],
        ['hp', 'KeyZ', '체력 물약'], ['mp', 'KeyX', '마나 물약'], ['rc', 'KeyV', '귀환'], ['tl', 'KeyB', '도구'], ['sp', 'KeyT', '펫 특수 능력'], ['ss', 'KeyY', '마법 세팅 바꾸기'], ['talk', 'KeyF', '말 걸기·문'], ['map', 'KeyM', '큰 지도'], ['inv', 'KeyI', '가방'], ['sk', 'KeyK', '마법 창'], ['st', 'KeyC', '스탯'], ['pet', 'KeyP', '펫 창'], ['orb', 'KeyG', '구슬']];
      const keyName = c => !c ? '-' : c === 'Space' ? '스페이스' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? '숫자판 ' + c.slice(6) : c.replace('Arrow', '방향 ').replace('Left', '←').replace('Right', '→').replace('Up', '↑').replace('Down', '↓');
      // 바꾼 키 → 원래 키 (원래 키도 그대로 됨 · 다른 행동의 원래 키를 고르면 그 키는 새 행동으로)
      function keyMapNow() { const m = {}; KEYACT.forEach(([id, d]) => { const u = SET.keys[id]; if (u && u !== d) m[u] = d; }); return m; }
      function vib(ms) { if (!SET.vib || !G.touch || !navigator.vibrate) return; const t = performance.now(); if (t - (G.vibT || 0) < 250) return; G.vibT = t; try { navigator.vibrate(ms); } catch (e) { /* noop */ } }   // v351 휴대폰 진동 (안드로이드)
      function autoPot(dt) {   // v351 자동 물약
        if ((G.apT = (G.apT || 0) - dt) > 0) return; G.apT = 0.2;
        if (G.dead || G.duel || G.room || S.hp <= 0) return;
        const tryK = (k, pct, cur, max) => {
          if (!pct || !max || cur / max * 100 >= pct || cur >= max) return false;
          if (!POT_T.some(t => count(k + t) > 0)) { if (!G['apNo' + k]) { G['apNo' + k] = true; say(k === 'hp' ? '자동 물약: 체력 포션이 없어요' : '자동 물약: 마나 포션이 없어요', 2.5); } return false; }
          G['apNo' + k] = false; usePotion(k); return true;
        };
        if (tryK('hp', SET.hpAuto, S.hp, ST.hp) || tryK('mp', SET.mpAuto, S.mp, ST.mp)) G.apT = 1;
      }
      function sndCtx() {
        if (SND.muted || document.hidden) return null;
        if (!SND.ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { SND.ac = new AC(); } catch (e) { return null; }
          sndChain(SND.ac); }
        if (SND.ac.state === 'suspended') SND.ac.resume().catch(() => {});
        return SND.ac;
      }
      function sndChain(ac) {   // v275c 소리 길 두 개 — 가벼운 길(L: 깨끗 · 6kHz 위만 깎음) · 묵직한 길(H: 2.6kHz 위 깎음 + 살짝 포화)
        const fin = ac.createGain(); SND.finG = fin; fin.gain.value = SND.fin * SET.sfxV / 100; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -18; cp.ratio.value = 4; cp.connect(fin); fin.connect(ac.destination);
        SND.outL = ac.createGain(); SND.outL.gain.value = SND.volL; const lpL = ac.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 6000; SND.outL.connect(lpL); lpL.connect(cp);
        SND.outH = ac.createGain(); SND.outH.gain.value = SND.vol; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.5;
        const ws = ac.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } ws.curve = cv;
        SND.outH.connect(ws); ws.connect(lp); lp.connect(cp); SND.out = SND.outH;
        const n = ac.sampleRate, mk = () => ac.createBuffer(1, n, n), bw = mk(), bb = mk(), w = bw.getChannelData(0), d = bb.getChannelData(0); let br = 0;
        for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; br = br * 0.96 + w[i] * 0.3; d[i] = br; } SND.noiseL = bw; SND.noiseH = bb; SND.noise = bb;   // 흰 잡음(가벼움) · 갈색 잡음(묵직)
      }
      function sndMode(heavy) { SND.out = heavy ? SND.outH : SND.outL; SND.noise = heavy ? SND.noiseH : SND.noiseL; }
      function sndGap(k, ms) { const now = performance.now(); if (now - (SND.last[k] || 0) < ms) return false; SND.last[k] = now; return true; }
      function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
      function tone(t, type, f0, f1, a, d, peak) { const ac = SND.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); env(g, t, a, peak, d); o.connect(g); g.connect(SND.out); o.start(t); o.stop(t + a + d + 0.05); }
      function hiss(t, ftype, f0, f1, q, a, d, peak) { const ac = SND.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = SND.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = ftype; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); s.connect(f); f.connect(g); g.connect(SND.out); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); }
      /* 상황별로 섞기 (선생님 12/4 09:30 "평타는 가볍게, 치명타는 묵직하게")
       *  가벼움: 보통 타격 · 약점 타격(가벼움 + 작은 쿵) · Lv.60 아래 기본 마법 · 회복 · 보호막
       *  묵직함: 치명타 · 보스를 때릴 때 · Lv.60 이상·융합·넓은 마법(nova·rain) · 보스 처치 */
      function sfxHit(crit, weak, boss) {
        if (!sndGap('hit', crit ? 30 : 50)) return; const ac = sndCtx(); if (!ac) return; const t = ac.currentTime + 0.005, p = 0.92 + Math.random() * 0.16;
        if (crit || boss) {   // 묵직한 '퍽' (치명은 '쾅' 한 번 더)
          sndMode(true);
          hiss(t, 'lowpass', 900 * p, 250, 0.8, 0.002, crit ? 0.14 : 0.08, crit ? 0.9 : 0.6);
          tone(t, 'sine', (boss ? 95 : 130) * p, 42, 0.003, crit ? 0.24 : 0.13, crit ? 0.95 : 0.7);
          tone(t, 'triangle', (boss ? 70 : 90) * p, 40, 0.003, crit ? 0.2 : 0.1, crit ? 0.4 : 0.25);
          if (crit) { tone(t + 0.045, 'sine', 80 * p, 35, 0.004, 0.28, 0.8); hiss(t + 0.04, 'lowpass', 500, 120, 0.7, 0.004, 0.22, 0.6); }
          return;
        }
        sndMode(false);   // 가벼운 '탁'
        hiss(t, 'bandpass', 1800 * p, 700 * p, 1.2, 0.002, 0.07, 0.4);
        tone(t, 'sine', 170 * p, 60, 0.003, 0.1, 0.5);
        if (weak) { sndMode(true); tone(t, 'sine', 120 * p, 45, 0.003, 0.12, 0.5); }   // 약점: 작은 쿵을 받침으로
      }
      function sfxElL(e, t, k) {   // 가벼운 원소 소리 (v275 처음 것)
        const p = 0.94 + Math.random() * 0.12;
        if (e === 'fire') { hiss(t, 'lowpass', 600, 2400, 0.7, 0.04, 0.32, 0.5 * k); tone(t, 'sawtooth', 90 * p, 60, 0.02, 0.25, 0.08 * k); }
        else if (e === 'water') { tone(t, 'sine', 320 * p, 900 * p, 0.005, 0.12, 0.35 * k); tone(t + 0.07, 'sine', 500 * p, 1200 * p, 0.005, 0.1, 0.22 * k); }
        else if (e === 'wind') hiss(t, 'bandpass', 500, 3000, 2.5, 0.06, 0.3, 0.55 * k);
        else if (e === 'earth') { tone(t, 'sine', 110 * p, 45, 0.005, 0.3, 0.7 * k); hiss(t, 'lowpass', 400, 150, 0.7, 0.005, 0.2, 0.35 * k); }
        else if (e === 'thunder') { hiss(t, 'highpass', 2500, 1200, 0.7, 0.002, 0.18, 0.4 * k); tone(t, 'square', 140 * p, 70, 0.002, 0.15, 0.06 * k); tone(t + 0.05, 'square', 180 * p, 60, 0.002, 0.12, 0.05 * k); }
        else if (e === 'light') { tone(t, 'sine', 1320 * p, 1320 * p, 0.005, 0.45, 0.22 * k); tone(t + 0.04, 'sine', 1980 * p, 1980 * p, 0.005, 0.35, 0.12 * k); }
        else if (e === 'dark') { tone(t, 'sawtooth', 220 * p, 90, 0.04, 0.4, 0.07 * k); tone(t, 'sine', 110 * p, 55, 0.04, 0.4, 0.35 * k); }
        else hiss(t, 'bandpass', 1200, 600, 1, 0.01, 0.15, 0.3 * k);
      }
      function sfxElH(e, t, k) {   // 묵직한 원소 소리 (v275b)
        const p = 0.94 + Math.random() * 0.12;
        if (e === 'fire') { hiss(t, 'lowpass', 300, 1400, 0.8, 0.05, 0.36, 0.75 * k); tone(t, 'sawtooth', 70 * p, 45, 0.03, 0.3, 0.1 * k); }
        else if (e === 'water') { tone(t, 'sine', 160 * p, 420 * p, 0.01, 0.14, 0.5 * k); hiss(t, 'lowpass', 700, 300, 1.5, 0.01, 0.18, 0.35 * k); }
        else if (e === 'wind') hiss(t, 'bandpass', 250, 1100, 1.6, 0.07, 0.32, 0.8 * k);
        else if (e === 'earth') { tone(t, 'sine', 85 * p, 32, 0.005, 0.38, 0.95 * k); hiss(t, 'lowpass', 350, 90, 0.7, 0.005, 0.3, 0.6 * k); }
        else if (e === 'thunder') { hiss(t, 'lowpass', 1600, 300, 0.7, 0.002, 0.25, 0.7 * k); tone(t, 'sawtooth', 75 * p, 40, 0.002, 0.3, 0.12 * k); tone(t + 0.06, 'sine', 60 * p, 30, 0.004, 0.35, 0.6 * k); }
        else if (e === 'light') { tone(t, 'sine', 196 * p, 196 * p, 0.04, 0.4, 0.4 * k); tone(t, 'sine', 294 * p, 294 * p, 0.05, 0.35, 0.22 * k); hiss(t, 'lowpass', 900, 400, 0.7, 0.03, 0.25, 0.25 * k); }
        else if (e === 'dark') { tone(t, 'sawtooth', 110 * p, 55, 0.05, 0.42, 0.1 * k); tone(t, 'sine', 70 * p, 38, 0.05, 0.45, 0.6 * k); }
        else hiss(t, 'lowpass', 700, 250, 0.8, 0.01, 0.18, 0.5 * k);
      }
      function sfxCast(sk) {   // 마법 소리
        if (!sk || !sndGap('cast', 60)) return; const ac = sndCtx(); if (!ac) return; const t = ac.currentTime + 0.005, els = sk.els || [];
        if (sk.kind === 'heal') { sndMode(false); [660, 880, 1100].forEach((f, i) => tone(t + i * 0.07, 'sine', f, f, 0.01, 0.3, 0.18)); return; }
        if (sk.kind === 'shield') { sndMode(false); tone(t, 'triangle', 440, 660, 0.02, 0.35, 0.2); hiss(t, 'bandpass', 800, 1600, 3, 0.03, 0.3, 0.2); return; }
        const big = sk.fusion || sk.lv >= 60 || sk.kind === 'nova' || sk.kind === 'rain', el = big ? sfxElH : sfxElL, k = big ? 1 : 0.75;
        sndMode(big); el(els[0], t, k); if (els.length > 1 && els[1] !== els[0]) el(els[1], t + 0.03, k * 0.75);
        if (big) tone(t, 'sine', 70, 35, 0.01, 0.35, 0.5);   // 큰 마법은 바닥 울림
      }
      function sfxDice(end) {   // v362 스킬 창 강화 주사위: 굴러가는 '달각달각' · 멈출 때 '탁' + 맑은 '띵띵'
        const ac = sndCtx(); if (!ac) return; const t = ac.currentTime + 0.005, r = () => 0.85 + Math.random() * 0.3;
        if (!end) { sndMode(false); for (let i = 0; i < 3; i++) { const q = t + i * 0.018 + Math.random() * 0.01; hiss(q, 'bandpass', 2600 * r(), 2200 * r(), 3, 0.001, 0.035, 0.55); tone(q, 'triangle', 1100 * r(), 700, 0.001, 0.04, 0.18); } return; }
        sndMode(true); tone(t, 'sine', 170, 60, 0.003, 0.2, 0.85); hiss(t, 'lowpass', 1400, 300, 0.8, 0.002, 0.09, 0.6);
        sndMode(false); tone(t + 0.1, 'triangle', 880, 880, 0.005, 0.22, 0.3); tone(t + 0.2, 'triangle', 1320, 1320, 0.005, 0.32, 0.3);
      }
      function sfxBoom() { if (!sndGap('boom', 300)) return; const ac = sndCtx(); if (!ac) return; const t = ac.currentTime + 0.005; sndMode(true); tone(t, 'sine', 70, 25, 0.005, 1.1, 1); tone(t, 'triangle', 55, 28, 0.005, 0.9, 0.4); hiss(t, 'lowpass', 600, 80, 0.7, 0.005, 0.9, 0.8); }   // 보스 처치
      function sfxToggle() { SND.muted = !SND.muted; try { localStorage.setItem('gogogogo.sfxMuted', SND.muted ? '1' : '0'); } catch (e) { /* noop */ } if (SND.muted && SND.ac) SND.ac.suspend().catch(() => {}); syncSfx(); say(SND.muted ? '효과음을 껐어요' : '효과음을 켰어요'); }
      /* v274 타격감 3종 (선생님 12/4 쇼츠 「때리는 맛 없는 게임, 이것만 켜 보세요」)
       *  ① 히트 스톱: 맞는 순간 화면을 아주 잠깐 멈춤 (보통 0.04초 · 약점 0.06 · 치명 0.09 · 영상은 0.1초) · 연속으로 맞혀도 끊기지 않게 0.25초에 한 번만 (치명은 0.12초)
       *  ② 넉백: 일반 몬스터를 내 반대쪽으로 0.12초 동안 밀어냄 (보통 14점 · 치명/약점 30점) · 보스·사방신·넉백 면역은 예전처럼 제자리 움찔만
       *  ③ 쇼크웨이브: 맞은 자리에서 흰 고리 + 바닥 고리가 퍼짐 (치명·약점·보스일수록 크게)
       *  ④ 마지막 한 방: 보스를 쓰러뜨리면 0.7초 동안 0.3배 느리게 + 큰 쇼크웨이브 (killMon) */
      const HITFX = { stop: 0.04, stopWeak: 0.06, stopCrit: 0.09, gap: 0.25, gapCrit: 0.12, kb: 14, kbBig: 30, kbT: 0.12, slow: 0.7, slowK: 0.3 };
      function punch(m, crit, weakHit, fq, col) {
        const now = performance.now(), big = crit || weakHit;
        if (now - (G.hsAt || 0) > (crit ? HITFX.gapCrit : HITFX.gap) * 1000) { G.hitstop = Math.max(G.hitstop || 0, crit ? HITFX.stopCrit : weakHit ? HITFX.stopWeak : HITFX.stop); G.hsAt = now; }
        if (crit) G.shake = Math.max(G.shake, 4);
        sfxHit(crit, weakHit, m.boss);   // v275 타격음
        const canKb = !m.boss && m.def.kind !== 'boss' && fq !== 0 && !m.def.noFx && !m.def.noKnock && !m.def.fxQ && !m.hidden && !m.dummy;
        if (canKb) { const a = Math.atan2(m.y - G.py, m.x - G.px), d = big ? HITFX.kbBig : HITFX.kb, v = d / HITFX.kbT; m.kb = { vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: HITFX.kbT }; }
        const big2 = crit || weakHit || m.boss;   // v276 렉 줄이기: 고리는 0.1초에 4개까지 (치명·약점·보스는 늘) · 보통 타격은 바닥 고리 없이 공중 고리만
        if (big2 || (now - (G.shkT || 0) > 100 ? (G.shkT = now, G.shkN = 1) : ++G.shkN) <= 4) Fx.shock(m.x, m.y - m.spr.h / 2, big2 ? m.y : null, (crit ? 0.8 : weakHit ? 0.55 : 0.25) + (m.boss ? 0.15 : 0), col);
      }
      function hitMon(m, base, els, opt) {
        if (m.dead) return 0;
        if (m.ysInv) { immTxt(m, '무적!', '#FF4A8A'); return 0; }
        if (m.jd) { immTxt(m, '시전 중 무적!', '#FFD23F'); return 0; }
        if (m.def.noFusion && els && els.fu) { immTxt(m, '융합 마법 무효!', '#FFD23F'); return 0; }   // v224 선생님 11/28: 진주성 왜장 3명 · 우키타는 융합 마법이 통하지 않음 (기본 마법·평타만)   // v224 우키타 즉사기 시전 4초
        if (m.def.cjRule) { const cr = m.def.cjRule, e = els || []; const ok = cr.only ? e.some(x => cr.only.includes(x)) : cr.basic ? (e.length > 0 && !e.fu) : cr.fu ? !!e.fu : true;   // v269 선생님 12/1: 요괴 장군마다 통하는 공격이 다름
          if (!ok) { immTxt(m, '통하지 않는다! (' + cjHint(m.def) + ')', m.def.light || '#FFD23F'); return 0; }
          const F = S.cjFound || (S.cjFound = {}), K = m.def.cjKey;
          if (cr.only) { const got = Array.isArray(F[K]) ? F[K] : (F[K] = []), nw = e.filter(x => cr.only.includes(x) && !got.includes(x)); if (nw.length) { got.push(...nw); float(m.x, m.y - m.spr.h - 50, '약점을 찾았다! ' + cjHint(m.def), '#FFE45C', true); } }
          else if (!F[K]) { F[K] = 1; float(m.x, m.y - m.spr.h - 50, '약점을 찾았다! ' + cjHint(m.def), '#FFE45C', true); } }
        if (m.inv2 > 0) { immTxt(m, m.def.cjBoss ? (m.hidden || (m.cast && m.cast.k === 'burrow') ? '물속에 잠겨 있다!' : '여의주의 힘! (무적)') : '죽지 않는다!', '#FF4A3A'); return 0; }   // v173 죽지 않는 분노   // v173 와키자카: 왜선이 둘러싼 10초 동안 무적
        if (m.pvp) return duelHit(m, base, els, opt);   // v143 결투 상대
        opt = opt || {};
        const diff = m.lvl - S.lv, lvF = diff > 0 ? Math.max(0.4, 1 - 0.06 * diff) : 1 + Math.min(0.3, -diff * 0.03);
        let dmg = (base * rand(0.9, 1.1) * (1 + ((ST.dmg || 0) + (G.tailT > 0 ? ST.setTail || 0 : 0) + uiDmg(false) + gyDmg(false) + bkAtk(false)) / 100) - m.mdef * 0.5) * lvF;   // v262 의병 ①③   // v44 힘 → 주는 피해 +% · v255 순풍
        if ((els || []).some(e => ELEM[e].fx === 'heavy')) dmg *= 1.2;
        if (m.curse > 0) dmg *= 1.2;   // v87 저주 걸린 적
        if (G.awLamp > 0) dmg *= 1 + TG.AW.lamp.dmg; if (G.awHide > 0) dmg *= 1 + TG.AW.hide.dmg; if (petOn('eye')) dmg *= 1 + G.petP.dmg * pvpK(); if (petOn('stop')) dmg *= 1 + G.petP.dmg * pvpK();   // v328 천 개의 눈·요괴왕 펫   // v328 구슬 각성 세 등불·그림자 숨기
        const imm = m.def.immune;   // v150 사신의 땅: 사방신 = 자기 속성(기본·융합 마법에 그 속성) 피해 0 · 광개토대왕 = 왕을 죽인 검이 없으면 0, 있으면 ×1 (v171 · 예전 ×2)
        if (imm === 'all') { if (!kingSwordOn()) { immTxt(m, '무효! (어떤 공격도 통하지 않는다)', '#FFD23F'); return 0; } }   // v171 선생님 11/20: 왕을 죽인 검 피해 ×2 → ×1 (너무 쉽게 잡음 · 검이 있어야 피해가 들어가는 것만 남김)
        if (m.def.bsBoss && bsWpnEn() < BS.minEn) { immTxt(m, `무효! 무기가 +${BS.minEn}강 이상이어야 피해가 들어가요 (지금 +${bsWpnEn()})`, '#FFD23F'); return 0; }   // v309 선생님 12/11: 히데요시 = 무기 +12강 이상만
        else if (Array.isArray(imm)) { const hit = (els || []).find(e => imm.includes(e)); if (hit) { immTxt(m, ELEM[hit].name + ' 무효!', ELEM[hit].color); return 0; } }   // v177 이순신 던전 장수: 원소 2가지 무시 (융합 마법에 들어 있어도)
        else if (imm && (els || []).includes(imm)) { immTxt(m, '무효!', ELEM[imm].color); return 0; }
        let weakHit = false;
        if (m.el && !m.def.immune) { if ((els || []).includes(m.el)) dmg *= D.HELL.resist; if ((els || []).includes(D.HELL.weak[m.el])) { dmg *= D.HELL.weakMul; weakHit = true; } }   // v69 저승 몬스터 속성: 같은 원소 ×0.7 · 약점 ×1.3
        const crit = Math.random() < ST.crit / 100 || petOn('eye'); if (crit) dmg *= ST.critD || D.STAT.critDmg;
        if (m.def.cjRule) dmg *= (1 - m.def.cjRule.cut) * (1 - (m.cjCut || 0));
        if (m.def.bsK || m.bsObj || m.bsGuard) dmg = bsDmg(m, dmg, els);   // v309 부산 층 풀이
        if (m.def.tgBoss) { dmg = tgDmg(m, dmg); if (dmg <= 0) return 0; }   // v324 시간의 틈 맵 보스 장치
        if (m.def.drRule) dmg = drDmg(m, dmg);   // v301 동래 장수 위치형 약점
        if (m.def.cjBoss) { if (m.ifc && Math.sign(G.px - m.x) === m.ifc) { dmg *= 0.7; immTxt(m, '비늘! −30% (꼬리 쪽을 노려요)', '#9AE6FF'); } if (m.cjDown > 0) dmg *= 2;   // v295 이무기 비늘(정면) · 승천 실패로 떨어지면 ×2
          const q = (m.cjQ || CJ.DOOM)[0]; if (q && m.hp - dmg < m.max * q.at - 1) dmg = Math.max(1, Math.round(m.hp - (m.max * q.at - 1))); }   // 즉사기 단계를 건너뛰지 않게   // v269 받는 피해 −20·30·40% · 불가사리 쇠 삼키기 −5%씩
        dmg = Math.max(1, Math.round(dmg));
        if (m.dummy) return dummyHit(m, dmg, crit, weakHit, els);   // v144 훈련장 허수아비
        if (m.hidden) return 0; dmg = monGuard(m, dmg); if (dmg <= 0) return 0;   // v173 땅속·방패·보호막
        if (m.def.jjBoss) { const q = (m.jjQ || JJ.DOOM)[0]; if (q && m.hp - dmg < m.max * q.at - 1) dmg = Math.max(1, Math.round(m.hp - (m.max * q.at - 1))); }   // v224 즉사기 단계를 건너뛰지 않게
        m.hp -= dmg; m.flash = 0.12; m.aggro = true; const fq = m.def.noFx ? (kingSwordOn() ? 0.25 : 0) : (m.def.fxQ || 1); m.knock = fq === 0 || m.def.noFx || m.def.noKnock ? 0 : (m.x < G.px ? -1 : 1) * (crit ? 6 : 3) * (m.def.fxQ || m.def.noFx ? fq : m.boss ? 1 / 3 : 1); /* v146 보스는 맞아도 1/3 만 움찔 (선생님 11/14) · v149 광개토대왕은 안 움찔 */
        const elc = els && els.length ? Fx.pal(els[0])[1] : '#FFFFFF';
        G.texts.push({ x: m.x + rand(-8, 8), y: m.y - m.spr.h - 4, text: (crit ? '치명! ' : '') + (weakHit ? '약점! ' : '') + dmg, color: crit ? '#FFD23F' : elc, t: 0, big: crit, dmg: true });
        Fx.hit(m.x, m.y - m.spr.h / 2, els, crit);
        punch(m, crit, weakHit, fq, elc);   // v274 타격감 3종 (히트 스톱 · 넉백 · 쇼크웨이브)
        gustTry(m, opt);   // v255 바람 사냥꾼 ② 돌풍
        if (els && els.length) gyNote(m, opt); imPsn(m, dmg, opt);   // v272 가야금 음표 · 비늘 검 독
        (els || []).forEach(e => {
          const fx = ELEM[e].fx;
          if (m.def.noCC && fx !== 'holy') { if (fx !== 'heavy' && !m.ccTxt) { m.ccTxt = 1; setTimeout(() => { m.ccTxt = 0; }, 1500); float(m.x, m.y - m.spr.h - 30, '상태 이상 무시!', '#FF4A8A'); } return; }   // v177 와키자카
          if ((fq === 0 && fx !== 'holy') || (m.def.noFx && (fx === 'push' || fx === 'stun'))) return;   // v152 광개토대왕: 넉백·기절은 검을 껴도 안 걸림 (선생님 11/16 05:47)   // v152 광개토대왕 넉백은 검을 껴도 안 걸림 (선생님 11/16 05:41)   // v152 광개토대왕: 넉백·상태 이상 안 걸림 (왕을 죽인 검을 끼면 1/4) · 빛 회복은 나에게 오는 것이라 그대로
          const q = (m.def.fxQ || m.def.noFx) ? fq : 1;   // v152 사방신·(검 낀) 광개토대왕 = 1/4 (시간·거리)
          if (fx === 'burn') m.burn = { t: 3 * q, dps: dmg * 0.12, tick: 0.5 };
          else if (fx === 'slow') m.slow = 2.5 * q;
          else if (fx === 'stun' && !opt.noStun) m.stun = q < 1 ? 0.7 * q : m.boss ? 0.25 : 0.7;
          else if (fx === 'push') { if (m.def.noKnock) return; const a = Math.atan2(m.y - G.py, m.x - G.px), k = q < 1 ? 46 * q : m.boss ? 8 / 3 : 46; /* v146 보스 밀어내기 1/3 · v152 사방신 1/4 */ moveMon(m, Math.cos(a) * k, Math.sin(a) * k); }
          else if (fx === 'holy') S.hp = Math.min(ST.hp, S.hp + Math.max(1, Math.round(dmg * 0.03)));
          else if (fx === 'curse') m.curse = 4 * q;   // v87 어둠: 4초 동안 받는 피해 +20%
        });
        if (m.def.ysBoss && !m.ysPh && m.hp <= m.max * 0.1) { ysNavStart(m); return dmg; }
        if (m.def.undying && !m.undyUsed && m.hp <= 0) { m.hp = 1; m.undyUsed = true; m.inv2 = m.def.undyT || 4; float(m.x, m.y - m.spr.h - 26, m.def.jjBoss ? '총대장의 군기! (5초 무적)' : m.def.cjBoss ? '여의주의 힘! (5초 무적)' : '죽지 않는 분노!', '#FF4A3A', true); Fx.nova(m.x, m.y - 40, 120, ['fire', 'fire']); G.shake = 10; return dmg; }   // v173 피 1에서 4초 무적   // v173 와키자카 피 10% → 속박 + 왜선 대포
        if (m.hp <= 0) killMon(m);
        return dmg;
      }
      function killMon(m) {
        if (m.ptR && G.party && G.party.sync === 'guest') { m.hp = 0; m.pend = performance.now(); return; }   // v372 파티원 쪽: 죽음은 방장이 정함
        if (m.isClone) { m.dead = true; Fx.death(m.x, m.y - 40, m.def.colors, false); float(m.x, m.y - 80, '가짜였다!', '#9AE6FF'); return; }
        if (m.def.tgBoss && tgUndie(m)) return;   // v324 망령: 3초 뒤 되살아남   // v173 분신 (보상 없음)
        if (m.def.undying && !m.undyUsed) { m.dead = false; m.hp = 1; m.undyUsed = true; m.inv2 = m.def.undyT || 4; return; }
        if (m.def.egg && !m.eggUsed) { m.dead = false; m.eggUsed = true; m.eggT = 6; m.cast = null; m.slam = null; m.hp = Math.round(m.max * 0.2); float(m.x, m.y - m.spr.h - 30, '알이 되었다! 6초 안에 깨세요', '#FF9A3D', true); return; }   // v173 59 알 부활
        if (m.def.ysBoss && !m.ysPh) { ysNavStart(m); return; }   // v173 불 등으로 한 번에 쓰러져도 먼저 왜선 단계
        if (m.dgRole === 'boss' && dgTierRaw()) { const k = dgKeyOf(G.map.M), t = dgTierRaw(); if (k) { S.dgClr = S.dgClr || {}; if (dgClr(k) < t) { S.dgClr[k] = t; markDirty(true); if (t < 3) say(`${DGT.dg[k].name} Lv${t + 1} 이 열렸어요!`, 3.5); } } }   // v358 단계 깸 · v360 왜선 단계·알 부활 뒤로 옮김 (진짜로 쓰러졌을 때만)
        if (m.dgRole === 'boss' && dgTierRaw() === 3) { const k = dgKeyOf(G.map.M); if (k && (k !== 'hell' || G.map.M.gate === 10)) { S.dg3 = S.dg3 || {}; if (!S.dg3[k]) { S.dg3[k] = Date.now(); markDirty(true); setTimeout(() => orbSync(true), 2500); } } }   // v358 Lv3 보스 = 구슬
        m.dead = true; m.respawn = m.boss ? (CFG.bossRespawnSec || 30) : (CFG.respawnSec || 3); S.kills++;
        if (ST.setKillHeal && !m.dummy && !G.dead && S.hp > 0) { const hh = Math.round(ST.hp * ST.setKillHeal / 100); S.hp = Math.min(ST.hp, S.hp + hh); G.texts.push({ x: G.px, y: G.py - 70, text: '+' + hh, color: '#7DFFC4', t: 0 }); }   // v262 의병 ② 잡으면 체력 5%
        if (ST.setTail && !m.dummy) { if (!(G.tailT > 0)) { float(G.px, G.py - 90, '순풍!', '#9EDCFF'); Fx.burst(G.px, G.py - 28, 12, Fx.pal('wind')); } G.tailT = (D.SETS.wh || {}).tailSec || 5; }   // v255 바람 사냥꾼 ③ 순풍
        if (m.boss || m.def.kind === 'boss') { const bk = m.def.name; if (bk && !m.allRoom) { const W = S.bossWon || (S.bossWon = {}); W[bk] = Math.max(W[bk] || 0, m.lvl || 1); } }   // v174 Fight 보스 도전 열림   // v43 다시 나오는 시간 단축
        if (G.map.M.hell) hellKill(m);   // v69 저승 단계 진행
        if (G.map.M.sx) sasinKill(m);   // v150 사신의 땅
        if (G.map.M.ys) ysKill(m);   // v172 이순신 장군님 던전
        if (G.map.M.jj) jjKill(m);   // v224 진주성 던전
        if (G.map.M.cj) cjKill(m);   // v269 탄금대 용소
        if (G.map.M.dr) drKill(m);   // v301 동래성
        if (G.map.M.bs) bsKill(m);   // v309 부산
        if (G.map.M.tg) tgKill(m);   // v324 시간의 틈
        const low = m.lvl < S.lv - 10 ? 0.2 : 1, sh = ptShare(m), PS = !!(G.party && G.party.sync === 'host'), mateD = [];   // v372 파티: 내가 준 피해 비율만큼
        const gold = Math.round(m.gold * sh * (1 + (ST.goldP || 0) / 100)); gainExp(Math.round(m.exp * sh * low * (1 + (ST.expP || 0) / 100) * earlyExpK())); S.gold += gold; float(m.x, m.y - m.spr.h - 18, `+${fmtN(gold)}G`, '#FFD23F');
        Fx.death(m.x, m.y - m.spr.h / 2, m.def.colors, m.boss); Fx.coins(m.x, m.y - m.spr.h / 2, m.boss ? 14 : Math.min(6, 2 + Math.floor(m.gold / 40)));
        if (m.boss) { G.shake = 10; G.flash = 0.35; G.hitstop = 0.12; G.slowmo = HITFX.slow; sfxBoom(); Fx.shock(m.x, m.y - m.spr.h / 2, m.y, 1, '#FFE45C'); setTimeout(() => Fx.shock(m.x, m.y - m.spr.h / 2, m.y, 1, '#FFFFFF'), 160); if (!m.def.cjBoss) G.title = { t: 0, text: '보스 처치!', sub: m.name }; }   /* v295 이무기는 이긴 화면 글(보상)을 그대로 */   // v274 마지막 한 방 슬로 모션 + 큰 쇼크웨이브
        // 떨어뜨리는 물건
        const M = G.map.M, t = M.dropR != null ? M.dropR : M.region, k = ((M.dropNo || M.no) - 1) % 10, drops = [];   // v134 특별 지역은 고른 몬스터의 사냥터 기준
        // v60 장비는 떨어질 때마다 새 장비(옵션 무작위) · 드랍률 올림: 보통 6% · 정예 2.5%(사냥터 4번째부터) · 물약 10%
        //  보스: 장비 1개 + 25% 로 1개 더 · 마지막 보스(사냥터 90) 35% 전설 · 마지막 사냥터 3곳(98~100) 0.3% 전설
        const gear = (rare, boss, tt) => { tt = tt == null ? t : tt; const ids = D.GEAR_BASE.filter(id => { const it = ITEMS[id]; return it.tier === tt && (tt >= 9 || it.rare === rare); }); const u = newUid(); S.gear[u] = { b: pick(ids), en: 0, q: rollQ(), op: rollOpts(tt, optCount(rare, boss, tt >= 9)) }; return regGear(u, S.gear[u]); };
        // v372 파티(방장 쪽): 확률 × 1.5 로 굴리고 나온 것을 번갈아 (파티원 몫은 mateD 로 보냄) · 파티가 아니면 예전과 똑같음
        const put = sp => { if (PS) { G.party.turn = !G.party.turn; if (G.party.turn) { mateD.push(sp); return; } } const id = typeof sp === 'string' ? sp : gear(sp[1], sp[2], sp[3]); if (id) drops.push(id); };
        const roll = (p, sp) => { for (let n = ptRollN(p); n > 0; n--) put(typeof sp === 'function' ? sp() : sp); };
        if (m.boss) {
          roll(1, () => ['g', Math.random() < 0.5, true, t]); roll(0.25, () => ['g', Math.random() < 0.5, true, t]);
          if (M.no === 90) roll(0.35, ['g', true, true, 9]);
          if (M.hell) roll(M.stage === 5 ? 0.5 : 0.15, ['g', true, true, 9]);   // v69 저승 보스: 전설 (대왕 50% · 옥졸·판관 15%)
          roll(1, 'hp' + (t + 1)); roll(1, 'hp' + (t + 1)); roll(1, 'mp' + (t + 1)); S.bosses[M.id] = (S.bosses[M.id] || 0) + 1; bossReward();
        } else {
          roll(0.06, ['g', false, false, t]);
          if (k >= 3) roll(0.025, ['g', true, false, t]);
          if (t === 8 && k >= 7) roll(0.003, ['g', true, false, 9]);
          roll(0.10, () => (Math.random() < 0.6 ? 'hp' : 'mp') + (t + 1));
        }
        if (SX.on && M.id === SX.swordMap && S.reb >= 1 && Math.random() < (m.boss ? SX.swordRate.boss : SX.swordRate.mob)) { const u = newUid(); S.gear[u] = { b: 'swKing', en: 0, q: rollQ(), op: rollOpts(8, optCount(false, m.boss, false)) }; drops.push(regGear(u, S.gear[u])); }   // v150 왕을 죽인 검
        drops.forEach((id, i) => { const it = ITEMS[id]; if (addItem(id, 1)) setTimeout(() => float(m.x, m.y - m.spr.h - 34 - i * 14, '획득: ' + it.name + (it.grade != null ? ` (${GRADE[it.grade].name})` : ''), it.grade != null ? GRADE[it.grade].color : '#9AE6FF', it.grade === 4), i * 150); });
        if (drops.some(id => ITEMS[id].legend)) { G.title = { t: 0, text: '전설 장비!', sub: drops.map(id => ITEMS[id]).find(it => it.legend).name }; G.flash = 0.4; Fx.levelUp(G.px, G.py); }
        if (drops.some(id => ITEMS[id].slot)) say('장비를 얻었어요! 가방(I)에서 옵션을 보고 입어 보세요');
        if (PS) net.pSend({ t: 'mk', r: roomKey(), i: G.mons.indexOf(m), e: Math.round(m.exp * (1 - sh)), g: Math.round(m.gold * (1 - sh)), lv: m.lvl, b: m.boss && sh < 1 ? 1 : 0, d: mateD });   // v372 파티원 몫
        markDirty(drops.length > 0);   // 얻은 물건은 곧 계정에 저장 (다른 서버·기기에서도 그대로)
      }
      // v330 선생님 12/14: 환생 0번일 때 Lv.1~30 경험치 배율 (Lv.1 400% → 한 레벨마다 약 10%씩 줄어 Lv.30 100%) · Lv.31 부터·환생 뒤는 지금처럼
      function earlyExpK() { const E = D.EARLY_EXP; if (!E || (S.reb || 0) > 0 || S.lv > E.toLv) return 1; return E.from - (E.from - 1) * (Math.max(1, S.lv) - 1) / (E.toLv - 1); }
      function gainExp(n) {
        if (S.lv >= D.MAX_LV) return;
        S.exp += n;
        let up = false;
        while (S.lv < D.MAX_LV && S.exp >= D.F.need(S.lv)) { S.exp -= D.F.need(S.lv); S.lv++; S.sp += CFG.statPerLevel || 2; up = true; }
        if (S.lv >= D.MAX_LV) S.exp = 0;
        if (up) {
          restat(); S.hp = ST.hp; S.mp = ST.mp;
          float(G.px, G.py - 70, `레벨 업! Lv.${S.lv}`, '#FFE45C', true);
          Fx.levelUp(G.px, G.py); G.flash = 0.25;
          const learnable = Object.values(SKILLS).filter(s => s.lv === S.lv);
          if (learnable.length) say(`Lv.${S.lv} — 도술 서원에서 '${learnable[0].name}'을(를) 배울 수 있어요!`, 3.5);
          else say(`스탯 포인트 +${CFG.statPerLevel || 2}! 왼쪽 위 얼굴을 눌러 원하는 스탯을 올려요`, 3.2);
          submitRank(); markDirty(true); if (net) net.retrack();
        }
      }
      // v60 el = 속성(원거리 탄·보스 내려찍기) → 그 속성 방어 % 만큼 줄어듦 · el 없음 = 물리(몸통 박치기) → 물리 방어 %
      /* v87 몬스터 속성 공격 → 나에게 상태 효과 (내 마법보다 약함 · 그 속성 방어 % 만큼 짧아지고 약해짐)
       *  불 화상(3초, 맞은 피해의 24%) · 물 느려짐(2초, 이동 −40%) · 바람 밀려남 · 땅 큰 피해(+15%) · 번개 기절(0.4초, 3초 동안 다시 안 걸림) · 빛 마나 빼앗김(맞은 피해의 20%) · 어둠 저주(3초, 받는 피해 +15%) */
      const PST = { burn: '화상!', slow: '느려짐!', stun: '기절!', push: '밀려남!', curse: '저주!', holy: '마나 빼앗김!' };
      function pStatus(el, dmg, src) {
        if (!el || !ELEM[el] || G.dead) return;
        const fx = ELEM[el].fx, k = Math.max(0.15, 1 - (ST.edefs[el] || 0) / 100), P = G.pst || (G.pst = {});
        let ok = true;
        if (fx === 'burn') P.burn = { t: 3 * k, dps: dmg * 0.08 * k, tick: 0.5 };
        else if (fx === 'slow') P.slow = Math.max(P.slow || 0, 2 * k);
        else if (fx === 'stun') { if ((P.stunImm || 0) > 0) ok = false; else { P.stun = 0.4 * k; P.stunImm = 3; } }
        else if (fx === 'push' && src) { const a = Math.atan2(G.py - src.y, G.px - src.x); for (let i = 0; i < 6; i++) { const nx = G.px + Math.cos(a) * 7 * k, ny = G.py + Math.sin(a) * 7 * k; if (!canStand(G.map, nx, ny)) break; G.px = nx; G.py = ny; } }   // v325 발 양옆까지 확인 (벽 속으로 반쯤 밀려 들어가지 않게)
        else if (fx === 'holy') S.mp = Math.max(0, S.mp - Math.round(dmg * 0.2 * k));
        else if (fx === 'curse') P.curse = Math.max(P.curse || 0, 3 * k);
        else ok = false;
        if (ok && PST[fx]) G.texts.push({ x: G.px, y: G.py - 82, text: PST[fx], color: ELEM[el].color, t: 0 });
      }
      function hitPlayer(dmg0, lvl, el, src) {
        if (G.ptDown) return 0;   // v372 쓰러져 파티원을 기다리는 중
        if (G.inv > 0 || G.dead) return;
        if (godOn()) { if (!(G.godT > 0)) { G.godT = 0.6; G.texts.push({ x: G.px, y: G.py - 64, text: '무적', color: '#FFD23F', t: 0 }); } return 0; }   // v176 무적 아이디
        if (G.ysNav && G.ysNav.bless && !G.ysNav.done) return;   // v173 거북선 방패 안 = 무적
        if (G.yiGuard && G.yiGuard.t > 0) { if (!(G.spTxT > 0)) { G.spTxT = 0.5; G.texts.push({ x: G.px, y: G.py - 64, text: '무적', color: '#FFE27A', t: 0 }); } return 0; }   // v213 이순신 필사즉생
        if (G.sxGuard && G.sxGuard.t > 0 && el && G.sxGuard.els.includes(el)) { if (!(G.spTxT > 0)) { G.spTxT = 0.4; G.texts.push({ x: G.px, y: G.py - 64, text: ELEM[el].name + ' 무시!', color: ELEM[el].color, t: 0 }); } return 0; }   // v213 사방신의 수호
        if (bkDodge(src)) return 0;   // v310 천자문 책갑 글자 방패 · 흑의장군 회피
        if (G.awHide > 0 && !(src && src.pvp)) return 0;   // v328 구슬 각성 그림자 숨기
        const diff = lvl - S.lv, lvF = src && src.pvp ? 1 : diff > 0 ? 1 + 0.08 * diff : Math.max(0.5, 1 + 0.05 * diff);   // v187 선생님 11/23: 결투(PvP)는 레벨 차이 보정 없음 (몬스터는 그대로 +8% · −5%)
        let dmg = (dmg0 * rand(0.9, 1.1) - ST.def * 0.5) * lvF;
        dmg *= 1 - (el ? (ST.edefs[el] || 0) : ST.pdef) / 100;
        if (G.shield) dmg *= 1 - G.shield.pow;
        if (G.awShield > 0 && !(src && src.pvp)) dmg *= 1 - TG.AW.shield.cut;   // v328 구슬 각성 사방신 방패
        if (petOn('wall')) dmg *= 1 - G.petP.cut * (src && src.pvp ? 0.5 : 1);   // v328 거인 요괴 펫
        if (ST.swordOn) dmg *= 1 - D.STAT.sword.dmgCut;   // v237 검을 끼면 받는 피해 −15%
        if (ST.setDr) dmg *= 1 - ST.setDr / 100 * (src && src.pvp ? 0.5 : 1);   // v252 세트 ① 받는 피해 감소 (대전은 절반)
        if (G.rallyT > 0) dmg *= 1 - ((D.SETS.ui || {}).rallyDr || 30) / 100 * (src && src.pvp ? 0.5 : 1);
        if (ST.setNoteDr && (G.notes || 0) >= ((D.SETS.gy || {}).noteDrAt || 6)) dmg *= 1 - ST.setNoteDr / 100 * (src && src.pvp ? 0.5 : 1);   // v272 가야금 ② 음표 6개 이상 받는 피해 −10%   // v262 의병 ③ 받는 피해 −30%
        if (el && ELEM[el] && ELEM[el].fx === 'heavy') dmg *= 1.15;   // v87 땅 속성 공격
        if (G.pst && G.pst.curse > 0) dmg *= 1.15;   // v87 저주 걸린 나
        if (ST.setStand && (G.standT || 0) >= ((D.SETS.dr || {}).standSec || 2)) dmg *= 1 - ST.setStand / 100 * (src && src.pvp ? 0.5 : 1);   // v302 동래성 수성 ② 제자리
        if (G.map && G.map.M.bs === 'boss' && !(src && src.pvp)) dmg = Math.min(dmg, ST.hp * BS.hitCap);
        if (G.tgK && G.map && G.map.M.tg === 'boss') { if (G.tgK.counter > 0) { if (!(G.spTxT > 0)) { G.spTxT = 0.4; G.texts.push({ x: G.px, y: G.py - 64, text: '반격!', color: '#FFE45C', t: 0 }); } return 0; } if (G.tgK.shield > 0) dmg *= 0.5; dmg = Math.min(dmg, ST.hp * TG.K.hitCap); }   // v327 요괴왕 방: 반격 중 무적 · 한 번 피해 ≤ 최대 체력 10% (즉사기 빼고)   // v325 선생님 12/13 「히데요시 데미지 살짝만 줄이자 · 두 방에는 죽게」 → 천수각에서 한 번에 받는 피해 = 최대 체력의 60% 까지
        dmg = Math.max(1, Math.round(dmg));
        { const sm = src && (src.src || src); if (sm && sm.drainT > 0 && sm.max) { sm.hp = Math.min(sm.max, sm.hp + Math.round(sm.max * 0.01)); float(sm.x, sm.y - sm.spr.h - 20, '흡혈', '#FF4A3A'); }   // v173 흡혈 · 3중첩 · 데스마크
          if (sm && sm.def && sm.def.stack) { G.stackN = (G.stackN || 0) + 1; if (G.stackN >= 3) { G.stackN = 0; dmg = Math.round(dmg * 2.5); Fx.nova(G.px, G.py - 30, 70, [sm.el || 'fire', 'fire']); float(G.px, G.py - 100, '표식 폭발!', '#FF4A3A'); } }
          if (G.dmark) G.dmark.acc += dmg;
          if (ST.setRefl && sm && !sm.pvp && !sm.dead && sm.hp > 0 && sm.def) { const rf = Math.max(1, Math.round(dmg * ST.setRefl / 100)); setTimeout(() => { if (!sm.dead && G.mons.includes(sm)) { const d2 = hitMon(sm, rf, [], { refl: true }); if (d2) float(sm.x, sm.y - (sm.spr ? sm.spr.h : 40) - 30, '되돌림', '#3DE0D0'); } }, 0); } }   // v252 세트 ② 되돌림 (몬스터만)
        if (G.petShell && G.petShell.hp > 0) { const ab = Math.min(G.petShell.hp, dmg * (src && src.pvp ? 0.5 : 1)); G.petShell.hp -= ab; dmg = Math.max(0, Math.round(dmg - ab)); }   // v328 철갑 고래 펫 보호막
        if (G.setSh && G.setSh.hp > 0) { const ab = Math.min(G.setSh.hp, dmg * (src && src.pvp ? 0.5 : 1)); G.setSh.hp -= ab; dmg = Math.max(0, Math.round(dmg - ab)); G.texts.push({ x: G.px, y: G.py - 84, text: '보호막 −' + Math.round(ab), color: '#7FF5E6', t: 0 }); if (G.setSh.hp <= 0) G.setSh = null; if (!dmg) { G.inv = 0.2; return 0; } }   // v252 세트 ③ 보호막
        S.hp -= dmg; G.inv = 0.35; G.lastHit = 0; G.hurt = 0.22; G.shake = Math.max(G.shake, 3);
        G.texts.push({ x: G.px + rand(-8, 8), y: G.py - 64, text: '-' + dmg, color: el ? ELEM[el].color : '#FF6A6E', t: 0, dmg: true, hurt: true }); vib(dmg > ST.hp * 0.15 ? 60 : 25);
        Fx.hit(G.px, G.py - 28, [el || 'fire'], false);
        drSetHit(dmg, src);   // v302 동래성 수성 ① 기왓장 · ③ 반격 모으기
        if (petOn('drain') && !G.dead) S.hp = Math.min(ST.hp, S.hp + Math.round(dmg * G.petP.ratio * (src && src.pvp ? 0.5 : 1)));   // v328 불가사리 펫
        if (undySave()) return dmg;   // v224 불사 (즉사기는 못 막음)
        if (petRevive()) return dmg;   // v328 망령 요괴 펫 「한 번 더」
        uiRallyCheck();   // v262 의병 ③ 체력 30% 아래
        bkMemCheck();   // v310 흑의장군 ③ 첫 싸움의 기억
        if (S.hp <= 0) { S.hp = 0; die(); return dmg; }
        if (el && !(G.undyT > 0)) pStatus(el, dmg, src);   // v235 갑옷이 살려 준 공격(과 무적 동안)은 화상 등 안 걸림
        return dmg;
      }
      function undySave() {   // v235 진주성의 무한 갑옷: 체력이 0 이하가 되면 (때림·화상 모두) 체력 1 + 2초 무적 · 쿨 5분
        if (!(S.hp <= 0 && ST.undy > 0 && Date.now() >= (S.undyAt || 0) + 300000) || G.dead) return false;
        const uT = Math.min(2, ST.undy); S.hp = 1; G.inv = uT; G.undyT = uT; if (G.pst) G.pst.burn = null; S.undyAt = Date.now(); G.title = { t: 0, text: '진주성의 무한 갑옷!', sub: `${uT}초 동안 무적 · 5분 뒤 다시 쓸 수 있어요` }; Fx.levelUp(G.px, G.py); G.flash = 0.4; markDirty(false); return true;
      }
      function die() {
        if (G.ptDown || G.dead) return;   // v372 이미 쓰러짐
        if (godOn()) { S.hp = Math.max(1, ST.hp); return; }   // v176 무적 아이디는 쓰러지지 않음
        if (G.duel) { duelLose('ko'); return; }   // v143 결투에서 쓰러짐 = 패배 (경험치 안 잃음)
        if (ptCanDown()) { G.ptDown = { at: performance.now() }; S.hp = 0; G.keys = {}; G.btnDown = {}; G.joy = null; ptTrack(true); say('💀 쓰러졌어요! 파티원이 곁에 10초 가만히 있으면 살아나요', 4); return; }   // v372 파티: 바로 쓰러짐 창 대신 기다림
        dieNow();
      }
      function dieNow() {   // v372 원래 쓰러짐 (경험치 5% · 죽음의 위험 · 부활 장소)
        G.ptDown = null;
        G.dead = true; ptTrack(true); const loss = Math.round(D.F.need(S.lv) * (CFG.deathExpLoss || 0.05));
        const bsDie = !!(G.map && G.map.M.bs); if (bsDie) { S.bsg = [0, 0, 0, 0]; S.bsQuiet = [0, 0, 0, 0]; G.bsPend = null; G.bsAlarm = null; G.bsSpot = {}; G.bsBurn = {}; save(true); }   // v309 선생님 12/11: 부산왜성에서 쓰러지면 처음부터 (이긴 층 기록 지움)
        S.exp = Math.max(0, S.exp - loss);
        const risk = deathRisk(), gone = risk ? vaporize() : [];
        if (gone.length) { restat(); S.hp = 0; save(true); }   // 바로 저장 (새로 고침으로 피하지 못하게)
        openPanel('dead', { loss, risk, gone, bs: bsDie });
      }
      /* v145 죽음의 위험: 권장 Lv.101 이상 사냥터(저승 관문 · 지도 만들기 Lv.101~)에서 쓰러지면
       *  착용 장비 · 가방 속 장비가 하나하나 CFG.deathVanish(2%) 확률로 증발. 사냥터 1~100 은 아무것도 안 사라짐 */
      const deathRisk = () => { const M = G.map && G.map.M; return !!(M && M.kind === 'field' && !M.arena && !M.train && (M.rec || 0) >= (CFG.deathRiskLv || 101)); };
      function vaporize() {
        const p = CFG.deathVanish != null ? CFG.deathVanish : 0.02, gone = [];
        Object.keys(S.eq).forEach(slot => { const id = S.eq[slot]; if (id && ITEMS[id] && ITEMS[id].slot && Math.random() < p) { gone.push({ id, where: '착용' }); delete S.eq[slot]; } });
        S.inv.slice().forEach(x => { const it = ITEMS[x.id]; if (!it || (!it.slot && !it.vanish)) return; /* v223 원석도 (창고는 안전) */ let k = 0; for (let i = 0; i < x.n; i++) if (Math.random() < p) k++; for (let i = 0; i < k; i++) { takeItem(x.id, 1); gone.push({ id: x.id, where: '가방' }); } });
        return gone;
      }

      /* ---------- 마법 쓰기 ---------- */
      /* v238 선생님 11/29: 큰 보스는 그림(키 300 등)에 비해 맞는 곳이 가운데 동그라미뿐이라 발·머리·옆을 맞혀도 안 들어감
       * v239 선생님 11/29: 보스 58마리 모두 → 그림에서 색이 칠해진 곳(10px 칸)을 그대로 맞는 곳으로 (좌우 돌아봄·떠 있음·기준점 ax 반영)
       *  그림이 아직 없으면 세로 캡슐(발끝~머리, 너비 = 그림 너비 26%) · 일반 몬스터는 그대로 (가운데 동그라미) */
      const MASK_G = 10, MASK_R = 7;
      function bodyMask(m) {
        const sp = m.spr; if (!sp || sp.wait || !sp.img) return null; if (sp._mask !== undefined) return sp._mask;
        try {
          const W = Math.max(1, Math.round(sp.w)), H = Math.max(1, Math.round(sp.h)), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
          const c = cv.getContext('2d'); c.drawImage(sp.img, 0, 0, W, H); const a = c.getImageData(0, 0, W, H).data, cells = [];
          for (let y = 0; y < H; y += MASK_G) for (let x = 0; x < W; x += MASK_G) {
            let on = 0; for (let yy = y; yy < Math.min(H, y + MASK_G) && !on; yy += 3) for (let xx = x; xx < Math.min(W, x + MASK_G); xx += 3) if (a[(yy * W + xx) * 4 + 3] > 60) { on = 1; break; }
            if (on) cells.push([x + MASK_G / 2, y + MASK_G / 2 - H]);   // y: 발(0) 위로 음수
          }
          const xs = cells.map(q => q[0]), ys = cells.map(q => q[1]);
          sp._mask = cells.length ? { cells, W, H, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } : null;
        } catch (e) { sp._mask = null; }
        return sp._mask;
      }
      function maskCells(m) {   // 지금 그림 자리 그대로 (보스 몸 칸의 세상 좌표)
        const k = bodyMask(m); if (!k) return null;
        const fs = m._fs || 1, ax = (m.def.ax || 0.5) * k.W, lift = m.def.float ? 26 : 0;
        return k.cells.map(q => [m.x + (q[0] - ax) * fs, m.y - lift + q[1]]);
      }
      function mPt(m, x, y) {
        const h = m.spr.h || 64;
        if (m.boss && !m.pvp && !m.dummy) {
          const k = bodyMask(m);
          if (k) {   // 멀리 있으면 그림 네모까지 거리로 바로 (계산 줄이기)
            const fs = m._fs || 1, ax = (m.def.ax || 0.5) * k.W, lift = m.def.float ? 26 : 0, xa = m.x + (k.x0 - ax) * fs, xb = m.x + (k.x1 - ax) * fs;
            const bx0 = Math.min(xa, xb), bx1 = Math.max(xa, xb), by0 = m.y - lift + k.y0, by1 = m.y - lift + k.y1, qx = Math.max(bx0, Math.min(bx1, x)), qy = Math.max(by0, Math.min(by1, y));
            if (Math.hypot(x - qx, y - qy) > 80) return { x: qx, y: qy, rad: MASK_R };
          }
          const C = k ? maskCells(m) : null;
          if (C) { let b = C[0], bd = Infinity; for (const q of C) { const d = (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y); if (d < bd) { bd = d; b = q; } } return { x: b[0], y: b[1], rad: MASK_R }; }
          const rb = Math.max(m.r, (m.spr.w || 60) * 0.26), top = m.y - h + rb, bot = m.y - rb;
          if (bot > top) return { x: m.x, y: Math.max(top, Math.min(bot, y)), rad: rb }; return { x: m.x, y: m.y - h / 2, rad: rb }; }
        return { x: m.x, y: m.y - h / 2, rad: m.hr || m.r };
      }
      const mDist = (m, x, y) => { const q = mPt(m, x, y); return Math.hypot(x - q.x, y - q.y) - q.rad; };
      function mBeam(m, ox, oy, dx, dy, len, w) {   // 줄기(beam): 몸 칸 중 하나라도 줄기 안에 들어오면 맞음
        const C = m.boss && !m.pvp && !m.dummy ? maskCells(m) : null;
        const pts = C ? C.map(q => [q[0], q[1], MASK_R]) : (() => { const q0 = mPt(m, m.x, -1e9), q1 = mPt(m, m.x, 1e9), n = q0.y === q1.y ? 1 : 7; return Array.from({ length: n }, (_, i) => [m.x, n === 1 ? q0.y : q0.y + (q1.y - q0.y) * i / (n - 1), q0.rad]); })();
        for (const q of pts) { const mx = q[0] - ox, my = q[1] - oy, along = mx * dx + my * dy, off = Math.abs(mx * dy - my * dx); if (along > -10 && along < len && off < w / 2 + q[2]) return true; }
        return false;
      }
      function nearest(range, from) {
        from = from || { x: G.px, y: G.py - 20 }; let best = null, bd = range;
        G.mons.forEach(m => { if (m.dead) return; const d = m.boss ? Math.max(0, mDist(m, from.x, from.y)) : Math.hypot(m.x - from.x, m.y - m.spr.h / 2 - from.y); if (d < bd) { bd = d; best = m; } });   // v238 큰 보스는 그림 겉면까지 거리
        return best;
      }
      function aimDir(range) {
        const m = nearest(range); if (m) { const q = mPt(m, G.px, G.py - 20), a = Math.atan2(q.y - (G.py - 20), q.x - G.px); return [Math.cos(a), Math.sin(a)]; }   // v238 보스는 가장 가까운 몸 쪽으로
        const l = Math.hypot(G.fx, G.fy) || 1; return [G.fx / l, G.fy / l];
      }
      const FKEY = ['Q', 'W', 'E', 'R'];
      // slot: 0~3 = 기본 마법(1~4), 4~7 = 융합 마법(Q W E R)
      const rebCd = (n) => { const R = D.REBIRTH; return Math.min(R.cdCap, Math.max(0, n == null ? S.reb || 0 : n) * R.cdCut); };   // v305 선생님 12/10: 환생 1번마다 마법 쿨타임 −0.5% · 최대 −20% (퍼센트 값)
      const cdK = () => (ST && ST.swordOn ? 1 - D.STAT.sword.cdCut : 1) * (ST && ST.setCdCut ? 1 - ST.setCdCut / 100 : 1) * (1 - rebCd() / 100);   // v305 환생 몫도 곱함   // v237 검을 끼면 마법 쿨타임 −20% · v261 현자 ② −10% (곱함)
      function cast(slot) {
        if (G.ptDown) return 0;   // v372 쓰러져 파티원을 기다리는 중
        const fu = slot >= 4, id = fu ? S.fslots[slot - 4] : S.slots[slot];
        if (!id) { say(fu ? `${FKEY[slot - 4]} 칸이 비어 있어요. 마법 창(K)에서 융합 마법을 넣어 주세요` : `${slot + 1}번 칸이 비어 있어요. 마법 창(K)에서 넣어 주세요`); return; }
        const sk = skill(id); if (!sk) return;
        const mgK = mgMul(id, slot, sk);   // v361 마법 등급 + 스킬 창 강화
        if (G.pst && G.pst.stun > 0) return;   // v87 기절 중엔 마법 못 씀
        if (G.pst && (G.pst.silence > 0 || G.pst.fear > 0 || G.pst.charm > 0)) { if (!(G.silT > performance.now())) { G.silT = performance.now() + 900; say(G.pst.fear > 0 ? '공포에 질려 마법을 쓸 수 없어요!' : '침묵! 지금은 마법을 쓸 수 없어요', 1.2); } return; }   // v173
        if (G.duel && G.duel.st !== 'fight') return;   // v143 결투 시작 전·끝난 뒤
        if (G.map.M.kind !== 'field' && !G.map.M.train && sk.kind !== 'heal' && sk.kind !== 'shield') {   // v144 훈련장은 공격 마법 됨
          say(G.room ? '건물 안에서는 공격 마법을 쓸 수 없어요' : '마을에서는 공격 마법을 쓸 수 없어요'); return; }
        if ((G.cds[id] || 0) > 0) return;
        if (S.mp < sk.mp) { say('마나가 부족해요 (X: 마나 포션)'); return; }
        { const B = wpnB(); if (B && B.imStaff && Math.random() < B.imStaff / 100 * (G.duel && G.duel.st !== 'end' ? 0.5 : 1)) float(G.px, G.py - 88, '여의주! 마나 그대로', '#9AF0FF'); else S.mp -= sk.mp; }
        if (ST.glyph && !G.glyphSh && Math.random() < ST.glyph / 100 * (G.duel && G.duel.st !== 'end' ? 0.5 : 1)) { G.glyphSh = true; float(G.px, G.py - 100, '글자 방패! (다음 피해 1번 막음)', '#FFE45C'); }   // v310 왕인의 천자문 책갑   // v272 이무기의 여의주 지팡이: 10%(대전 5%) 마나가 줄지 않음
        G.cds[id] = sk.cd * cdK(); sfxCast(sk); Fx.castCircle(G.px, G.py, sk.els, !!sk.fusion || sk.lv >= 60); G.poseK = 'c'; G.poseUntil = performance.now() + 380;   // v79 마법 동작
        G.mot = Fx.motionFor ? Fx.motionFor(sk) : null; G.motEl = sk.els[0];   // v153 마법마다 몸 동작 (vfx.js)
        if (G.mot) { G.poseUntil = performance.now() + Math.max(380, G.mot.dur * 800); if (G.mot.k === 'ult') G.flash = Math.max(G.flash || 0, 0.35); if (G.mot.k === 'slam') setTimeout(() => { G.shake = Math.max(G.shake || 0, 9); }, G.mot.dur * 620); }
        if (net && net.joined) { const [adx, ady] = aimDir(sk.len || 420); net.cast({ id, x: Math.round(G.px), y: Math.round(G.py - 22), dx: +adx.toFixed(2), dy: +ady.toFixed(2) }); }
        const els = sk.fusion ? Object.assign(sk.els.slice(), { fu: true }) : sk.els, col = ELEM[els[0]].color, col2 = ELEM[els[els.length - 1]].light, base = ST.mag * sk.pow * sageMul(sk) * mgK;   // v361 등급·칸 숫자 · v261 현자 ③   // v224 융합 마법 표시 (진주성 왜장·우키타는 융합 마법 피해 0)
        const ox = G.px, oy = G.py - 22;
        Fx.use(sk.fusion ? null : sk.id);   // v102 기본 마법마다 다른 효과
        if (sk.fusion && Fx.useV) { if (Fx.fuAt) Fx.fuAt(G.px, G.py); Fx.useV('f:' + sk.name, sk.els); }   // v153 융합 마법은 비슷한 기본 마법 그림을 빌려 씀 · v286 융합 전용 연출(두 원소 구슬·이름·둘째 그림)
        if (sk.kind === 'bolt') {
          const [dx, dy] = aimDir(420), n = sk.count || 1, sp = 430 * (sk.speed || 1);
          for (let i = 0; i < n; i++) { const a = Math.atan2(dy, dx) + (i - (n - 1) / 2) * 0.18; G.shots.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.1, dmg: base, els, pierce: !!sk.pierce, hit: new Set(), r: 9, color: col, color2: col2, mine: true, sid: sk.fusion ? null : sk.id, vid: sk.fusion ? 'f:' + sk.name : sk.id }); }
        } else if (sk.kind === 'nova') {
          const r = sk.radius || 120; Fx.nova(ox, oy, r, els); G.shake = Math.max(G.shake, r > 150 ? 6 : 3);
          G.mons.forEach(m => { if (!m.dead && mDist(m, ox, oy) < r) hitMon(m, base, els); });
          const mp0 = G.map;   // v334 주변 폭발 여러 번 (내 자리 따라감 · 맵을 옮기면 멈춤)
          for (let w = 1; w < (sk.waves || 1); w++) setTimeout(() => { if (G.map !== mp0 || G.dead) return; const qx = G.px, qy = G.py - 22; Fx.nova(qx, qy, r * (1 - w * 0.08), els); G.mons.forEach(m => { if (!m.dead && !m.pvp && mDist(m, qx, qy) < r) hitMon(m, base, els, { noStun: true }); }); }, w * 300);   // 대전 상대(사람)는 한 번만
        } else if (sk.kind === 'beam') {
          const [dx, dy] = aimDir(sk.len || 300), len = sk.len || 300, w = sk.w || 30;
          Fx.beam(ox, oy, dx, dy, len, w, els); G.shake = Math.max(G.shake, 3);
          G.mons.forEach(m => { if (!m.dead && mBeam(m, ox, oy, dx, dy, len, w)) hitMon(m, base, els); });
          const mp0 = G.map;   // v334 일직선 여러 번 (처음 쏜 방향 그대로)
          for (let h = 1; h < (sk.hits || 1); h++) setTimeout(() => { if (G.map !== mp0 || G.dead) return; Fx.beam(ox, oy, dx, dy, len, w * 0.8, els); G.mons.forEach(m => { if (!m.dead && !m.pvp && mBeam(m, ox, oy, dx, dy, len, w)) hitMon(m, base, els, { noStun: true }); }); }, h * 250);   // 대전 상대(사람)는 한 번만
        } else if (sk.kind === 'rain') {
          const n = sk.count || 5, r = sk.radius || 60, targets = G.mons.filter(m => !m.dead && Math.hypot(m.x - ox, m.y - oy) < 420).sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy));
          for (let i = 0; i < n; i++) {
            const tg = targets[i % Math.max(1, targets.length)];
            const p = tg ? { x: tg.x + rand(-20, 20), y: tg.y - tg.spr.h / 2 + rand(-20, 20) } : { x: ox + G.fx * 160 + rand(-90, 90), y: oy + G.fy * 160 + rand(-70, 70) };
            G.fxs.push({ type: 'strike', x: p.x, y: p.y, r, t: -i * 0.1, dur: 0.54, done: false, dmg: base, els }); Fx.fall(p.x, p.y, r, els, i * 0.1);
          }
        } else if (sk.kind === 'pool') {
          const m = nearest(360), p = m ? { x: m.x, y: m.y - 8 } : { x: ox + G.fx * 120, y: G.py + G.fy * 120 };
          G.pools.push({ x: p.x, y: p.y, r: sk.radius || 90, t: 0, dur: sk.dur || 4, tick: 0, dmg: base * (sk.poolTick || 0.35), els, color: col, color2: col2, vid: sk.fusion ? 'f:' + sk.name : null });   // v286 vid = 융합 장판 그림
        } else if (sk.kind === 'dash') {
          const [dx, dy] = aimDir(sk.len || 220); G.dash = { dx, dy, left: sk.len || 220, hit: new Set(), dmg: base, els, color: col, pvpK: 1 / (((D.SKBAL || {}).dash || {}).pow || 1) };   // v334 대전(사람)에게는 예전 위력 G.inv = 0.45; Fx.dash(G.px, G.py - 22, dx, dy, sk.len || 220);
        } else if (sk.kind === 'heal') {
          const v = Math.round(ST.hp * sk.pow * mgK); S.hp = Math.min(ST.hp, S.hp + v); float(G.px, G.py - 70, '+' + v, '#3DDC84', true);
          Fx.heal(G.px, G.py - 28, sk.pow > 0.4);
        } else if (sk.kind === 'shield') {
          G.shield = { pow: Math.min(0.85, sk.pow * mgK), t: sk.dur || 6, color: col, el: els[0], sid: sk.fusion ? 'f:' + sk.name : sk.id };   // v286 융합 보호막도 그림 (vfx.js) if (!Fx.shieldCast(G.px, G.py - 28, sk.id)) Fx.burst(G.px, G.py - 28, 20, Fx.pal(els[0]), { min: 60, max: 160, shape: 'star', lmin: 0.4, lmax: 0.7 }); say(`${sk.name}: 받는 피해 ${Math.round(sk.pow * 100)}% 감소`, 1.6);
        }
        Fx.use(null);
      }
      function basicAttack() {
        if (G.ptDown) return 0;   // v372 쓰러져 파티원을 기다리는 중
        if (G.atkCd > 0 || G.dead || (G.pst && (G.pst.stun > 0 || G.pst.fear > 0 || G.pst.charm > 0)) || (G.duel && G.duel.st !== 'fight')) return;
        G.atkCd = ST.atkCd; G.poseK = 'a'; G.poseUntil = performance.now() + 300;   // v79 공격 동작
        const staff = S.eq.weapon && ITEMS[S.eq.weapon].look === 'staff';
        const [dx, dy] = aimDir(staff ? 150 : 70);
        G.face = dx < 0 ? -1 : 1;
        Fx.slash(G.px, G.py - 24, dx, dy, staff, !staff && window.GoRPGKingRoom && kingSwordOn());   // v151 왕을 죽인 검: 전당 안에서 금빛 불꽃 빛 꼬리
        if (G.map.M.kind !== 'field' && !G.map.M.train) return;
        if (staff) { G.shots.push({ x: G.px, y: G.py - 24, vx: dx * 380, vy: dy * 380, life: 0.42, dmg: ST.atk * 0.6 + ST.mag * 0.5, els: [], look: ['light'], pierce: false, hit: new Set(), r: 7, color: '#C8A8FF', color2: '#FFFFFF', mine: true }); return; }
        G.mons.forEach(m => {
          if (m.dead) return; const q = mPt(m, G.px, G.py - 24), mx = q.x - G.px, my = q.y - (G.py - 24), d = Math.hypot(mx, my);
          if (d < 58 + q.rad && (d < 24 + q.rad || (mx * dx + my * dy) / (d || 1) > 0.2)) hitMon(m, ST.atk, []);
        });
      }
      /* v125 귀환 (선생님 11/12: 물약 오른쪽 · 가까운 마을로 바로 · 쿨타임 2분) — 사냥터면 그 지역 마을, 저승 등은 마지막 마을 */
      const RECALL_CD = 120;
      const recallLeft = () => Math.max(0, ((S.recallAt || 0) + RECALL_CD * 1000 - Date.now()) / 1000);
      function recallTown() {
        const M = MAPBY[S.map]; if (!M || M.hell) return S.home;
        const v = 'v' + ((M.region || 0) + 1); return MAPBY[v] ? v : S.home;
      }
      /* v213 전설 펫 특수 능력 (선생님 11/25) — 데리고 다니는 펫이 전설이면 T (휴대폰: 특수 버튼) · 다시 쓰는 시간은 저장(S.petCd)에 남음
       *  광개토대왕 = 사방신의 수호: 작은 사방신 넷이 5초 동안 불(주작)·물(현무)·땅(백호)·번개(청룡) 피해를 무시 · 3분
       *  이순신 = 필사즉생: 2초 동안 무적 · 5분 */
      const PET_SP = {
        l1: { name: '사방신의 수호', cd: 180, dur: 5, els: ['fire', 'water', 'earth', 'thunder'], icon: 'sx_king_idle', color: '#FFD23F', desc: '작은 사방신 넷이 5초 동안 불·물(냉기)·땅·번개 피해를 막아 줘요' },
        l2: { name: '필사즉생', cd: 300, dur: 2, inv: true, tag: '必死則生', icon: 'ys_yi', color: '#FFE27A', desc: '2초 동안 어떤 공격도 받지 않아요 (무적)' },
        // v214 선생님 11/26: 영웅 펫 — 사방신 3초 원소 무시(3분) · 거북선 0.5초 무적(5분)
        h1: { name: '청룡의 비늘', cd: 180, dur: 3, els: ['thunder'], icon: 'sx_cr', color: '#FFE45C', desc: '3초 동안 번개 피해를 막아 줘요' },
        h2: { name: '주작의 깃', cd: 180, dur: 3, els: ['fire'], icon: 'sx_jj', color: '#FF8A4C', desc: '3초 동안 불 피해를 막아 줘요' },
        h3: { name: '백호의 발톱', cd: 180, dur: 3, els: ['earth'], icon: 'sx_bh', color: '#E0B070', desc: '3초 동안 땅 피해를 막아 줘요' },
        h4: { name: '현무의 등껍질', cd: 180, dur: 3, els: ['water'], icon: 'sx_hm', color: '#7FC8FF', desc: '3초 동안 물(냉기) 피해를 막아 줘요' },
        h5: { name: '거북선 철갑', cd: 300, dur: 0.5, inv: true, tag: '거북선!', icon: 'ys_turtle', color: '#7FE0FF', desc: '0.5초 동안 어떤 공격도 받지 않아요 (무적)' },
        // v328 선생님 12/14: 요괴 펫 특수 능력 (kind · 효과는 usePetSp·petKindTick·hitPlayer·hitMon) · 결투에서는 절반 · 「한 번 더」는 결투 안 됨
        h6: { kind: 'bat', name: '도깨비 방망이', cd: 180, dur: 0.6, r: 260, pow: 10, stun: 2, bossStun: 0.5, icon: 'cj_g1', color: '#E0B070', desc: '주변 적에게 땅 큰 피해(마법 공격력 ×10) + 2초 기절(보스 0.5초)' },
        h7: { kind: 'drain', name: '쇠 먹는 몸', cd: 180, dur: 3, ratio: 0.3, icon: 'cj_g2', color: '#9AE6FF', desc: '3초 동안 받은 피해의 30%만큼 체력 회복' },
        h8: { kind: 'slow', name: '커지는 어둠', cd: 180, dur: 6, r: 320, icon: 'cj_g3', color: '#B36BFF', desc: '6초 동안 주변 적의 이동·공격 속도 −40%' },
        h9: { kind: 'revive', name: '한 번 더', cd: 300, dur: 0, auto: true, hp: 0.3, icon: 'tg_b1_idle', color: '#C9A0FF', desc: '(자동) 쓰러질 피해를 받으면 체력 30%로 버텨요 · 5분에 한 번 · 결투 안 됨' },
        h10: { kind: 'wall', name: '성벽 세우기', cd: 180, dur: 4, cut: 0.6, icon: 'tg_b2_idle', color: '#FFD23F', desc: '4초 동안 받는 피해 −60% · 끌려가지 않아요' },
        h11: { kind: 'shell', name: '철갑 껍데기', cd: 180, dur: 8, hp: 0.4, icon: 'tg_b3_idle', color: '#5AB8F5', desc: '8초 동안 최대 체력 40%만큼 피해를 대신 받는 보호막' },
        l3: { kind: 'imugi', name: '여의주 승천', cd: 240, dur: 8, r: 260, pow: 6, spd: 20, icon: 'imugi', color: '#3DDCC0', desc: '8초 동안 이무기가 함께 싸워요: 1초마다 주변 적에게 불 숨결(마법 공격력 ×6) · 이동 속도 +20%' },
        l4: { kind: 'eye', name: '모든 것을 보는 눈', cd: 240, dur: 10, dmg: 0.2, icon: 'tg_b7_idle', color: '#DDE6F5', desc: '10초 동안 치명타 100% · 주는 피해 +20%' },
        l5: { kind: 'stop', name: '시간 정지', cd: 300, dur: 4, r: 420, bossStun: 1.5, dmg: 0.5, icon: 'tg_b8_idle', color: '#FF6AD5', desc: '4초 동안 주변 적이 모두 멈춤(보스 1.5초) · 그동안 주는 피해 ×1.5' },
        l6: { kind: 'rewind', name: '되감기', cd: 240, dur: 0.5, back: 3, cdCut: 5, icon: 'pet_fairy', color: '#3DDCC0', desc: '3초 전 체력·자리로 돌아가고 마법 쿨타임이 모두 5초 줄어요' }
      };
      const petSp = () => { const p = S && (S.pets || []).find(q => q.u === S.petOn); return p && PET_SP[p.id] ? Object.assign({ id: p.id }, PET_SP[p.id]) : null; };
      const petSpLeft = id => Math.max(0, (((S && S.petCd) || {})[id] || 0) - Date.now()) / 1000;
      const PET_SWAP = 600;   // v213 펫 바꾸기 10분
      const petSwapLeft = () => Math.max(0, ((S && S.petSwapAt) || 0) + PET_SWAP * 1000 - Date.now()) / 1000;
      const mmss = t => (t >= 60 ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : String(Math.ceil(t)));
      function usePetSp() {
        if (!S || G.dead || pane) return;
        const P = petSp(); if (!P) { say('영웅·전설 펫을 데리고 다니면 T 로 특수 능력을 쓸 수 있어요 (펫 창 P)'); return; }
        const left = petSpLeft(P.id); if (left > 0) { say(`${P.name}: ${mmss(left)} 뒤에 다시 쓸 수 있어요`); return; }
        if (P.auto) { say(`${P.name}: 따로 누르지 않아도 쓰러질 때 저절로 버텨요${left > 0 ? '' : ' (준비됨)'}`, 2.4); return; }
        S.petCd = Object.assign({}, S.petCd, { [P.id]: Date.now() + P.cd * 1000 }); markDirty(true);
        if (P.kind) petKindUse(P);
        else if (P.els) { G.sxGuard = { t: P.dur, max: P.dur, els: P.els }; Fx.nova(G.px, G.py - 24, 80, P.els.slice(0, 2)); if (P.els.length > 2) Fx.nova(G.px, G.py - 24, 60, P.els.slice(2)); }
        else { G.yiGuard = { t: P.dur, max: P.dur, tag: P.tag, color: P.color }; Fx.burst(G.px, G.py - 28, 30, Fx.pal('light')); }
        G.texts.push({ x: G.px, y: G.py - 86, text: P.name + '!', color: P.color, t: 0, big: true }); G.shake = Math.max(G.shake, 5);
      }
      // v215 선생님 11/26: 마법 세팅 1번 ↔ 2번 (8칸 통째로) · Y · 칸 누르기 · 휴대폰 버튼 · 3초마다 · 마법 쿨타임은 마법마다라 그대로
      // v328 요괴 펫 특수 능력
      const DIM_K = 0.4;   // 어둑시니 −40%
      const pvpK = () => (G.duel && G.duel.st !== 'end' ? 0.5 : 1);
      const petNear = r => G.mons.filter(m => !m.dead && mDist(m, G.px, G.py - 24) < r);
      function petKindUse(P) {
        G.petAct = P.dur; G.petKind = P.kind; G.petP = P; const k = pvpK();
        if (P.kind === 'bat') { petNear(P.r).forEach(m => { hitMon(m, ST.mag * P.pow * k, ['earth']); if (!m.dead && !m.pvp) m.stun = Math.max(m.stun || 0, m.boss || m.def.boss ? P.bossStun : P.stun); }); Fx.nova(G.px, G.py - 24, P.r, ['earth', 'fire']); G.shake = Math.max(G.shake, 10); }
        else if (P.kind === 'slow') { petNear(P.r).forEach(m => { if (!m.pvp) m.dimT = Math.max(m.dimT || 0, P.dur); }); Fx.nova(G.px, G.py - 24, P.r, ['dark', 'dark']); }
        else if (P.kind === 'shell') { G.petShell = { hp: Math.round(ST.hp * P.hp), max: Math.round(ST.hp * P.hp) }; Fx.nova(G.px, G.py - 24, 90, ['water', 'light']); }
        else if (P.kind === 'stop') { petNear(P.r).forEach(m => { if (!m.pvp) { m.stun = Math.max(m.stun || 0, m.boss || m.def.boss ? P.bossStun : P.dur); if (!(m.boss || m.def.boss)) m.cast = null; } }); G.flash = Math.max(G.flash || 0, 0.5); Fx.nova(G.px, G.py - 24, P.r, ['light', 'dark']); }
        else if (P.kind === 'rewind') { const h = (G.petHist || [])[0]; if (h) { if (!G.duel && walkable(h.x, h.y)) { G.px = h.x; G.py = h.y; } S.hp = Math.max(S.hp, Math.min(ST.hp, h.hp)); } Object.keys(G.cds || {}).forEach(id => { G.cds[id] = Math.max(0, G.cds[id] - P.cdCut); }); Fx.nova(G.px, G.py - 24, 120, ['water', 'light']); }
        else if (P.kind === 'imugi') { G.petBreath = 0; Fx.nova(G.px, G.py - 24, 140, ['water', 'fire']); }
        else Fx.burst(G.px, G.py - 28, 24, Fx.pal('light'));
      }
      function petKindTick(dt) {
        if (G.petAct > 0) { G.petAct -= dt; const P = G.petP;
          if (P && P.kind === 'imugi' && !G.dead) { G.petBreath = (G.petBreath || 0) - dt; if (G.petBreath <= 0) { G.petBreath = 1; petNear(P.r).forEach(m => hitMon(m, ST.mag * P.pow * pvpK(), ['fire'])); Fx.nova(G.px, G.py - 40, P.r * 0.7, ['fire', 'water']); } }
          if (G.petAct <= 0) { G.petAct = 0; G.petKind = ''; } }
        if (G.petShell && !(G.petKind === 'shell')) G.petShell = null;
        G.petHT = (G.petHT || 0) - dt; if (G.petHT <= 0 && !G.dead) { G.petHT = 0.2; const H = G.petHist || (G.petHist = []); H.push({ x: G.px, y: G.py, hp: S.hp }); while (H.length > 16) H.shift(); }
      }
      const petOn = k => G.petAct > 0 && G.petKind === k;
      function petRevive() {   // h9 「한 번 더」 — 데리고 다니면 저절로
        const P = petSp(); if (!P || P.kind !== 'revive' || G.dead || G.duel || S.hp > 0 || petSpLeft(P.id) > 0) return false;
        S.petCd = Object.assign({}, S.petCd, { [P.id]: Date.now() + P.cd * 1000 }); markDirty(true);
        S.hp = Math.round(ST.hp * P.hp); G.inv = 1.2; G.texts.push({ x: G.px, y: G.py - 86, text: P.name + '! 다시 일어났다', color: P.color, t: 0, big: true }); Fx.nova(G.px, G.py - 24, 120, ['dark', 'light']); return true;
      }
      function swapSet(free) {
        if (!S || G.dead) return;
        if (!free && G.setCd > 0) { say(`마법 세팅은 ${Math.ceil(G.setCd)}초 뒤에 다시 바꿀 수 있어요`); return; }
        const a = S.alt || { s: [null, null, null, null], f: [null, null, null, null] };
        S.alt = { s: S.slots.slice(), f: S.fslots.slice() }; S.slots = a.s.slice(); S.fslots = a.f.slice(); S.setNo = S.setNo === 2 ? 1 : 2; G.setCd = 3;
        markDirty(true); G.texts.push({ x: G.px, y: G.py - 80, text: '마법 세팅 ' + S.setNo, color: '#B79CFF', t: 0 }); Fx.burst(G.px, G.py - 28, 10, Fx.pal('dark'));
        if (pane === 'skill') renderPanel();
      }
      function doRecall() {
        if (G.ptDown) return 0;   // v372 쓰러져 파티원을 기다리는 중
        if (!S || G.dead || pane) return;
        if (G.duel || G.rintro) { say('대전 중에는 귀환할 수 없어요'); return; }
        if (G.room || (MAPBY[S.map] && MAPBY[S.map].kind === 'village')) { say('이미 마을이에요'); return; }
        const left = recallLeft(); if (left > 0) { say(`귀환은 ${Math.ceil(left)}초 뒤에 쓸 수 있어요`); return; }
        S.recallAt = Date.now(); const to = recallTown(); enter(to, 'door'); say(`🏠 ${MAPBY[to].name}(으)로 돌아왔어요`, 2.6);
      }
      function usePotion(kind) {
        if (G.ptDown) return 0;   // v372 쓰러져 파티원을 기다리는 중
        const tiers = POT_T, id = kind === 'hp'
          ? (tiers.map(t => 'hp' + t).filter(i => count(i) > 0).find(i => ITEMS[i].amount <= ST.hp - S.hp) || tiers.map(t => 'hp' + t).slice().reverse().find(i => count(i) > 0))
          : (tiers.map(t => 'mp' + t).filter(i => count(i) > 0).find(i => ITEMS[i].amount <= ST.mp - S.mp) || tiers.map(t => 'mp' + t).slice().reverse().find(i => count(i) > 0));
        if (!id) { say(kind === 'hp' ? '체력 포션이 없어요' : '마나 포션이 없어요'); return; }
        useItem(id);
      }
      function fireworks(x, y) {   // v223 폭죽: 머리 위로 다섯 번 펑펑
        const pals = ['fire', 'water', 'wind', 'thunder', 'light', 'dark', 'blood'];
        for (let i = 0; i < 5; i++) setTimeout(() => {
          const bx = x + (Math.random() - 0.5) * 160, by = y - 150 - Math.random() * 70, P = Fx.pal(pals[Math.floor(Math.random() * pals.length)]);
          Fx.burst(x, y - 30, 6, Fx.pal('light'), { angle: Math.atan2(by - y, bx - x), spread: 0.1, min: 200, max: 260, lmin: 0.25, lmax: 0.35, smin: 2, smax: 3 });
          setTimeout(() => { Fx.burst(bx, by, 40, P, { min: 60, max: 170, lmin: 0.7, lmax: 1.2, g: 60, drag: 1.2, smin: 2, smax: 5, shape: i % 2 ? 'star' : 'spark' }); Fx.burst(bx, by, 10, Fx.pal('light'), { min: 10, max: 40, lmin: 0.4, lmax: 0.7, shape: 'glow', smin: 6, smax: 10 }); }, 300);
        }, i * 380);
      }
      function useItem(id) {
        const it = ITEMS[id]; if (!it || !count(id)) return;
        /* v247 선생님 11/30: 대전에서는 물약(체력·마나 합쳐) 2개까지 · 귀환 주문서·마을 이동 주문서·폭죽은 못 씀 */
        const D2u = G.duel, potK = it.kind === 'hp' || it.kind === 'mp', c0 = count(id);
        if (D2u) {
          if (!potK) { say('대전 중에는 물약만 쓸 수 있어요 (귀환·이동 주문서·폭죽은 못 써요)'); return; }
          if (D2u.st !== 'fight') { say('대전이 시작되면 물약을 쓸 수 있어요'); return; }
          if ((D2u.pot || 0) >= DUEL_POT) { say(`대전에서는 물약을 ${DUEL_POT}개까지만 쓸 수 있어요`); return; }
        }
        if (it.kind === 'hp') { if (S.hp >= ST.hp) { say('체력이 가득 찼어요'); return; } takeItem(id); S.hp = Math.min(ST.hp, S.hp + it.amount); float(G.px, G.py - 70, '+' + it.amount, '#3DDC84'); Fx.heal(G.px, G.py - 28, false); }
        else if (it.kind === 'mp') { if (S.mp >= ST.mp) { say('마나가 가득 찼어요'); return; } takeItem(id); S.mp = Math.min(ST.mp, S.mp + it.amount); float(G.px, G.py - 70, '+' + it.amount, '#6FA0FF'); Fx.burst(G.px, G.py - 28, 16, Fx.pal('water'), { min: 30, max: 90, up: -90, g: -40, shape: 'glow', lmin: 0.5, lmax: 0.9 }); }
        else if (it.kind === 'warp') { openPanel('warp'); return; }   // v223 마을 이동 주문서: 마을 고르기
        else if (it.kind === 'firework') { takeItem(id); fireworks(G.px, G.py); }   // v223 폭죽
        else if (it.kind === 'scroll') { if (G.map.M.kind !== 'field' && S.map === S.home) { say('이미 마을이에요'); return; } takeItem(id); closePanel(); enter(S.home, 'door'); }
        if (D2u && potK && count(id) < c0) { D2u.pot = (D2u.pot || 0) + 1; const lf = DUEL_POT - D2u.pot; say(lf > 0 ? `대전 물약 ${lf}개 남았어요` : '대전 물약을 다 썼어요'); }   // v247
        markDirty();
      }
      /* v229 선생님 11/28: B 도구 칸 — 가방의 쓰는 물건(폭죽·귀환 주문서·마을 이동 주문서·물약)을 하나 넣어 두고 B 로 바로 쓰기 (처음엔 폭죽) */
      const TOOL_K = ['firework', 'scroll', 'warp', 'hp', 'mp'];
      function useTool() {
        const id = S.tool || 'firework', it = ITEMS[id]; if (!it) return;
        if (G.dead || G.room) return;
        if (!count(id)) { say(`${it.name}이(가) 없어요 · 잡화상에서 살 수 있어요 (가방에서 다른 물건을 B 칸에 넣을 수도 있어요)`); return; }
        if (it.kind === 'firework') { if ((G.toolCd || 0) > 0) return; G.toolCd = 0.8; }   // 폭죽은 0.8초에 한 번
        useItem(id);
      }

      /* ---------- 움직임 ---------- */
      function canStand(map, x, y) { return !solidAt(map, x - 9, y - 4) && !solidAt(map, x + 9, y - 4) && !solidAt(map, x - 9, y) && !solidAt(map, x + 9, y); }
      // v207 선생님 11/24 '장애물을 넘어가거나 통과하는 경우': 한 번에 많이 움직이면(돌진·밀려남·컴퓨터가 느릴 때) 6점씩 나눠 움직이며 벽을 확인
      //  (예전엔 도착할 자리만 봐서, 1초에 15장 이하로 그려지는 느린 컴퓨터에서 돌진하면 나무·벽 너머로 넘어감)
      function movePlayer(dx, dy) {
        const map = G.map, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6)), sx = dx / n, sy = dy / n;
        let bx = !sx, by = !sy;
        for (let i = 0; i < n && !(bx && by); i++) {
          if (!bx) { if (canStand(map, G.px + sx, G.py)) G.px += sx; else bx = true; }
          if (!by) { if (canStand(map, G.px, G.py + sy)) G.py += sy; else by = true; }
        }
        G.px = clamp(G.px, 4, map.w * TS - 4); G.py = clamp(G.py, 8, map.h * TS - 2);
        return !((sx && bx) || (sy && by));   // 끝까지 막힘 없이 갔는지
      }
      function moveMon(m, dx, dy) {
        const map = G.map, ok = (x, y) => !solidAt(map, x - 8, y - 2) && !solidAt(map, x + 8, y - 2) && !solidAt(map, x, y), x0 = m.x, y0 = m.y;
        if (m.ghost > 0 || m.def.passAll) { m.x = clamp(m.x + dx, TS + 8, map.w * TS - TS - 8); m.y = clamp(m.y + dy, TS + 8, map.h * TS - TS - 2); return true; }   // v202 끼인 보스: 잠깐 나무·바위를 지나감
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6)), sx = dx / n, sy = dy / n;   // v207 6점씩 나눠 벽 확인 (돌진이 벽을 뚫지 않게)
        let bx = !sx, by = !sy;
        for (let i = 0; i < n && !(bx && by); i++) {
          if (!bx) { if (ok(m.x + sx, m.y)) m.x += sx; else { bx = true; m.wt = 0; } }
          if (!by) { if (ok(m.x, m.y + sy)) m.y += sy; else { by = true; m.wt = 0; } }
        }
        return m.x !== x0 || m.y !== y0;
      }
      // v202 선생님 11/24 '보스가 나무·바위에 걸려 못 움직인다': 쫓아갈 때 막히면 옆으로 돌아가고(모든 몬스터), 보스는 1.2초 넘게 막히면 잠깐 통과
      // v224 길 찾기: 나무·바위에 막혀 0.6초 넘게 못 다가가면 칸 단위로 돌아가는 길(최대 2,500칸 탐색)을 찾아 따라감
      function monPath(m, gx, gy) {
        const map = G.map, sx = Math.floor(m.x / TS), sy = Math.floor(m.y / TS), tx = Math.floor(gx / TS), ty = Math.floor(gy / TS);
        if (!tileFree(map, sx, sy) || !tileFree(map, tx, ty)) return null;
        const W = map.w, key = (x, y) => y * W + x, prev = new Map([[key(sx, sy), -1]]), q = [[sx, sy]]; let n = 0, found = false;
        while (q.length && n < 2500) { const [x, y] = q.shift(); n++; if (x === tx && y === ty) { found = true; break; }
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, k = key(nx, ny); if (!prev.has(k) && tileFree(map, nx, ny)) { prev.set(k, key(x, y)); q.push([nx, ny]); } } }
        if (!found) return null;
        const pts = []; for (let k = key(tx, ty); k !== -1 && k !== key(sx, sy); k = prev.get(k)) pts.push({ x: (k % W) * TS + 16, y: Math.floor(k / W) * TS + 20 });
        pts.reverse(); return pts.length ? pts : null;
      }
      function chaseMon(m, ux, uy, sp, dt) {
        const x0 = m.x, y0 = m.y;
        if (m.path) {   // v224 찾은 길 따라가기 (4초 · 끝까지 가거나 다시 똑바로 갈 수 있으면 그만)
          m.pathT -= dt; const w = m.path[0];
          if (!w || m.pathT <= 0) m.path = null;
          else { const wx = w.x - m.x, wy = w.y - m.y, wd = Math.hypot(wx, wy);
            if (wd < 7) m.path.shift(); else if (!moveMon(m, wx / wd * Math.min(sp, wd), wy / wd * Math.min(sp, wd))) { m.path = null; m.pathCd = 0.4; }
            if (m.path && !m.path.length) m.path = null;
            m.stuckT = 0; return; }
        }
        if (m.pathCd > 0) m.pathCd -= dt;
        if (m.detour > 0) { m.detour -= dt; if (!moveMon(m, m.dvx * sp, m.dvy * sp)) m.detour = 0; moveMon(m, ux * sp * 0.35, uy * sp * 0.35); }
        else moveMon(m, ux * sp, uy * sp);
        const got = (m.x - x0) * ux + (m.y - y0) * uy;   // 플레이어 쪽으로 실제로 간 만큼
        if (got < sp * 0.3) {
          m.stuckT = (m.stuckT || 0) + dt;
          if (!(m.detour > 0)) { const s0 = m.dside || (Math.random() < 0.5 ? 1 : -1);
            for (const side of [s0, -s0]) { const px = -uy * side, py = ux * side, sx = m.x, sy = m.y; if (moveMon(m, px * sp, py * sp)) { m.detour = 0.5; m.dvx = px; m.dvy = py; m.dside = side; break; } m.x = sx; m.y = sy; } }
          if (m.stuckT > 0.6 && !(m.pathCd > 0) && !m.ghost) { const pt = monPath(m, G.px, G.py); m.pathCd = 1.0; if (pt) { m.path = pt.slice(0, 40); m.pathT = 4; m.detour = 0; m.stuckT = 0; return; } }
          if (m.boss && m.stuckT > 1.2) { m.ghost = 1.0; m.stuckT = 0; m.detour = 0; }
        } else { m.stuckT = Math.max(0, (m.stuckT || 0) - dt * 2); if (got > sp * 0.8) m.dside = 0; }
      }

      /* ---------- 사람(NPC) ---------- */
      // v60 대장장이: 대장간 앞에 서 있음 · 가까이 가면 강화 창
      const smithNpc = map => (map.forge ? [{ key: 'forge', def: D.npcDef(D.SMITH, map.M.region), x: (map.forge.x + map.forge.w + 1) * TS, y: (map.forge.y + map.forge.h + 0.2) * TS, face: -1, ph: 2, smith: true }] : []);
      // v85 역참지기: 역참 앞에 서 있음 · 가까이 가면 마을 이동 창
      // v222 창고 (선생님 11/27): 마을마다 분수(우물) 오른쪽 옆 보물상자 · 가까이 가면 창고 창 · 모든 마을이 같은 창고
      const STORE_DEF = { name: '창고', color: '#FFD23F', hello: ['맡길 물건을 고르세요'] };
      // v223 잡화상 (선생님 11/27): 마을마다 창고 옆 · 우주에서 떨어진 원석 · 귀환 주문서를 팖
      const SHOP_DEF = { name: '잡화상 아저씨', color: '#9AF0B0', av: { skin: 's2', hair: 'h_short', top: 't_hanbok', bottom: 'b_hanbok', shoes: 'sh_black' },
        hello: ['어서 오시오! 하늘에서 떨어진 귀한 원석이 있소.', '귀환 주문서도 있으니 넉넉히 챙겨 가시오.', '원석을 대장간에서 쓰면 강화가 잘 된다오.'], lines: ['잡화상이오! 가까이 오시오.'] };
      //  성이 있는 마을(분수 없음)은 가운데 대장간·대장장이 오른쪽 옆 (대장장이와 겹치지 않게 2.6칸 띄움)
      const storeNpc = map => { const p = map.paintV && map.paintV.store ? { x: map.paintV.store[0], y: map.paintV.store[1] } : map.fountain ? { x: (map.fx + 4.3) * TS, y: (map.fy + 1.55) * TS } : map.forge ? { x: (map.forge.x + map.forge.w + 3.6) * TS, y: (map.forge.y + map.forge.h + 0.2) * TS } : null;
        return p ? [{ key: 'store', def: STORE_DEF, chest: true, x: p.x, y: p.y, face: 1, ph: 0, smith: true }, { key: 'shop', def: SHOP_DEF, shopNpc: true, stall: true, x: p.x + 110, y: p.y, face: -1, ph: 4, smith: true }] : []; };
      /* 상자 자리 정하기 (그릴 때 한 번 · 지도의 그림들이 다 만들어진 뒤)
       *  선생님 11/27 "분수에 조금 가려짐 · 다른 것에 안 가리게, 다른 것도 안 가리게"
       *  → 분수 오른쪽 끝에서 시작해 옆·위아래로 조금씩 옮겨 보며, 어떤 그림(분수·천막·건물·바위·수정…)·사람과도 겹치지 않고 걸을 수 있는 자리를 고름
       *  끝내 없으면 처음 자리에서 겹치는 무작위 장식만 치움 */
      function storePlace(map, n) {
        if (map.paintV && map.paintV.store) { if (n._placed) return; n._placed = 1; const sh = (G.npcs || []).find(q => q.shopNpc), P = map.paintV.shop; if (sh && P) { sh.x = P[0]; sh.y = P[1]; } return; }   // v233 그림 마을: 정해 둔 자리
        if (n._placed || !map.objs || !map.objs.length) return; n._placed = 1;
        let BW = 36, BH = 70;   // 상자 + '창고' 글씨 + 그림자 (잡화상 가판대는 더 큼)
        const box = (x, y) => ({ x0: x - BW, x1: x + BW, y0: y - BH, y1: y + 12 });
        const over = (r, o) => o.img && o.x < r.x1 && o.x + o.img.width > r.x0 && o.y < r.y1 && o.y + o.img.height > r.y0;
        let who = n;
        const ok = (x, y) => {
          const r = box(x, y);
          if (map.objs.some(o => over(r, o))) return false;
          if ((G.npcs || []).some(q => q !== n && q !== who && q.x > r.x0 - (q.chest ? 36 : 22) && q.x < r.x1 + (q.chest ? 36 : 22) && q.y > r.y0 && q.y - 64 < r.y1)) return false;
          if (false && (G.npcs || []).some(q => q !== n && q.x > r.x0 - 22 && q.x < r.x1 + 22 && q.y > r.y0 && q.y - 64 < r.y1)) return false;
          for (let tx = Math.floor(r.x0 / TS); tx <= Math.floor(r.x1 / TS); tx++) for (const yy of [y - 4, y - 30]) { const v = map.at(tx, Math.floor(yy / TS)); if (v !== 0 && v !== 1 && v !== 5) return false; }
          return true;
        };
        const fo = map.objs.find(o => o.fountain), x0 = fo ? fo.x + fo.img.width + 38 : n.x, y0 = fo ? fo.y + fo.img.height - 10 : n.y;
        const cand = []; for (let dx = 0; dx <= 224; dx += 16) for (const dy of [0, -20, 20, -40, 40, -64, 64, -96, 96]) cand.push([dx, dy]);
        cand.sort((a, b) => Math.hypot(a[0], a[1] * 1.3) - Math.hypot(b[0], b[1] * 1.3));
        const c = cand.find(([dx, dy]) => ok(x0 + dx, y0 + dy));
        const shop = (G.npcs || []).find(q => q.shopNpc);
        const placeShop = () => {   // v223 잡화상 가판대: 창고 가까운 빈자리 (오른쪽 먼저 · 안 되면 왼쪽 · 위아래)
          if (!shop) return; who = shop; shop.x = -9999; BW = 70; BH = 150;
          const c2 = []; for (let dx = -300; dx <= 300; dx += 12) for (let dy = -140; dy <= 140; dy += 14) if (Math.abs(dx) >= 96 || Math.abs(dy) >= 90) c2.push([dx, dy]);
          c2.sort((a, b) => Math.hypot(a[0] * (a[0] < 0 ? 1.25 : 1), a[1] * 1.4) - Math.hypot(b[0] * (b[0] < 0 ? 1.25 : 1), b[1] * 1.4));
          const offRoad = (x, y) => { for (let tx = Math.floor((x - 60) / TS); tx <= Math.floor((x + 60) / TS); tx++) for (const yy of [y - 6, y - 40]) if (map.at(tx, Math.floor(yy / TS)) === 1) return false; return true; };   // 길 위는 되도록 피함
          const f = c2.find(([dx, dy]) => ok(n.x + dx, n.y + dy) && offRoad(n.x + dx, n.y + dy)) || c2.find(([dx, dy]) => ok(n.x + dx, n.y + dy)) || [110, 0]; shop.x = n.x + f[0]; shop.y = n.y + f[1]; BW = 36; BH = 70; who = n;
        };
        if (c) { n.x = x0 + c[0]; n.y = y0 + c[1]; placeShop(); return; }
        const r = box(n.x, n.y);   // 빈자리가 없으면: 겹치는 무작위 장식만 치움
        map.objs = map.objs.filter(o => { const hit = o.kind && o.tx != null && over(r, o); if (hit && map.set) map.set(o.tx, o.ty, 0); return !hit; });
        placeShop();
      }
      const stationNpc = map => (map.station ? [{ key: 'station', def: D.npcDef(D.STATION, map.M.region), x: map.station.nx * TS, y: (map.station.y + map.station.h + 0.4) * TS, face: map.station.nx > map.station.x ? -1 : 1, ph: 3, smith: true }] : []);
      const villageNo = id => +String(id).slice(1) - 1;   // 'v3' → 2
      const stationFront = id => { const m = getMap(id), st = m.station; return st ? { x: (st.path + 0.5) * TS, y: (st.y + st.h + 1.2) * TS } : doorFront(m); };
      function stationGo(id) {
        const M = MAPBY[id]; if (!M || M.kind !== 'village' || G.map.M.kind !== 'village' || id === S.map) return;
        const to = villageNo(id), fee = D.stationFee(villageNo(S.map), to), need = D.LV_RANGE[to][0];
        if (S.lv < need) { say(`Lv.${need} 부터 갈 수 있어요`); return; }
        if (S.gold < fee) { say('골드가 모자라요'); return; }
        S.gold -= fee; pane = null; panel.hidden = true; G.paused = false;
        enter(id, stationFront(id)); say(`역참 말을 타고 ${M.name}에 왔어요 (−${fmtN(fee)} G)`, 3); markDirty(true);
      }
      // v157 선생님 11/17: 사방신 넷을 모두 이겨 '사방신 모두 방'에 들어갈 자격이 되면, 역참에서 '광개토대왕 던전 어귀'(사방신 모두 방 바로 앞, 지킴이 NPC 옆)로 바로 감 · 이용료 D.STATION.sxFee
      function stationSx() {
        if (G.map.M.kind !== 'village' || godsDone() < 4) return;
        const fee = D.STATION.sxFee || 3000;
        if (S.gold < fee) { say('골드가 모자라요'); return; }
        const m = getMap('sx_npc'); if (!m) return;
        openPanel('dgtier', { to: 'sx_npc', how: { x: (m.w >> 1) * TS - 50, y: ((m.h >> 1) + 0.6) * TS }, k: 'sx', fee });   // v360 역참으로 갈 때도 단계 창 (고른 뒤에 이용료) · 단계를 바꾸면 사방신 기록이 지워짐
      }
      // v69 저승차사 강림: Lv.100 이 되면 마지막 마을(도원수 진영) 큰길 오른쪽에 나타남
      const hellNpc = map => (map.M.region === D.REGIONS.length - 1 && S.lv >= D.MAX_LV ? [{ key: 'hell', def: D.HELL.npc, x: window.__GoRPGParts.VXf(30.5) * TS, y: (map.mid + 0.2) * TS, face: -1, ph: 1, smith: true }] : []);   // v158 넓은 마을
      function talk(n) {
        if (n.key === 'jjsoul') { jjSoulTalk(n); return; }
        if (n.key === 'dgguard') { n.say = null; openPanel('dgtier', { to: n.to, how: n.how, k: n.k }); return; }   // v358 던전 지킴이   // v224 사당의 넋 → 웹툰 → 등불
        if (n.guard || !['potion', 'school', 'chief', 'castle', 'forge', 'hell', 'station', 'sxnpc', 'ysnpc', 'ysmural', 'store', 'shop'].includes(n.key)) { n.say = pick(n.def.lines || ['…']); n.sayT = 3; return; }
        n.say = null; openPanel(n.key, { npc: n, hello: n.def.hello && n.def.hello.length ? pick(n.def.hello) : '' });   // v180 인사말이 없는 NPC(송희립·벽화 틀)도 열리게
      }
      function updateNpcs(dt) {
        (G.npcs || []).forEach(n => {
          const d = Math.hypot(G.px - n.x, G.py - n.y);
          if (n.sayT > 0) n.sayT -= dt;
          if (n.walker) {   // 마을 사람: 큰길에서 좌우로 천천히 · 내가 가까이 오면 멈춰서 말 걸기
            if (d < 90) { n.vx = 0; if (!n.near) { n.near = true; n.say = pick(n.def.lines); n.sayT = 3.2; } }
            else { n.near = false; n.wt -= dt; const sp = n.spd || 32, rg = n.range == null ? 60 : n.range; if (n.wt <= 0) { n.wt = rand(1.5, 3.5); n.vx = rg && Math.random() < 0.6 ? (Math.random() < 0.5 ? -1 : 1) * sp : 0; if (Math.abs(n.x - n.hx) > rg) n.vx = Math.sign(n.hx - n.x) * sp; } else if (n.vx && Math.abs(n.x - n.hx) > rg + 4 && Math.sign(n.vx) === Math.sign(n.x - n.hx)) n.vx = -n.vx; }   // v80 병사: 순찰 폭(range)·빠르기(spd)
            const nx = n.x + n.vx * dt; if (n.vx && !solidAt(G.map, nx + Math.sign(n.vx) * 10, n.y - 4)) n.x = nx; else n.vx = 0;
            n.moving = !!n.vx; if (n.vx) n.face = n.vx < 0 ? -1 : 1; else if (d < 160) n.face = G.px < n.x ? -1 : 1;
            n.walk = (n.walk || 0) + (n.moving ? dt : 0);
          } else if (!n.guard && d < 220) n.face = G.px < n.x ? -1 : 1;
          if (!n.walker && n.def.nearSay) {   // v162 서 있는 NPC: 가까이 오면 한마디 (가까이 있는 동안 6초마다 다시)
            if (d < 180) { n.nst = (n.nst || 0) - dt; if (!n.near || n.nst <= 0) { n.near = true; n.nst = 6; n.say = n.def.nearSay; n.sayT = 3.5; } }
            else n.near = false;
          }
        });
      }

      /* ---------- 한 틱 ---------- */
      /* v190 선생님 11/23: 지역마다 다른 배경음악 (Suno) — 마을·사냥터 = bgm.mp3 · 저승 = hell · 광개토대왕 던전 = sx · 이순신 던전 = ys · 가까이(700px) 살아 있는 보스가 있으면 boss
       *  GoBGM 의 audio 하나에서 src 만 바꿈 (음악 끄기·켜기는 그대로) · 보스가 사라져도 4초 동안은 보스 음악 유지 */
      const TRACK = { bgm: 'bgm/bgm.mp3', hell: 'bgm/hell.mp3', sx: 'bgm/sx.mp3', ys: 'bgm/ys.mp3', boss: 'bgm/boss.mp3' };
      function bgmPick(M) {
        let k = M.hell ? 'hell' : M.tg ? (M.tg === 'npc' ? 'hell' : 'boss') : M.bs ? (M.bs === 'floor' || M.bs === 'boss' ? 'boss' : M.bs === 'hub' ? 'hell' : 'ys') : M.dr ? (M.dr === 'gate' || M.dr === 'boss' ? 'boss' : M.dr === 'hub' ? 'hell' : 'ys') : M.cj ? (M.cj === 'gen' || M.cj === 'boss' ? 'boss' : 'ys') : M.sx ? 'sx' : M.jj ? (M.jj === 'boss' ? 'boss' : M.jj === 'shrine' ? 'hell' : 'ys') : M.ys ? 'ys' : 'bgm';   // v228 선생님 11/28: 진주성 = 길·마당·왜장 이순신 던전 음악(같은 임진왜란) · 사당(장군의 넋) 저승 음악 · 보스 방 보스 음악 (진주성 전용 곡은 나중에 Suno)
        if (!G.room && G.mons.some(m => !m.dead && m.boss && Math.abs(m.x - G.px) < 700 && Math.abs(m.y - G.py) < 500)) G.bossMusic = 4; else G.bossMusic = Math.max(0, (G.bossMusic || 0) - 0.5);
        if (G.bossMusic > 0) k = 'boss';
        const a = BGM.audio; if (!a) return; const cur = ((a.getAttribute('src') || a.src || '').match(/bgm\/(\w+)\.mp3/) || [])[1]; if (!cur || cur === k) return;
        const st = window.GoSettings && window.GoSettings.get(GAME); if (!st) return;
        try { a.src = st.folder + '/' + TRACK[k]; a.load(); if (BGM.wanted && !BGM.isMuted()) a.play().catch(() => {}); } catch (e) { /* noop */ }
      }
      function update(dt) {
        if (G.ptDown) { G.keys = {}; G.btnDown = {}; G.joy = null; G.dash = null; S.hp = 0; }   // v372 쓰러져 기다리는 동안: 세상은 계속, 나는 못 움직임
        const map = G.map, M = map.M;
        if (pane === 'ysmural' && M.ys) { G.inv = Math.max(G.inv, 0.3); if (G.title) G.title.t += dt; return; }   // v180 선생님 11/23: 벽화 퍼즐 중엔 시간이 멈춤 (몬스터·탄·기술 모두 멈추고 나도 안 다침, 혼자 하는 던전)
        S.play += dt; G.saveT += dt; G.srvT += dt; if (msgT > 0 && (msgT -= dt) <= 0) msgEl.hidden = true;
        if ((G.trackT = (G.trackT || 0) - dt) <= 0) { G.trackT = 0.5; bgmPick(M); setApply(); }   // v190 지역·보스 음악
        G.atkCd -= dt; G.inv -= dt; G.lastHit += dt; if (G.toolCd > 0) G.toolCd -= dt;   // v229
        autoPot(dt);   // v351
        if (G.tailT > 0) G.tailT -= dt;   // v256 순풍 시간
        if (G.rallyT > 0) G.rallyT -= dt;   // v262 의병의 함성
        if (G.bkMemT > 0) G.bkMemT -= dt;   // v310 흑의장군 ③
        if (G.notes > 0) { if (!ST.setNote) G.notes = 0; else if ((G.noteT = (G.noteT || 0) + dt) > ((D.SETS.gy || {}).noteKeep || 5)) { G.noteT -= 1; G.notes--; } }   // v272 가야금: 5초 동안 못 맞히면 1초마다 음표 하나씩 사라짐
        if (ST.setSage) { if (!G.sageReady && (G.sageT = (G.sageT == null ? 0 : G.sageT) - dt) <= 0) { G.sageReady = true; Fx.burst(G.px, G.py - 60, 8, Fx.pal('dark')); } } else { G.sageReady = false; G.sageT = null; }   // v261 현자 ③ 10초마다
        if (ST.setShield) { if (G.setSh) { G.setSh.t -= dt; if (G.setSh.t <= 0) G.setSh = null; } else if ((G.setShCd = (G.setShCd == null ? 30 : G.setShCd) - dt) <= 0) { G.setShCd = 30; G.setSh = { hp: Math.round(ST.hp * ST.setShield / 100), max: Math.round(ST.hp * ST.setShield / 100), t: 5 }; G.texts.push({ x: G.px, y: G.py - 84, text: '청룡의 보호막!', color: '#7FF5E6', t: 0 }); } }   // v252 세트 ③ 30초마다 5초
        else { G.setSh = null; G.setShCd = null; }
        if (G.setCd > 0) G.setCd -= dt;   // v215
        if (G.sxGuard && (G.sxGuard.t -= dt) <= 0) G.sxGuard = null; if (G.yiGuard && (G.yiGuard.t -= dt) <= 0) G.yiGuard = null; if (G.spTxT > 0) G.spTxT -= dt;   // v213
        duelTick(dt);   // v143 결투
        if (G.trade && G.trade.pend && (G.trade.pendT += dt) > 8) tradeUnlock('상대의 답이 없어요. 다시 확인을 눌러 주세요');   // v146
        if (G.pst) {   // v87 내 상태 효과 시간
          const P = G.pst; ['slow', 'stun', 'stunImm', 'curse', 'root', 'silence', 'fear', 'charm', 'ccImm', 'air'].forEach(k2 => { if (P[k2] > 0) P[k2] -= dt; });
          if (P.burn) { P.burn.t -= dt; P.burn.tick -= dt; if (P.burn.tick <= 0 && !G.dead && !godOn() && !(G.undyT > 0) && !(G.yiGuard && G.yiGuard.t > 0) && !(G.sxGuard && G.sxGuard.t > 0 && G.sxGuard.els.includes('fire'))) { P.burn.tick = 0.5; let bd = Math.max(1, Math.round(P.burn.dps * 0.5)); if (G.map && G.map.M.bs === 'boss') bd = Math.min(bd, Math.round(ST.hp * 0.05)); /* v325 천수각 화상 한 번 = 최대 체력 5% 까지 */ S.hp -= bd; G.texts.push({ x: G.px + rand(-6, 6), y: G.py - 60, text: '-' + bd, color: '#FF8A3D', t: 0, dmg: true }); if (S.hp <= 0 && !undySave()) { S.hp = 0; die(); } } if (P.burn && P.burn.t <= 0) P.burn = null; }
        }
        if (G.undyT > 0) G.undyT -= dt;   // v235 무한 갑옷 무적 시간
        if (G.godT > 0) G.godT -= dt; G.shake = Math.max(0, G.shake * Math.pow(0.002, dt) - dt); G.hurt = Math.max(0, G.hurt - dt); G.flash = Math.max(0, G.flash - dt); if (G.title) G.title.t += dt;
        Fx.updateParts(dt, { x: G.px, y: G.py }); Fx.updateFx(dt); if (!G.room) Fx.ambient(M.region, dt, W, H, cam);
        Object.keys(G.cds).forEach(k => { G.cds[k] -= dt; });
        if (G.shield && (G.shield.t -= dt) <= 0) G.shield = null;
        // 자연 회복
        const reg = (M.kind !== 'field' ? 3 : 1) * (G.lastHit > 5 ? 1 : 0.25);
        if (!G.duel) S.hp = Math.min(ST.hp, S.hp + ST.hp * 0.012 * reg * dt);   // v143 결투 중엔 HP 저절로 안 참
        S.mp = Math.min(ST.mp, S.mp + ST.mp * 0.02 * reg * (ST.mpRegen / 100) * dt);   // v44 지혜 → 마나 회복 · v166 고침: 이 줄이 위 줄 주석 뒤에 붙어 있어 마나가 저절로 전혀 안 찼음

        // 입력 → 이동
        let mx = 0, my = 0; const K = G.keys;
        if (K.ArrowLeft) mx--; if (K.ArrowRight) mx++; if (K.ArrowUp) my--; if (K.ArrowDown) my++;   // v53: 이동은 방향키 (W 는 융합 마법)
        if (G.joy && G.joy.on) { mx = G.joy.vx; my = G.joy.vy; }
        if (G.duel && G.duel.st !== 'fight') { mx = 0; my = 0; }   // v143 결투 시작 전·끝난 뒤엔 못 움직임
        if (G.pst && (G.pst.fear > 0 || G.pst.charm > 0) && G.pst.fearSrc) { const fa = Math.atan2(G.py - G.pst.fearSrc.y, G.px - G.pst.fearSrc.x) + (G.pst.charm > 0 ? Math.PI : 0); mx = Math.cos(fa) * (G.pst.charm > 0 ? 0.6 : 1); my = Math.sin(fa) * (G.pst.charm > 0 ? 0.6 : 1); }   // v269 홀림: 천천히 끌려감   // v173 공포: 저절로 도망
        const ml = Math.hypot(mx, my);
        if (G.dash) {
          const step = Math.min(G.dash.left, 1100 * dt); movePlayer(G.dash.dx * step, G.dash.dy * step); G.dash.left -= step;
          G.mons.forEach(m => { if (!m.dead && !G.dash.hit.has(m) && mDist(m, G.px, G.py - 20) < 40) { G.dash.hit.add(m); hitMon(m, G.dash.dmg * (m.pvp ? G.dash.pvpK || 1 : 1), G.dash.els); } });
          if (G.dash.left <= 0) G.dash = null;
        } else if (ml > 0.15) {
          const sp = 150 * (1 + windSpd() / 100) * dt * Math.min(1, ml) * (G.pst && G.pst.slow > 0 ? 0.6 : 1) * (G.pst && (G.pst.stun > 0 || G.pst.root > 0) ? 0 : 1);   // v87 느려짐 · 기절 · v173 속박
          G.fx = mx / ml; G.fy = my / ml; if (Math.abs(mx) > 0.2) G.face = mx < 0 ? -1 : 1;
          { const ay = Math.abs(G.fy), ax = Math.abs(G.fx), cur = G.view || 'f';   // v107 아래 = 앞 · 위 = 뒤 · 옆 = 옆 · v218 대각선에서 왔다 갔다 하지 않게 (문턱 둘)
            if (cur === 's' ? ay > ax * 1.5 : ax > ay * 1.5) G.view = ay > ax ? (G.fy > 0 ? 'f' : 'b') : 's'; else if (cur !== 's' && ay > ax) G.view = G.fy > 0 ? 'f' : 'b'; }
          const ox = G.px, oy = G.py; movePlayer(G.fx * sp, G.fy * sp); G.moving = true; G.walk += dt;
          if (M.cj === 'hub' && M.ci === 1 && cjStr() < 12 && G.py < 5.6 * TS && Math.abs(G.px - (G.map.w >> 1) * TS) < 4 * TS) { G.py = 5.6 * TS; if (!G._gateMsg || performance.now() - G._gateMsg > 3500) { G._gateMsg = performance.now(); say(`가야금 봉인문이 닫혀 있어요 · 요괴 장군을 이겨 줄을 모으세요 (${cjStr()}/12)`, 3); } }   // v296 봉인문에 막힘
          stepAnim(G, Math.hypot(G.px - ox, G.py - oy), dt, true);   // v218 걸음은 간 거리로 (벽에 막히면 다리도 멈춤)
          if (G.stepped) Fx.dust(G.px, G.py, M.region === 5 ? 'rgba(255,255,255,.8)' : 'rgba(255,240,210,.55)');
        } else { G.moving = false; G.walk = 0; stepAnim(G, 0, dt, false); }
        if ((K.Space || K.KeyJ || G.btnDown.atk) && !(G.duel && G.duel.st !== 'fight')) basicAttack();
        if (net) { const vx = (G.px - (G.lpx == null ? G.px : G.lpx)) / dt, vy = (G.py - (G.lpy == null ? G.py : G.lpy)) / dt; G.lpx = G.px; G.lpy = G.py; net.tick(dt, { x: G.px, y: G.py, vx, vy, face: G.face, lv: S.lv }); ptTick(dt); }   // v372 파티

        // 출구 (v41: 벽 판정 때문에 끝 6px 까지 못 가서 안 넘어가던 것 → 끝 16px 안에 들어오면 넘어감)
        //  v134 출구마다 판정 (위·아래 출구 · 메이커 지도 연결 · 한쪽에 출구 여러 개) — 원래 왼쪽·오른쪽 출구는 예전 그대로 'R'·'L' 자리로
        if (!G.room) {
          const gt = gateAt(map, G.px, G.py);
          if (gt) { const bm = sxBlock(gt.to) || ysBlock(gt.to) || jjBlock(gt.to) || cjBlock(gt.to) || drBlock(gt.to) || bsBlock(gt.to) || tgBlock(gt.to); if (bm) { sxPush(); say(bm, 3.5); return; } }   // v150 사신의 땅 문
          if (gt && JJ && gt.to === JJ.entry && map.id === JJ.home && jjLit() === 3) { if (dgAsk(JJ.hub, { from: 'jj_r1' }, false, true)) return; enter(JJ.hub, { from: 'jj_r1' }); say('등불 셋이 켜져 있어요! 바로 촉석루 앞 마당(블랙홀)으로 왔어요', 4); return; }   // v224 선생님 11/28: 보스에게 져도 바로 다시 도전
          if (gt) { const T = MAPBY[gt.to]; if (T) { const how = T.kind === 'village' && !map.M.ys && !map.M.sx && !map.M.jj ? 'door' : gt.legacy ? (gt.side === 'l' ? 'R' : 'L') : { from: map.id }; if (ptGateHold('g|' + gt.side + '|' + gt.to, gateLabel(gt, map))) return; /* v372 파티: 둘 다 출구에 */ if (dgAsk(gt.to, how)) return; enter(gt.to, how); return; } }   // v358 던전에 들어갈 때 단계 고르기
          const dg = dungeonAt(map, G.px, G.py);
          if (dg) { const bm = sxBlock(dg.to); if (bm) { G.py += 30; say(bm, 4); return; } }   // v150 숨은 입구: 환생 1번 이상
          if (dg && MAPBY[dg.to] && ptGateHold('d||' + dg.to, '던전 입구')) return;   // v372 파티
          if (!gt && !dg) ptGateStop();
          if (dg) { const T = MAPBY[dg.to]; if (T) { const how = T.kind === 'village' ? 'door' : { from: map.id }; if (dgAsk(dg.to, how)) { G.py += 30; return; } enter(dg.to, how); return; } if (!G.dgSaid) { G.dgSaid = true; say('이 던전 입구는 아직 아무 데도 이어지지 않았어요', 2.4); setTimeout(() => { G.dgSaid = false; }, 3000); } }
        }
        // 건물 안: 아래 문으로 나감 · 사람 가까이 가면 대화
        if (G.room) {
          if (G.py > (map.exit.y + 0.25) * TS && G.px > map.exit.x0 * TS - 8 && G.px < (map.exit.x1 + 1) * TS + 8) { leaveRoom(); return; }
          const near = G.npcs.find(n => Math.hypot(G.px - n.talk.x, G.py - n.talk.y) < n.talk.r);
          if (near && G.onNpc !== near) { G.onNpc = near; talk(near); return; }
          if (!near) G.onNpc = null;
        }
        updateNpcs(dt);
        if (map.M.jj === 'hub' && jjHole(map)) return;   // v224 블랙홀 → 보스 방
        // v60 대장장이 가까이 → 강화 창 (멀어졌다가 다시 오면 또 열림)
        for (const sm of (!G.room && G.npcs ? G.npcs.filter(n => n.smith) : [])) {   // v69 대장장이 · 저승차사 (가까이 가면 창)
          const nearS = sm.mural ? Math.abs(G.px - sm.x) < 125 && G.py > sm.y - 40 && G.py < sm.y + 46 : Math.hypot(G.px - sm.x, G.py - sm.y) < 40; /* v180 벽화 틀은 틀 앞 어디든 다가가면 열림 */ if (nearS && !sm.met) { G.npcs.forEach(o => { if (o.smith && !o.mural && Math.hypot(G.px - o.x, G.py - o.y) < 40) o.met = true; }); sm.met = true; G.onNpc = sm; talk(sm); return; } if (!nearS) { sm.met = false; if (G.onNpc === sm) G.onNpc = null; }   /* v281 피드백 12/1: 둘이 가까운 마을(창고·대장간 등)에서 닫으면 다른 쪽이 번갈아 열리던 것 — NPC 마다 '이미 열었음'을 따로 기억(그때 같이 가까운 NPC 도), 멀어져야 다시 열림 */
        }
        // 건물 문
        //  문 칸에 들어가거나, 문 바로 아래 칸에서 위(↑)로 걸으면 들어감
        const ty = Math.floor((G.py - 4) / TS);
        const door = map.doors.find(b => Math.abs((b.door.x + 0.5) * TS - G.px) < 30 && (ty === b.door.y || (ty === b.door.y + 1 && my < -0.3)));
        if (door && G.onDoor !== door) { G.onDoor = door; enterRoom(door); return; }
        if (!door) G.onDoor = null;

        if (G.ysNav) ysNavTick(dt);   // v173 왜선 대포 · 거북선 방패
        Fx.mon = true;   // v289 이 사이의 Fx.nova = 보스·몬스터 폭발 (내 마법 그림이 섞이지 않게 · bossfx.js)
        if (!G.bfx) G.bfx = []; bfxTick(dt);
        if (G.map.M.bs) bsTick(dt);   // v309 천자문 글자
        if (G.tgHole || G.map.M.tg) tgTick();   // v321 화이트홀 · 장영실
        awTick(dt); petKindTick(dt);   // v328
        if (G.map.M.tg) tgTick2(dt);   // v324 구슬 쿨타임 · 등불 · 숨기
        if (G.map.M.dr) drTick(dt);   // v301 성문 지키기 · 기왓장
        drSetTick(dt);   // v302 동래성 수성 (제자리 · 반격)   // v173 보스 기술 바닥 효과
        // 몬스터
        const dtAll = dt;
        G.mons.forEach(m => {
          const dt = m.dimT > 0 && !m.dead ? (m.dimT -= dtAll, dtAll * (1 - DIM_K)) : dtAll;   // v328 어둑시니 펫 「커지는 어둠」: 이동·공격(모든 몸 움직임) −40%
          if (m.pvp) return;   // v143 결투 상대 자리 (움직임은 상대 위치)
          if (m.dummy) { dummyTick(m, dt); return; }   // v144 허수아비
          if (m.dead) { if (m.noRespawn) return; if ((m.respawn -= dt) <= 0) { const n = makeMon(m.def, m.lvl0 || m.lvl, m.boss); Object.assign(m, n); m.kb = null; m.pd = 0; } return; }   // v372 pd = 파티원이 준 피해
          if (m.pend) return;   // v372 파티원 쪽: 방장이 죽음을 정할 때까지
          if (m.ysInv) { m.flash -= dt; return; }   // v173 왜선 단계: 와키자카는 멈춰 서서 지켜봄
          m.flash -= dt; m.cd -= dt * (m.def.aspd || 1); if (m.lunge > 0) m.lunge -= dt; if (m.knock) m.knock *= Math.pow(0.001, dt);
          if (m.kb) { const k = Math.min(dt, m.kb.t); moveMon(m, m.kb.vx * k, m.kb.vy * k); if ((m.kb.t -= dt) <= 0) m.kb = null; }   // v274 넉백 (부드럽게 밀림)
          if (m.burn) { m.burn.t -= dt; m.burn.tick -= dt; if (m.burn.tick <= 0) { m.burn.tick = 0.5; let bd = Math.max(1, Math.round(m.burn.dps * 0.5)); if (m.inv2 > 0 || m.hidden) bd = 0; else if (m.def.bsBoss && bsWpnEn() < BS.minEn) bd = 0; else if (m.shieldHp > 0) { const k = Math.min(m.shieldHp, bd); m.shieldHp -= k; bd -= k; } if (bd > 0) { m.hp -= bd; float(m.x, m.y - m.spr.h, bd, '#FF9A3D'); if (m.hp <= 0) { killMon(m); return; } } } if (m.burn.t <= 0) m.burn = null; }   // v187 고침: 화상이 '죽지 않는 분노'·땅속·보호막을 뚫고 피해를 주던 것
          if (m.psn) { m.psn.t -= dt; m.psn.tick -= dt; if (m.psn.tick <= 0) { m.psn.tick = 0.5; let bd = Math.max(1, Math.round(m.psn.dps)); if (m.inv2 > 0 || m.hidden || m.ysInv || m.jd) bd = 0; else if (m.def.bsBoss && bsWpnEn() < BS.minEn) bd = 0; else if (m.shieldHp > 0) { const k = Math.min(m.shieldHp, bd); m.shieldHp -= k; bd -= k; } if (bd > 0) { m.hp -= bd; float(m.x, m.y - m.spr.h, bd, '#7DFF6A'); if (m.hp <= 0) { killMon(m); return; } } } if (m.psn && m.psn.t <= 0) m.psn = null; }   // v272 이무기 비늘 검 독
          if (m.curse > 0) m.curse -= dt;
          if (m.ghost > 0) { m.ghost -= dt; if (m.ghost <= 0 && (solidAt(G.map, m.x, m.y) || solidAt(G.map, m.x - 8, m.y - 2) || solidAt(G.map, m.x + 8, m.y - 2))) m.ghost = 0.15; }   // v202 통과가 끝날 때 나무·바위 속이면 빠져나올 때까지 조금 더
          if (m.def.noCC) { m.stun = 0; m.slow = 0; m.burn = null; m.curse = 0; }   // v177 와키자카: 어디서 걸려도 바로 풀림
          if (m.def.jjBoss) { if (!G.dead) m.aggro = true; if (jjDoomTick(m, dt)) return; }
          if (m.def.cjBoss) { if (!G.dead) m.aggro = true; if (cjBossTick(m, dt)) return; }   // v295 이무기: 반룡·즉사기·돌아서기   // v224 우키타: 즉사기 (체력 단계)
          if (m.bsObj) { if (bsObjTick(m, dt)) return; }   // v309 부산 가마·깃발·명령서
          if (m.bsGuard && !G.dead) { if (bsGuardTick(m, dt)) return; }   // v309 잠입 보초
          if (m.def.bsK && !G.dead) { m.aggro = !m.bsWait; if (m.def.bsBoss && !m.isClone && bsBossTick(m, dt)) return; if (bsGenTick(m, dt)) return; }   // v309 부산 장수·호랑이·히데요시
          if (m.def.tgBoss && !m.isClone && !G.dead) { if (tgBossTick(m, dt)) return; }   // v324 시간의 틈 맵 보스
          if (m.drSign) { m.flash -= dt; m.stun = 0; return; }   // v302 목판 (움직이지 않음)
          if ((m.def.drGen != null || m.def.drBoss) && !G.dead) { m.aggro = true; if (m.def.drBoss && !m.isClone && drBossTick(m, dt)) return; if (drGenTick(m, dt)) return; }   // v301 동래 장수 · v302 고니시 3단계
          if (m.stun > 0) { m.stun -= dt; return; }
          if (m.drW && drWaveMon(m, dt)) return;   // v301 성문 지키기 물결
          if (monTick2(m, dt) && !(m.hidden && m.cast)) return;   // v173 알·땅굴·투명·포탑·정령·2단계
          const slowF = m.slow > 0 ? 0.5 : 1; if (m.slow > 0) m.slow -= dt;
          const ptT = ptTarget(m), tgx = ptT ? ptT.x : G.px, tgy = ptT ? ptT.y : G.py;   // v372 파티: 방장 쪽 몬스터는 가까운 사람을 쫓음 (파티원 쪽 공격은 파티원 컴퓨터가 계산)
          const dx = tgx - m.x, dy = tgy - m.y, d = Math.hypot(dx, dy), home = Math.hypot(m.x - m.hx, m.y - m.hy);
          if (m.kind === 'aggro' || m.kind === 'shoot' || m.kind === 'boss') { if (d < (m.boss ? 320 : 200)) m.aggro = true; }
          if (m.aggro && (d > 520 || home > 640)) { m.aggro = false; }
          if ((G.dead || G.ptDown) && !ptT) m.aggro = false;
          const sp = m.spd * slowF * dt;
          if (m.aggro) {
            if (m.kind === 'shoot') {
              const want = 170; if (d > want + 30) moveMon(m, dx / d * sp, dy / d * sp); else if (d < want - 40) moveMon(m, -dx / d * sp, -dy / d * sp);
              if (m.cd <= 0 && d < 300 && !ptT) { m.cd = 2.2; m._va = performance.now(); const a = Math.atan2(G.py - 24 - (m.y - m.spr.h / 2), G.px - m.x); const rel = m.el || D.RG_EL[m.def.ri != null ? m.def.ri : G.map.M.region]; G.shots.push({ x: m.x, y: m.y - m.spr.h / 2, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 1.6, dmg: m.atk * 0.8, lvl: m.lvl, r: 6, color: ELEM[rel].color, color2: ELEM[rel].light, mine: false, monEl: 'dark', el: rel }); m.lunge = 0.2; }
            } else {
              if (d > m.r + 12 && !m.cast) chaseMon(m, dx / d, dy / d, sp, dt);
              if (d < m.r + 22 && m.cd <= 0 && !ptT) { m.cd = m.def.hard ? 0.8 : m.boss ? 1.4 : 1.2; m.lunge = 0.25; m._va = performance.now(); const md = hitPlayer(m.atk, m.lvl); if (md && m.el && Math.random() < 0.25) pStatus(m.el, md, m); }   // v87 몸통 박치기 = 물리 피해 + 25% 확률로 속성 효과
              if (m.boss) {
                if (m.def.skills || m.skl) bossSkill(m, dt, d);   // v69 저승 보스 기술
                else if (!m.slam && m.cd <= 0.2 && Math.random() < 0.01 + dt) m.slam = { t: 0, x: m.x, y: m.y - 20 };
                const sel = m.el || D.RG_EL[G.map.M.region];
                if (m.slam) { m.slam.t += dt; if (m.slam.t >= 0.9) { const sr = slamRo(m); if (gDist(G.px - m.slam.x, G.py - 20 - m.slam.y, 0.6) < sr) hitPlayer(m.atk * 1.5, m.lvl, sel, m.slam); Fx.nova(m.slam.x, m.slam.y, sr, [sel, 'earth']); G.shake = Math.max(G.shake, 9); m.slam = null; m.slamRo = 0; m.cd = m.def.slamCd || (m.def.hard ? 1.2 : 2.2); } }   // v171 내려찍기 범위·쿨타임 (광개토대왕 slamR·slamCd)
              }
            }
          } else {
            m.wt -= dt; m.path = null;
            if (m.wt <= 0) { m.wt = rand(1.5, 3.5); const a = Math.random() * Math.PI * 2, go = Math.random() < 0.6; m.wx = go ? Math.cos(a) : 0; m.wy = go ? Math.sin(a) : 0; if (home > 140) { const b = Math.atan2(m.hy - m.y, m.hx - m.x); m.wx = Math.cos(b); m.wy = Math.sin(b); } }
            moveMon(m, m.wx * sp * 0.5, m.wy * sp * 0.5);
          }
        });
        Fx.mon = false;
        ptAfterMons(dt);   // v372 파티원 쪽 몬스터 자리·피해
        // 탄
        G.shots = G.shots.filter(s => {
          if (s.upd) s.upd(s, dt);   // v173 유도·부메랑·분열
          s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; Fx.trail(s, dt);
          if (s.life <= 0 || solidAt(map, s.x, s.y + 16) && map.at(Math.floor(s.x / TS), Math.floor((s.y + 16) / TS)) !== 4) return false;
          if (s.ghost) return true;   // 다른 사람 마법 그림 (피해 없음)
          if (s.mine) {
            for (const m of G.mons) {
              if (m.dead || s.hit.has(m)) continue;
              if (mDist(m, s.x, s.y) < s.r) { s.hit.add(m); hitMon(m, s.dmg, s.els); Fx.shotHit(s); if (!s.pierce) return false; }
            }
          } else if (Math.hypot(G.px - s.x, G.py - 24 - s.y) < 16 + s.r) { hitPlayer(s.dmg, s.lvl, s.el, s); if (s.onHit) s.onHit(s); return false; }
          else if (G.tgK && !s.nm && !G.dead && Math.hypot(G.px - s.x, G.py - 24 - s.y) < 56 + s.r) { s.nm = true; tgGauge(2); }   // v327 탄을 아슬아슬하게 피함
          return true;
        });
        // 장판
        G.pools = G.pools.filter(p => {
          p.t += dt; p.tick -= dt;
          if (p.tick <= 0) { p.tick = 0.5; G.mons.forEach(m => { if (!m.dead && Math.hypot(m.x - p.x, m.y - 8 - p.y) < p.r + (m.boss ? Math.max(m.r, (m.spr.w || 60) * 0.26) : m.r)) hitMon(m, p.dmg, p.els, { noStun: true }); }); }
          return p.t < p.dur;
        });
        // 효과 (떨어지는 마법은 시간이 되면 피해)
        G.fxs = G.fxs.filter(f => {
          f.t += dt;
          if (f.type === 'strike' && !f.done && f.t >= f.dur * 0.6) { f.done = true; G.mons.forEach(m => { if (!m.dead && mDist(m, f.x, f.y) < f.r) hitMon(m, f.dmg, f.els); }); }
          return f.t < f.dur;
        });
        G.texts = G.texts.filter(t => (t.t += dt) < 1.1);
        if (G.saveT > (CFG.autosaveSec || 20)) save(false);
        if (G.srvT > (CFG.serverSaveSec || 60) && G.dirty) save(true);
      }

      /* ---------- 그리기 (v40 그래픽 강화) ----------
       *  땅 → 물결 → 바닥 효과(마법진·장판·예고) → 나무·건물·몬스터·나(아래쪽이 앞) → 탄 → 빛나는 효과·입자 → 글자
       *  → 지역 분위기(날씨·안개·어둠) → 화면 흔들림 · 맞으면 붉은 번쩍 → HUD(초상화·막대·작은 지도·마법 칸) */
      // v333 이름표·글자를 안개·눈보라 위에: 그리는 동안 글자(strokeText/fillText)를 모아 두었다가 지역 분위기를 그린 뒤 한꺼번에 그림
      //  (밝은 눈밭에서 출구 이름·이름표가 흐려지던 문제 · 어두운 곳(동굴·칠흑·꺼진 등불)은 그대로 어둠 아래)
      const lblQ = []; let lblOn = false;
      function lblHook(c) {
        if (c.__lblT) return; const sT = c.strokeText, fT = c.fillText; c.__lblT = [sT, fT];
        const rec = (k, self, a) => lblQ.push([k, a, self.getTransform(), self.font, self.fillStyle, self.strokeStyle, self.lineWidth, self.textAlign, self.textBaseline, self.globalAlpha, self.globalCompositeOperation, self.lineJoin]);
        c.strokeText = function (...a) { if (lblOn && this === ctx) { rec(0, this, a); return; } return sT.apply(this, a); };
        c.fillText = function (...a) { if (lblOn && this === ctx) { rec(1, this, a); return; } return fT.apply(this, a); };
      }
      function lblFlush(c) {
        lblOn = false; if (!lblQ.length) return; const [sT, fT] = c.__lblT;
        c.save();
        for (const q of lblQ) { c.setTransform(q[2]); c.font = q[3]; c.fillStyle = q[4]; c.strokeStyle = q[5]; c.lineWidth = q[6]; c.textAlign = q[7]; c.textBaseline = q[8]; c.globalAlpha = q[9]; c.globalCompositeOperation = q[10]; c.lineJoin = q[11]; (q[0] ? fT : sT).apply(c, q[1]); }
        c.restore(); lblQ.length = 0;
      }
      function exitNames(c, map, cx) {   // v333 draw() 에서 옮김 · 지역 분위기 다음에 그림
        // 출구 이름
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textBaseline = 'alphabetic';
        const mapLabel = M => (M.kind === 'village' ? M.name : M.custom ? `${M.name} (Lv.${M.rec})` : `${M.no}. ${M.name} (Lv.${M.rec})`);
        const ex = (id, x, al, yy, pre, post) => { const M = MAPBY[id]; if (!M) return; const t = (pre || (al === 'left' ? '← ' : '')) + mapLabel(M) + (post || (al === 'right' ? ' →' : '')), y = yy == null ? (map.mid + 3.4) * TS : yy; c.textAlign = al; const tw = c.measureText(t).width, bx = al === 'left' ? x - 6 : al === 'right' ? x - tw - 6 : x - tw / 2 - 6; c.fillStyle = 'rgba(16,20,52,.82)'; rr(c, bx, y - 15, tw + 12, 21, 8); c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#FFD23F'; c.stroke(); c.fillStyle = '#FFE45C'; c.fillText(t, x, y); };   // v331 출구 이름 = 남색 띠 + 노란 글자 (눈밭에서도 보이게)
        (map.gates || []).forEach(g => {   // v134 출구 이름 (위·아래·옆)
          const m2 = (g.a0 + g.a1 + 1) / 2;
          if (g.side === 'l' && cx <= 4) ex(g.to, 8, 'left', g.legacy ? null : (m2 + 2.9) * TS);
          else if (g.side === 'r' && cx >= map.w * TS - W - 4) ex(g.to, map.w * TS - 8, 'right', g.legacy ? null : (m2 + 2.9) * TS);
          else if (g.side === 'u') ex(g.to, m2 * TS, 'center', 2.1 * TS, '↑ ', ' ');
          else if (g.side === 'd') ex(g.to, m2 * TS, 'center', (map.h - 1.5) * TS, '↓ ', ' ');
        });
      }
      function lblDark(map) {   // 어두운 곳은 이름표도 어둠 아래 (몬스터가 어둠 속에서 다 보이지 않게)
        const M = map.M, md = M.def && M.def.cjMood;
        return (Fx.ambDark && Fx.ambDark(map.R === D.REGIONS[M.region] ? M.region : 0)) || md === 'dark' || (M.tg === 'orb' && M.orb === 4 && !tgB()[4]);
      }
      let cam = { x: 0, y: 0 };
      const glowLights = [];
      function draw(now) {
        const map = G.map, c = ctx;
        // v150 큰 보스(사방신)가 가까우면 화면 가운데를 플레이어와 보스 몸 사이로 옮겨 보스가 더 잘 보이게
        let fx = G.px, fy = G.py - 30; if (map.M.jj === 'shrine' && G.py < 18 * TS) fy -= 140;   // v224 사당이 다 보이게 화면을 조금 위로
        const bb = !G.ysNav && G.mons.find(m => (m.hr || (map.M.bs && m.def.bsK && !m.def.bsTiger && !m.isClone)) && !m.dead);   // v309 부산 장수·히데요시도 몸이 화면에 다 들어오게   // v173 왜선 단계엔 나를 가운데로 (배 8척이 다 보이게)
        if (bb && map.M.bs) { if (Math.hypot(bb.x - G.px, bb.y - G.py) < 760) { fx += (bb.x - fx) * 0.3; fy = Math.min(fy, Math.max(bb.y - 40 - (G.touch ? 60 : 0), G.py - (G.touch ? 150 : 200))); } }   // v309 부산: 장수 발을 화면 가운데쯤 → 머리가 위 안내 줄에 안 가림 (나는 아래 기술 칸 위)
        else if (bb && Math.hypot(bb.x - G.px, bb.y - G.py) < 760) { const k = 0.5, ty = bb.y - (bb.def.float ? 26 : 0) - bb.spr.h * 0.5; fx += (bb.x - fx) * 0.3; fy += (ty - fy) * k; }
        G.camF = G.camF && G.camF.m === map && bb ? { m: map, x: G.camF.x + (fx - G.camF.x) * 0.08, y: G.camF.y + (fy - G.camF.y) * 0.08 } : { m: map, x: fx, y: fy };
        cam.x = map.w * TS <= W ? (map.w * TS - W) / 2 : clamp(G.camF.x - W / 2, 0, map.w * TS - W);   // 작은 지도(건물 안)는 화면 가운데
        cam.y = map.h * TS <= H ? (map.h * TS - H) / 2 + 12 : clamp(G.camF.y - H / 2, 0, map.h * TS - H);
        let sx = 0, sy = 0; if (G.shake > 0.2 && SET.shake) { sx = rand(-G.shake, G.shake); sy = rand(-G.shake, G.shake); }
        const cx = Math.round(cam.x + sx), cy = Math.round(cam.y + sy);
        if (G.room) { c.fillStyle = '#0F1430'; c.fillRect(0, 0, W, H); c.drawImage(map.ground, -cx, -cy); }
        else { c.fillStyle = map.R.sky; c.fillRect(0, 0, W, H);
        c.drawImage(map.ground, clamp(cx, 0, map.ground.width - W), clamp(cy, 0, map.ground.height - H), W, H, clamp(cx, 0, map.ground.width - W) - cx, clamp(cy, 0, map.ground.height - H) - cy, W, H); }
        c.save(); c.translate(-cx, -cy);
        if (G.room) drawRoomFx(c, now, true);
        const view = { x: cx, y: cy, w: W, h: H };
        // 물결 (보이는 물 칸만)
        const lava = map.R.water === '#FF5A2A';
        c.globalCompositeOperation = lava ? 'lighter' : 'source-over';
        for (const [tx, ty] of map.water) {
          const X = tx * TS, Y = ty * TS; if (X < cx - TS || X > cx + W || Y < cy - TS || Y > cy + H) continue;
          const ph = now / (lava ? 700 : 500) + tx * 0.7 + ty * 1.3;
          c.globalAlpha = lava ? 0.25 + 0.2 * Math.sin(ph) : 0.35 + 0.25 * Math.sin(ph);
          c.fillStyle = lava ? '#FFB13D' : '#FFFFFF';
          c.fillRect(X + 4 + ((now / 40 + tx * 9) % 20), Y + 12 + Math.sin(ph) * 3, 8, 2);
          c.fillRect(X + 18 - ((now / 55 + ty * 7) % 16), Y + 22 + Math.cos(ph) * 2, 6, 2);
        }
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        // 출구 화살표 (움직이며 빛남)
        const arrows = (X, dir) => { for (let i = 0; i < 3; i++) { const yy = (map.mid - 0.5) * TS + i * 22, off = ((now / 300 + i * 0.3) % 1) * 14 * dir; c.globalAlpha = 0.5 + 0.4 * Math.sin(now / 200 + i); c.fillStyle = '#FFF6C2'; c.beginPath(); c.moveTo(X + off, yy); c.lineTo(X + off + dir * 14, yy + 7); c.lineTo(X + off, yy + 14); c.fill(); } c.globalAlpha = 1; };
        const arrowsV = (Y, xc, dir) => { for (let i = 0; i < 3; i++) { const xx = xc - 33 + i * 22, off = ((now / 300 + i * 0.3) % 1) * 14 * dir; c.globalAlpha = 0.5 + 0.4 * Math.sin(now / 200 + i); c.fillStyle = '#FFF6C2'; c.beginPath(); c.moveTo(xx, Y + off); c.lineTo(xx + 7, Y + off + dir * 14); c.lineTo(xx + 14, Y + off); c.fill(); } c.globalAlpha = 1; };
        (map.gates || []).forEach(g => {   // v134 출구마다 화살표 (위·아래·옆)
          const m2 = (g.a0 + g.a1 + 1) / 2;
          if (g.side === 'l' && cx < 80) { if (g.legacy) arrows(14, -1); else { const yy0 = (m2 - 1) * TS; for (let i = 0; i < 3; i++) { const yy = yy0 + i * 22, off = ((now / 300 + i * 0.3) % 1) * -14; c.globalAlpha = 0.5 + 0.4 * Math.sin(now / 200 + i); c.fillStyle = '#FFF6C2'; c.beginPath(); c.moveTo(14 + off, yy); c.lineTo(off, yy + 7); c.lineTo(14 + off, yy + 14); c.fill(); } c.globalAlpha = 1; } }
          else if (g.side === 'r' && cx > map.w * TS - W - 80) { if (g.legacy) arrows(map.w * TS - 14, 1); else { const yy0 = (m2 - 1) * TS, X = map.w * TS - 14; for (let i = 0; i < 3; i++) { const yy = yy0 + i * 22, off = ((now / 300 + i * 0.3) % 1) * 14; c.globalAlpha = 0.5 + 0.4 * Math.sin(now / 200 + i); c.fillStyle = '#FFF6C2'; c.beginPath(); c.moveTo(X + off, yy); c.lineTo(X + off + 14, yy + 7); c.lineTo(X + off, yy + 14); c.fill(); } c.globalAlpha = 1; } }
          else if (g.side === 'u' && cy < 80) arrowsV(24, m2 * TS, -1);
          else if (g.side === 'd' && cy > map.h * TS - H - 80) arrowsV(map.h * TS - 24, m2 * TS, 1);
        });
        // 바닥 효과
        Fx.drawFx(c, true, now);
        G.pools.forEach(p => Fx.drawPool(c, p, now));
        G.mons.forEach(m => { if (m.slam) Fx.slamWarn(c, m.slam.x, m.slam.y + 20, slamRo(m), Math.min(1, m.slam.t / 0.9), now, m.el); });
        if (map.M.jj) drawJjGround(c, now);
        if (map.M.cj) drawCjGround(c, now);   // v295 용소: 열두대 바위 · 대홍수 물 · 가야금 줄   // v224 즉사기 바닥 (색 링 · 바위 뒤 안전 그림자)
        G.mons.forEach(m => {   // v69 보스 기술 예고: 칼비 자리 · 돌진 방향
          const k = m.cast; if (!k || m.dead) return;
          if (k.k === 'blades') k.pts.forEach(q => { Fx.slamWarn(c, q.x, q.y + 20, m.def.bladeR || (BIG(m) ? 60 : 46), Math.min(1, k.t / 1.0), now, m.el); if (Fx.bBlade) Fx.bBlade(c, q.x, q.y + 20, Math.min(1, k.t / 1.0), now, m.el); });   // v289 칼이 하늘에서 내려옴
          if (k.k === 'charge' && k.t < 0.7) { if (Fx.bChargeWarn) Fx.bChargeWarn(c, m.x, m.y - 10, k.a, 250, 2 * m.r, now, m.el); else { c.save(); c.globalAlpha = 0.35 + 0.3 * Math.sin(now / 60); c.strokeStyle = '#FF3A3A'; c.lineWidth = 2 * m.r; c.lineCap = 'round'; c.beginPath(); c.moveTo(m.x, m.y - 10); c.lineTo(m.x + Math.cos(k.a) * 250, m.y - 10 + Math.sin(k.a) * 250); c.stroke(); c.restore(); } }   // v289 화살표 물결
        });
        // 나무·건물·몬스터·나 — 아래쪽(sy)이 큰 것이 앞
        const list = [];
        for (const o of map.objs) { if (o.x > cx + W + 40 || o.x + o.img.width < cx - 40 || o.y > cy + H + 40 || o.y + o.img.height < cy - 40) continue; list.push({ y: o.sy, o }); }
        G.mons.forEach(m => { if (!m.dead && !m.pvp) list.push({ y: m.y, m }); });
        (G.npcs || []).forEach(n => list.push({ y: n.y, n }));
        if (net) net.peers.forEach(pp => list.push({ y: pp.y, pp }));
        if (G.room) drawRoomFx(c, now, false);   // 벽난로 불·촛불 등은 사람보다 먼저 (머리 위 느낌표·말풍선이 가려지지 않게)
        // v149 펫: 나 · 다른 사람 옆을 따라다님 (작은 몬스터 그림)
        const pdt = Math.min(0.1, (now - (G.petT || now)) / 1000); G.petT = now;
        const mp = myPetId(); if (mp && !G.duel) { const q = petFollow(G, G.px - (G.face || 1) * 34, G.py - 4, pdt); list.push({ y: q.y, pet: { id: mp, x: q.x, y: q.y, face: G.px >= q.x ? 1 : -1, ph: 0 } }); }
        if (net) net.peers.forEach(pp => { if (!pp.pet || !PETBY[pp.pet]) return; const q = petFollow(pp, pp.x - (pp.face || 1) * 34, pp.y - 4, pdt); list.push({ y: q.y, pet: { id: pp.pet, x: q.x, y: q.y, face: pp.x >= q.x ? 1 : -1, ph: 2 } }); });
        if (DR && map.M.id === DR.home) drGateMark(list, now);   // v306 동래 12시 던전 입구 표시
        if (map.M.tg) tgProps2(list, now);   // v324 껍데기 · 즉사기 · 등불 · 정예
        if (G.tgHole || map.M.tg) tgProps(list, now);   // v321 화이트홀 · 장영실 · 일곱 구슬 제단
        if (map.M.bs) bsProps(list, now);   // v309 부산 소품·넋·천자문 글자
        if (map.M.dr) drProps(list, now);   // v301 성벽·성문·지붕·넋
        list.push({ y: G.py, me: true }); list.sort((a, b) => a.y - b.y);
        lblHook(c); lblQ.length = 0; lblOn = !G.room && !lblDark(map);   // v333 여기부터 글자는 모아 두기
        list.forEach(e => (e.me ? drawMe(c, now) : e.pet ? drawPetAt(c, e.pet.id, e.pet.x, e.pet.y, e.pet.face, now, e.pet.ph) : e.m ? drawMon(c, e.m, now) : e.n ? drawNpc(c, e.n, now) : e.pp ? drawPeer(c, e.pp, now) : e.drp ? e.drp(c) : drawObj(c, e.o, now)));
        if (G.ysNav) drawYsNav(c, now);   // v173 왜선 · 거북선
        if (G.bfx) drawBossFx(c, now);   // v173 보스 기술 표시
        drawSasinFx(c, map, now);   // v150 사신의 땅 (바위 글씨 · 사방신 불 · 왕을 죽인 검 빛)
        if (map.M.bs) bsTop(c, now);   // v309
        if (map.M.dr) { drTop(c, now); drawDrBoss(c, now); }   // v301 창 울타리 · 연막 · 기왓장
        if (map.M.jj) drawJjTop(c, now);   // v224 보스 머리 위 링 · 붉은 기운
        sayFlush(c);   // v158 말풍선은 비석보다 위에
        if (G.room) {
          const ex = map.exit, dx = (ex.x0 + ex.x1 + 1) / 2 * TS, dy = (ex.y + 0.5) * TS, k = Math.abs(Math.sin(now / 300));
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; c.strokeText('▼ 나가기', dx, dy - 22 + k * 3); c.fillStyle = '#FFF6C2'; c.fillText('▼ 나가기', dx, dy - 22 + k * 3);
        }
        // 분수 물보라
        if (map.fountain && !map.paintV && Math.random() < 0.5) Fx.emit({ x: (imgOk('bld_fountain') ? (map.fx + 1) * TS - 24 : map.fountain.x) + rand(-4, 4), y: imgOk('bld_fountain') ? (map.fy + 1) * TS - 26 : map.fountain.y, vx: rand(-50, 50), vy: rand(-150, -90), g: 420, life: 0.7, size: 3, color: pick(['#FFFFFF', '#BDE8FF', '#8AD0FF']), shape: 'drop', add: false });
        // 탄
        G.shots.forEach(s => Fx.drawShot(c, s, now));
        // 빛나는 효과 · 입자
        Fx.drawFx(c, false, now);
        Fx.drawParts(c, view);
        // 글자 (톡 튀어나왔다가 올라가며 사라짐)
        c.textAlign = 'center'; c.textBaseline = 'middle';
        let lastF = '';
        G.texts.forEach(t => {
          if (t.dmg && (SET.dmgNum === 'off' || (SET.dmgNum === 'hurt' && !t.hurt))) return;   // v351 피해 숫자 설정
          if (!SET.getTxt && typeof t.text === 'string' && t.text.startsWith('획득')) return;
          const k = t.t / 1.1, pop = t.t < 0.12 ? 0.6 + t.t / 0.12 * 0.7 : t.t < 0.22 ? 1.3 - (t.t - 0.12) / 0.1 * 0.3 : 1, size = Math.round((t.big ? 22 : t.dmg ? 17 : 14) * pop / 3) * 3;   // v174 렉: 글자 크기를 3px 단위로 (글꼴을 매번 새로 만들지 않게)
          c.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.5) * 2); const fnt = size + 'px "Jua", "Malgun Gothic", sans-serif'; if (lastF !== fnt) { c.font = lastF = fnt; }
          const y = t.y - t.t * 40; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.strokeText(t.text, t.x, y); c.fillStyle = t.color; c.fillText(t.text, t.x, y);
        });
        c.globalAlpha = 1;
        const lblWas = lblOn; lblOn = false; c.restore();   // v333 출구 이름은 분위기 뒤에 (아래 exitNames)
        // 지역 분위기 (어두운 지역은 나·빛나는 것 둘레만 밝게)
        glowLights.length = 0;
        glowLights.push({ x: G.px - cx, y: G.py - 30 - cy, r: 190, col: '#FFF6C2' });
        map.glows.forEach(g => { const x = g.x - cx, y = g.y - cy; if (x > -100 && x < W + 100 && y > -100 && y < H + 100) glowLights.push({ x, y, r: g.r, col: g.col, a: 0.85 }); });
        G.shots.forEach(s => { if (s.mine) glowLights.push({ x: s.x - cx, y: s.y - cy, r: 60, col: Fx.pal((s.els && s.els[0]) || 'light')[2] }); });
        G.pools.forEach(p => glowLights.push({ x: p.x - cx, y: p.y - cy, r: p.r * 1.2 }));
        if (map.M.jj) jjGlows(map, cx, cy, now);   // v224 등불·블랙홀·사당 빛
        if (G.ysNav) { const N = G.ysNav; if (N.bless) glowLights.push({ x: G.px - cx, y: G.py + 20 - cy, r: 230, col: '#FFE9A0' }); N.ships.forEach(sh => { const p = ysShipPos(N, sh); glowLights.push({ x: p.x - cx, y: p.y - 40 - cy, r: 130, col: '#FFD8B0', a: 0.7 }); }); }   // v173 배가 어둠에 묻히지 않게
        if (G.room) {   // 건물 안: 따뜻한 빛 + 가장자리 어둡게
          c.save(); c.globalCompositeOperation = 'lighter';
          map.glows.forEach(g => { const fl = 0.85 + 0.15 * Math.sin(now / 130 + g.x); Fx.drawGlow(c, g.x - cx, g.y - cy, g.r, g.col, 0.32 * fl); });
          c.restore();
          const vg = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(10,14,36,0)'); vg.addColorStop(1, 'rgba(10,14,36,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
        } else Fx.drawAmbient(c, map.R === D.REGIONS[map.M.region] ? map.M.region : 0, W, H, { x: cx, y: cy }, now, glowLights, map.paintV ? 0.3 : null);
        if (map.M && map.M.hell && !map.noTint) { c.fillStyle = `rgba(150, 20, 30, ${0.2 + Math.sin(now / 900) * 0.04})`; c.fillRect(0, 0, W, H); }   // v69 저승: 붉은 기운
        if (map.M.dr || map.M.bs) drMood(c, now, cx, cy);   // v316 부산왜성도 불씨·재   // v306 불씨·재 · 붉은 가장자리
        if (map.M.cj) drawCjMood(c, now, cx, cy);
        if (map.M.tg) tgMood(c, now, cx, cy);   // v324 꺼진 등불의 성 어둠   // v300 방마다 분위기 (눈·불·칠흑·먼지·봉인)
        if (lblWas) lblFlush(c);   // v333 이름표·피해 숫자를 안개·눈보라 위에
        c.save(); c.translate(-cx, -cy); exitNames(c, map, cx);   // v333 출구 이름(남색 띠+노란 글자)도 안개·눈보라 위에
        c.restore();
        if (G.hurt > 0) { c.fillStyle = 'rgba(255,40,60,' + (G.hurt * 1.2).toFixed(3) + ')'; c.fillRect(0, 0, W, H); }
        if (G.flash > 0) { c.fillStyle = 'rgba(255,255,255,' + (G.flash * 1.5).toFixed(3) + ')'; c.fillRect(0, 0, W, H); }
        drawHud(c, now);
        if (map.M.ys && S.ysMural && !G.room) drawYsBless(c, now);
        if (map.M.cj && !G.room) drawCjHud(c, now);
        if (map.M.bs && !G.room) drawBsHud(c, now);   // v309 부산 층 풀이 알림
        if (map.M.dr && !G.room) { drawDrHud(c, now); drawDrBossHud(c, now); } else G.drBtn = null;
        if (map.M.tg === 'boss' && !G.room) { G.tgBtn = null; drawTgKingHud(c, now); } else { G.tgBtns = null; if (map.M.tg && !G.room) drawTgHud(c, now); else G.tgBtn = null; }   // v324 구슬 버튼   // v301 성문 체력   // v295 이무기 즉사기 초읽기
        drawAwHud(c, now);   // v328 구슬 각성 7칸
        if (map.M.jj && !G.room) drawJjHud(c, now);   // v224 즉사기 초읽기   // v173 이순신의 축복 (이 던전 안에서만)
        if (G.touch) drawTouch(c);
        if (pane === 'ysmural' && G.map.M.ys) { c.save(); c.fillStyle = 'rgba(60,120,240,.16)'; c.fillRect(0, 0, W, H); c.font = '16px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1D2340'; c.fillStyle = '#9AE6FF'; c.strokeText('⏳ 벽화를 맞추는 동안 시간이 멈췄다', W / 2, H - 92); c.fillText('⏳ 벽화를 맞추는 동안 시간이 멈췄다', W / 2, H - 92); c.restore(); }   // v180
        if (!G.dead) drawMenuTab(c, now);   // v173 지도 아래 메뉴 탭 (휴대폰 큰 화면용 · 터치 버튼보다 위에)
      }

      // v150 사신의 땅 그리기: 18번 사냥터 바위 글씨 · 어귀 문의 사방신 불 4개 · 광개토대왕 방의 왕을 죽인 검
      function bubble(c, x, y, text, col) {
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; const words = text.split(' '), lines = []; let ln = '';
        words.forEach(w => { const t = ln ? ln + ' ' + w : w; if (c.measureText(t).width > 260 && ln) { lines.push(ln); ln = w; } else ln = t; }); if (ln) lines.push(ln);
        const bw = Math.max(...lines.map(l => c.measureText(l).width)) + 24, bh = lines.length * 20 + 14, bx = x - bw / 2, by = y - bh;
        c.fillStyle = 'rgba(14,18,44,.92)'; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.roundRect ? c.roundRect(bx, by, bw, bh, 8) : c.rect(bx, by, bw, bh); c.fill(); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; lines.forEach((l, i) => c.fillText(l, x, by + 17 + i * 20));
      }
      // v158 선생님 11/17: 사람 말풍선을 모든 그림(광개토대왕비 등) 위에 — 그리기 끝에 한꺼번에
      function sayFlush(c) {
        const q = G.sayQ; if (!q || !q.length) return; G.sayQ = [];
        q.forEach(([n, top]) => {
          c.save(); c.globalAlpha = Math.min(1, n.sayT * 3); c.font = '13px "Jua", "Malgun Gothic", sans-serif';
          const tw = c.measureText(n.say).width + 20, bx = clamp(n.x - tw / 2, cam.x + 4, cam.x + W - tw - 4), by = top - 30;
          c.fillStyle = '#1D2340'; rr(c, bx - 2, by - 2, tw + 4, 30, 9); c.fill(); c.beginPath(); c.moveTo(n.x - 7, by + 26); c.lineTo(n.x + 7, by + 26); c.lineTo(n.x, by + 36); c.fill();
          c.fillStyle = '#FFFFFF'; rr(c, bx, by, tw, 26, 8); c.fill(); c.beginPath(); c.moveTo(n.x - 5, by + 25); c.lineTo(n.x + 5, by + 25); c.lineTo(n.x, by + 32); c.fill();
          c.fillStyle = '#1D2340'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(n.say, bx + 10, by + 14); c.restore();
        });
      }
      function drawSasinFx(c, map, now) {
        const GS = map.gStele;   // v149 구리마을 광개토대왕비: 가까이 가면 비문 (선생님 그림이 오면 그 그림을 위에 덮어 그림)
        if (GS) { const im = img79(GS.img); if (im) c.drawImage(im, Math.round(GS.x - im.naturalWidth / 2), Math.round(GS.y - im.naturalHeight + 6));
          if (Math.hypot(G.px - GS.x, G.py - GS.y) < 120) bubble(c, GS.x, GS.y - (im ? im.naturalHeight : 132) - 10, GS.name + ' — ' + GS.text, '#FFD23F'); }
        const R2 = map.sxRock;
        if (R2) { const d = Math.hypot(G.px - R2.x, G.py - R2.y); c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, R2.x, R2.y - 50, 46 + 6 * Math.sin(now / 400), '#9AE6FF', 0.22); c.restore(); if (d < 110) bubble(c, R2.x, R2.y - 100, R2.text, '#9AE6FF'); }
        const M = map.M; if (!M.sx) return;
        const gate = M.sx === 'npc' && img79('sx_gate');
        if (gate) {   // v150 Gemini 문 그림 (사신 넷이 새겨진 돌문 + 화로 넷) · 잡은 신의 화로에 불
          const k = 0.85, gw = gate.naturalWidth * k, gh = gate.naturalHeight * k, gx = (map.w >> 1) * TS - gw / 2, gy = 9 * TS - gh;
          c.drawImage(gate, gx, gy, gw, gh);
          [[120, 280, 'cr'], [177, 262, 'jj'], [235, 245, 'bh'], [292, 228, 'hm']].forEach(([bx, by, g], i) => {   // 화로 입구 자리 (그림 320×331 기준)
            const x = gx + bx * k, y = gy + by * k, on = S.sasin[g], col = SX.fire[g];
            if (on) { const f = Math.sin(now / 90 + i) * 3; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 14, 34 + f, col, 0.6); c.restore();
              c.fillStyle = col; c.beginPath(); c.moveTo(x - 11, y); c.quadraticCurveTo(x - 12, y - 18 - f, x, y - 34 - f); c.quadraticCurveTo(x + 12, y - 18 + f, x + 11, y); c.closePath(); c.fill();
              c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(x - 5, y); c.quadraticCurveTo(x - 5, y - 10, x, y - 20 - f); c.quadraticCurveTo(x + 5, y - 10, x + 5, y); c.closePath(); c.fill(); }
            c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#141833'; c.strokeText(SX.godName[g], x, y + 48); c.fillStyle = on ? col : '#9AE6FF'; c.fillText(SX.godName[g], x, y + 48);
          });
        } else if (M.sx === 'npc') {   // 위쪽 문 양옆 불 네 개 (청룡 노랑 · 주작 빨강 · 백호 흙색 · 현무 파랑) — 문 그림을 못 불러왔을 때
          const cx = (map.w >> 1) * TS, y = 3.2 * TS;
          [[-150, 'cr'], [-110, 'jj'], [110, 'bh'], [150, 'hm']].forEach(([dx, g]) => {
            const x = cx + dx, on = S.sasin[g], col = SX.fire[g];
            c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 26, 16, 5, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#141833'; c.fillRect(x - 5, y, 10, 26); c.fillStyle = '#3A4466'; c.fillRect(x - 3, y, 6, 26);
            c.fillStyle = '#141833'; c.beginPath(); c.moveTo(x - 16, y - 4); c.lineTo(x + 16, y - 4); c.lineTo(x + 10, y + 6); c.lineTo(x - 10, y + 6); c.closePath(); c.fill();
            c.fillStyle = on ? col : '#2A325E'; c.fillRect(x - 12, y - 3, 24, 4);
            if (on) { const f = Math.sin(now / 90 + dx) * 3; c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, x, y - 14, 30 + f, col, 0.55); c.restore();
              c.fillStyle = col; c.beginPath(); c.moveTo(x - 9, y - 4); c.quadraticCurveTo(x - 10, y - 18 - f, x, y - 30 - f); c.quadraticCurveTo(x + 10, y - 18 + f, x + 9, y - 4); c.closePath(); c.fill();
              c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(x - 4, y - 4); c.quadraticCurveTo(x - 4, y - 12, x, y - 18 - f); c.quadraticCurveTo(x + 4, y - 12, x + 4, y - 4); c.closePath(); c.fill(); }
            c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#141833'; c.strokeText(SX.godName[g], x, y + 42); c.fillStyle = on ? col : '#9AE6FF'; c.fillText(SX.godName[g], x, y + 42);
          });
        }
        if (M.sx === 'king' && kingSwordOn()) {   // 왕을 죽인 검이 화려하게 (빛 · 불꽃 · 번쩍)
          if (!G.kingSwordShown) { G.kingSwordShown = true;
            if (!swordToonSeen && toonEl) { swordToonSeen = true; showToon(swordCuts(), { title: '⚔ 왕을 죽인 검', go: '⚔ 싸우러 가기', done: () => { G.swordMorph = { t0: performance.now(), burst: false }; G.shake = 3; } }); }   // v170 처음엔 웹툰 먼저
            else { G.swordMorph = { t0: now, burst: false }; G.shake = 3; } }   // v151 선생님 11/15: 검이 머리 위로 떠올라 허술한 검 → 화려한 검으로 바뀌는 연출 (2.6초)
          const sm = G.swordMorph;
          if (sm) {
            const e = (now - sm.t0) / 1000, old = img79('ic_sw_king'), neu = img79('ic_sw_king2'), sx = G.px, sy = G.py - 80 - Math.min(1, e / 0.6) * 34, S0 = 78;
            if (e > 2.6) G.swordMorph = null;
            else {
              if (!sm.burst && e >= 0.95) { sm.burst = true; G.flash = 0.7; G.shake = 9; G.title = { t: 0, text: '왕을 죽인 검이 깨어났다!', sub: '광개토대왕을 쓰러뜨린 그 검 — 이 검이라야 대왕에게 피해가 들어감 · 상태 이상도 걸림' };
                for (let i = 0; i < 48; i++) { const a = Math.random() * Math.PI * 2, v = rand(120, 320); Fx.emit({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 260, life: 1.1, size: rand(2.5, 4.5), color: pick(['#FFD23F', '#FFFFFF', '#FF8A3D', '#9AE6FF']), shape: 'glow', add: true }); } }
              c.save();
              // 빛기둥: 땅에서 하늘로
              c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, e / 0.4) * (e > 2.1 ? Math.max(0, (2.6 - e) / 0.5) : 1) * 0.55;
              const gr = c.createLinearGradient(sx, G.py, sx, sy - 120); gr.addColorStop(0, 'rgba(255,210,63,0)'); gr.addColorStop(0.35, 'rgba(255,210,63,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
              const bw = 26 + 10 * Math.sin(now / 90); c.fillStyle = gr; c.fillRect(sx - bw / 2, sy - 120, bw, G.py - sy + 120);
              c.globalAlpha = 1; Fx.drawGlow(c, sx, sy, 50 + 25 * Math.min(1, e) + 8 * Math.sin(now / 80), e < 0.95 ? '#9AE6FF' : '#FFD23F', 0.7);
              // 번쩍 고리 (바뀌는 순간)
              if (e >= 0.95 && e < 1.6) { const k = (e - 0.95) / 0.65; c.strokeStyle = '#FFFFFF'; c.globalAlpha = 1 - k; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.arc(sx, sy, 20 + 140 * k, 0, Math.PI * 2); c.stroke(); c.strokeStyle = '#FFD23F'; c.beginPath(); c.arc(sx, sy, 10 + 90 * k, 0, Math.PI * 2); c.stroke(); }
              c.restore(); c.save(); c.translate(sx, sy);
              if (e < 0.95) {   // 허술한 검이 떨리며 금이 감
                const sh = e > 0.5 ? (e - 0.5) * 10 : 0; c.translate(rand(-sh, sh), rand(-sh, sh)); c.rotate(Math.sin(now / 60) * 0.05 * sh);
                if (old) c.drawImage(old, -S0 / 2, -S0 / 2, S0, S0);
                if (e > 0.55) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (e - 0.55) / 0.4; if (old) c.drawImage(old, -S0 / 2, -S0 / 2, S0, S0); }
              } else {   // 화려한 검: 크게 나타났다가 손으로 내려옴
                const k = Math.min(1, (e - 0.95) / 0.25), down = e > 2.0 ? (e - 2.0) / 0.6 : 0, sc = (0.6 + 0.6 * k) * (1 - 0.5 * down);
                c.translate((G.face || 1) * 18 * down, 40 * down); c.rotate(Math.sin(now / 200) * 0.06); c.globalAlpha = 1 - 0.6 * down;
                if (neu) c.drawImage(neu, -S0 * sc / 2 - 4, -S0 * sc / 2 - 4, S0 * sc + 8, S0 * sc + 8); else if (old) c.drawImage(old, -S0 / 2, -S0 / 2, S0, S0);
                if (Math.random() < 0.5) Fx.emit({ x: sx + rand(-20, 20), y: sy + rand(-20, 20), vx: rand(-20, 20), vy: rand(-70, -20), g: -10, life: 0.6, size: 2.5, color: pick(['#FFD23F', '#FFFFFF']), shape: 'glow', add: true });
              }
              c.restore();
            }
          }
          const hx = G.px + (G.face || 1) * 18, hy = G.py - 34;
          c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, hx, hy, 38 + 8 * Math.sin(now / 120), '#FFD23F', 0.55); Fx.drawGlow(c, G.px, G.py - 30, 70 + 10 * Math.sin(now / 300), '#FF8A3D', 0.18); c.restore();
          if (Math.random() < 0.6) Fx.emit({ x: hx + rand(-10, 10), y: hy + rand(-16, 10), vx: rand(-30, 30), vy: rand(-90, -30), g: -20, life: 0.7, size: 2.5, color: pick(['#FFD23F', '#FFFFFF', '#FFB13D']) });
        } else if (M.sx !== 'king') G.kingSwordShown = false;
      }
      function drawObj(c, o, now) {
        if (o.jj || o.jjGate) { drawJjObj(c, o, now); return; }   // v224 진주성 던전 소품
        if (o.ysSign) {   // v174 통영 아래쪽 '이순신 장군님 던전' 나무 푯말
          const cx = o.x + 76, by = o.sy; c.save();
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(cx, by, 26, 6, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#5A3A1E'; c.fillRect(cx - 4, by - 58, 8, 58); c.fillStyle = '#7A4E28'; c.fillRect(cx - 3, by - 58, 3, 58);
          c.fillStyle = '#3A2410'; rr(c, cx - 76, by - 92, 152, 40, 5); c.fill(); c.fillStyle = '#C8955A'; rr(c, cx - 73, by - 89, 146, 34, 4); c.fill();
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1D2340'; c.fillText('⚓ 이순신 장군님 던전', cx, by - 80); c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.fillText('↓ 통영 남쪽 바닷길', cx, by - 63);
          c.restore(); return;
        }
        if (o.sign) { const ri = D.SASIN.rockImg && img79(D.SASIN.rockImg); if (ri) { const ww = 104, hh = ri.naturalHeight * ww / ri.naturalWidth, cx = o.x + o.img.width / 2; c.drawImage(ri, Math.round(cx - ww / 2), Math.round(o.sy - hh + 8), ww, Math.round(hh)); } else c.drawImage(o.img, Math.round(o.x), Math.round(o.y)); return; }   // v151 입구 바위: Gemini 그림(SASIN.rockImg)이 들어오면 그림   // v150 글씨 새긴 바위
        if (o.p79) { const im = img79(o.p79); if (im) { const hh = im.naturalHeight * o.pw / im.naturalWidth; c.drawImage(im, Math.round(o.cx - o.pw / 2), Math.round(o.by - hh), o.pw, Math.round(hh));
          if (o.dr) { if (o.fire || o.smoke) drFireFx(c, o.cx, o.by - hh * (o.smoke ? 0.5 : 0.62), o.pw * 0.8, now, !o.fire); }   // v306 동래성 던전 불·연기
          else if (o.fire) { const fl = 0.7 + 0.3 * Math.sin(performance.now() / 95 + o.cx) * Math.sin(performance.now() / 157); c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, o.cx, o.by - hh * 0.6, o.pw * 0.6, '#FF8A2A', 0.32 * fl); c.restore(); }   // v186 불타는 집: 불빛이 일렁임
          if (o.label) { c.font = '13px "Jua", "Malgun Gothic", sans-serif'; const lw = c.measureText(o.label).width + 20, ly = Math.max(o.by - hh - 2, 16), lx = o.cx; c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(lx - lw / 2, ly - 11, lw, 22); c.fillStyle = '#5AD1FF'; c.fillRect(lx - lw / 2, ly + 10, lw, 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9AE6FF'; c.fillText(o.label, lx, ly + 1); } } return; }   // v80 진영 소품   // v169 명소 이름표
        // Meshy 그림이 있으면: 장애물은 칸 아래 가운데에 세움, 건물은 건물 칸 폭에 맞춤 (+ 이름표)
        if (o.fountain && imgOk('bld_fountain')) {   // v86 분수: Meshy 그림 (6×4 칸, 가운데 맞춤) + 물 반짝임
          const fim = imgOk('bld_fountain'), ww = 6 * TS, hh = fim.naturalHeight * ww / fim.naturalWidth, x0 = (G.map.fx + 1) * TS - ww / 2, y0 = (G.map.fy + 1) * TS - hh / 2;   // v158 분수 자리
          c.drawImage(fim, Math.round(x0), Math.round(y0), ww, Math.round(hh));
          c.fillStyle = '#FFFFFF';
          for (let i = 0; i < 6; i++) { const ph = (now / 700 + i * 1.7) % 3; if (ph > 1) continue; const a = Math.sin(ph * Math.PI); c.globalAlpha = a * 0.9; const sx = x0 + ww * (0.3 + 0.4 * ((i * 0.37) % 1)), sy0 = y0 + hh * (0.32 + 0.22 * ((i * 0.61) % 1)); c.fillRect(Math.round(sx), Math.round(sy0), 2, 2); c.fillRect(Math.round(sx) - 2, Math.round(sy0), 1, 1); c.fillRect(Math.round(sx) + 3, Math.round(sy0), 1, 1); }
          c.globalAlpha = 1;
          return;
        }
        if (o.station) {   // v85 역참: Meshy 그림(bld_station) 이 있으면 그것, 없으면 간단한 도트 그림 + 이름표
          const st = o.station, sim = imgOk('bld_station'), cx0 = (st.x + st.w / 2) * TS, by = (st.y + st.h) * TS + 6;
          let top;
          if (sim) { const ww = st.w * TS + 66, hh = sim.naturalHeight * ww / sim.naturalWidth; top = by - hh; c.drawImage(sim, Math.round(cx0 - ww / 2), Math.round(top), Math.round(ww), Math.round(hh)); }
          else {
            const x0 = st.x * TS, w0 = st.w * TS; top = by - 112;
            c.fillStyle = '#7A5A3A'; c.fillRect(x0 + 6, by - 58, w0 - 12, 52); c.fillStyle = '#F2E6CC'; c.fillRect(x0 + 14, by - 52, w0 - 28, 36);
            c.fillStyle = '#8A6A44'; for (let i = 0; i < 4; i++) c.fillRect(x0 + 22 + i * 26, by - 50, 3, 32);
            c.fillStyle = '#2E3444'; c.beginPath(); c.moveTo(x0 - 6, by - 56); c.lineTo(x0 + 18, by - 86); c.lineTo(x0 + w0 - 18, by - 86); c.lineTo(x0 + w0 + 6, by - 56); c.closePath(); c.fill();
            c.fillStyle = '#4A5266'; c.fillRect(x0 + 14, by - 82, w0 - 28, 4);
            c.fillStyle = '#6A4A2A'; c.fillRect(x0 + w0 - 10, top + 6, 4, 106); c.fillStyle = '#D2343A'; c.fillRect(x0 + w0 - 6, top + 8, 22, 30);
            c.fillStyle = '#B8B0A0'; c.fillRect(x0 + 2, by - 8, w0 - 4, 8);
          }
          const label = '역참 · 마을 이동'; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; const lw = c.measureText(label).width + 20, ly = top - 6;
          c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(cx0 - lw / 2, ly - 11, lw, 22); c.fillStyle = '#9AE6FF'; c.fillRect(cx0 - lw / 2, ly + 10, lw, 2);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9AE6FF'; c.fillText(label, cx0, ly + 1);
          return;
        }
        if (o.forge) {   // v60 대장간: Meshy 그림(bld_forge) 이 있으면 그것, 없으면 도트 그림 · 불빛 깜빡임 · 불티
          const f = o.forge, fim = imgOk('bld_forge'), cx0 = (f.x + f.w / 2) * TS, by = (f.y + f.h) * TS + 4;
          let top = o.y, fireX = o.x + 35, fireY = o.y + 95, anX = o.x + 90, anY = o.y + 74;
          if (fim) { const ww = f.w * TS + 44, hh = fim.naturalHeight * ww / fim.naturalWidth; top = by - hh; c.drawImage(fim, Math.round(cx0 - ww / 2), Math.round(top), Math.round(ww), Math.round(hh)); fireX = cx0 - ww * 0.18; fireY = by - hh * 0.3; anX = cx0 + ww * 0.2; anY = by - hh * 0.35; }
          else c.drawImage(o.img, o.x, o.y);
          c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, fireX, fireY, 34 + 6 * Math.sin(now / 90), '#FF8A3D', 0.45 + 0.15 * Math.sin(now / 70)); c.restore();
          if (Math.random() < 0.06) for (let i = 0; i < 4; i++) Fx.emit({ x: anX + rand(-4, 4), y: anY, vx: rand(-90, 90), vy: rand(-170, -60), g: 500, life: 0.5, size: 2, color: pick(['#FFE45C', '#FF9A3D', '#FFFFFF']), shape: 'sq', add: true });
          const label = '대장간 · 강화'; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; const lw = c.measureText(label).width + 20, ly = top - 6;
          c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(cx0 - lw / 2, ly - 11, lw, 22); c.fillStyle = '#FF8A3D'; c.fillRect(cx0 - lw / 2, ly + 10, lw, 2);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFB86B'; c.fillText(label, cx0, ly + 1);
          return;
        }
        if (o.b && G.map.paintV) {   // v233 통째 그림 마을: 건물은 그림 속에 있음 → 이름표만
          const b = o.b, cx0 = (b.x + b.w / 2) * TS, ly = Math.max(b.y * TS - 6, 16), label = b.type === 'castle' ? (b.quest ? b.name + ' · 퀘스트' : b.name) : b.name;
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; const lw = c.measureText(label).width + 20;
          c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(cx0 - lw / 2, ly - 11, lw, 22); c.fillStyle = '#FFD23F'; c.fillRect(cx0 - lw / 2, ly + 10, lw, 2);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = b.type === 'potion' ? '#FF9AA0' : b.type === 'school' ? '#D8B8FF' : b.type === 'chief' ? '#9AF0B0' : '#FFE45C'; c.fillText(label, cx0, ly + 1);
          return;
        }
        const alt = (o.alt2 && img79(o.alt2)) || (o.alt && imgOk(o.alt)), bim = o.b && (o.b.img ? img79(o.b.img) : imgOk('bld_' + o.b.type));   // v169 성마다 다른 그림 (img/v79/bld_<도시>.png)
        if (bim) {
          const b = o.b, ww = b.w * TS + (b.type === 'castle' ? 150 : 34),   // v144 성 +150 (world.js castleGeo 와 같게)
          hh = bim.naturalHeight * ww / bim.naturalWidth, cx0 = (b.x + b.w / 2) * TS, by = (b.y + b.h) * TS + 6;
          c.drawImage(bim, Math.round(cx0 - ww / 2), Math.round(by - hh), Math.round(ww), Math.round(hh));
          const label = b.type === 'castle' ? (b.quest ? b.name + ' · 퀘스트' : b.name) : b.name; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; const lw = c.measureText(label).width + 20, ly = Math.max(by - hh - 4, 16);   // v144 큰 서원 그림은 지도 맨 위에 닿아 이름표가 잘리지 않게
          c.fillStyle = 'rgba(10,14,36,.82)'; c.fillRect(cx0 - lw / 2, ly - 11, lw, 22); c.fillStyle = '#FFD23F'; c.fillRect(cx0 - lw / 2, ly + 10, lw, 2);
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = b.type === 'potion' ? '#FF9AA0' : b.type === 'school' ? '#D8B8FF' : b.type === 'chief' ? '#9AF0B0' : '#FFE45C'; c.fillText(label, cx0, ly + 1);
          return;
        }
        if (alt) {
          const im = alt, x = o.tx * TS + 16 - im.naturalWidth / 2, y = (o.ty + 1) * TS - im.naturalHeight + 2, tree = o.alt2 && img79(o.alt2) ? o.alt2.startsWith('env_t') : im.naturalHeight > 56;
          if (tree) { const sway = Math.sin(now / 900 + o.tx * 0.7) * 0.012; c.save(); c.translate(x + im.naturalWidth / 2, y + im.naturalHeight); c.transform(1, 0, sway, 1, 0, 0); c.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight); c.restore(); }
          else c.drawImage(im, Math.round(x), Math.round(y));
        } else if (o.kind === 'tree' || o.kind === 'blossom' || o.kind === 'pine' || o.kind === 'snowpine') {   // 바람에 살짝 흔들림
          const sway = Math.sin(now / 900 + o.tx * 0.7) * 0.012;
          c.save(); c.translate(o.x + 32, o.y + 74); c.transform(1, 0, sway, 1, 0, 0); c.drawImage(o.img, -32, -74); c.restore();
        } else c.drawImage(o.img, o.x, o.y);
        if (o.kind === 'crystal') { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, o.tx * TS + 16, o.ty * TS + 6, 40, '#B08AFF', 0.35 + 0.15 * Math.sin(now / 400 + o.tx)); c.restore(); }
      }
      // v80 조선 병사 (Meshy 그림 한 장): 걸을 때 통통 + 살짝 기울기 · 다친 병사는 가만히
      // v129 사람 이름 · 느낌표 · 말풍선 (그림 NPC · 실내 그림 속 사람 같이 씀)
      // v222 창고 보물상자: Gemini 그림(store_chest) · 없으면 코드로 그린 상자 · 위에 '창고' 글씨와 반짝이
      function drawChest(c, n, now) {
        if (G.map) storePlace(G.map, n);
        const im = img79('store_chest'), w = 58, h = 50, x = Math.round(n.x - w / 2), y = Math.round(n.y - h + 4);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(n.x, n.y, 30, 7, 0, 0, Math.PI * 2); c.fill();
        if (im) { const k = Math.min(w / im.width, h / im.height) * 1.0, dw = im.width * k, dh = im.height * k; c.drawImage(im, Math.round(n.x - dw / 2), Math.round(n.y - dh + 4), dw, dh); }
        else {
          c.fillStyle = '#3A1E14'; rr(c, x, y + 14, w, h - 14, 5); c.fill(); c.fillStyle = '#8A3B24'; rr(c, x + 3, y + 17, w - 6, h - 20, 4); c.fill();
          c.fillStyle = '#3A1E14'; rr(c, x, y, w, 18, 8); c.fill(); c.fillStyle = '#A4482C'; rr(c, x + 3, y + 3, w - 6, 13, 6); c.fill();
          c.fillStyle = '#E8B84A'; c.fillRect(x + 8, y, 6, h - 2); c.fillRect(x + w - 14, y, 6, h - 2); rr(c, n.x - 7, y + 11, 14, 15, 3); c.fill(); c.fillStyle = '#3A1E14'; c.fillRect(n.x - 1.5, y + 16, 3, 6);
        }
        const tw = Math.sin(now / 330) * 0.5 + 0.5; c.fillStyle = `rgba(255,236,150,${0.35 + 0.5 * tw})`; c.fillRect(n.x + 14, y + 2 - tw * 3, 3, 3); c.fillRect(n.x - 20, y + 10 + tw * 2, 2, 2);
        c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        c.strokeText('창고', n.x, y - 6); c.fillStyle = '#FFD23F'; c.fillText('창고', n.x, y - 6);
      }
      function drawStall(c, n, now) {   // v223 잡화상: 그림(shop_stall) · 없으면 도트 가판대
        if (G.map) { const st = (G.npcs || []).find(q => q.chest); if (st) storePlace(G.map, st); }
        const im = img79('shop_stall'), W = 140, H = 146;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(n.x, n.y, 62, 10, 0, 0, Math.PI * 2); c.fill();
        let top;
        if (im) { const k = Math.min(W / im.width, H / im.height), dw = im.width * k, dh = im.height * k; top = Math.round(n.y - dh + 6); c.drawImage(im, Math.round(n.x - dw / 2), top, dw, dh); }
        else {
          const x = n.x - 54, y = n.y - 100; top = y;
          c.fillStyle = '#5A3418'; c.fillRect(x + 4, y + 24, 6, 74); c.fillRect(x + 98, y + 24, 6, 74);
          for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#FFD23F' : '#E0368C'; c.beginPath(); c.moveTo(x + i * 18, y + 10); c.lineTo(x + i * 18 + 18, y + 10); c.lineTo(x + i * 18 + 18, y + 34); c.quadraticCurveTo(x + i * 18 + 9, y + 40, x + i * 18, y + 34); c.fill(); }
          c.fillStyle = '#7A2FC9'; c.fillRect(x - 2, y + 4, 112, 8);
          c.fillStyle = '#8A4E22'; c.fillRect(x, y + 70, 108, 26); c.fillStyle = '#C07A38'; c.fillRect(x, y + 66, 108, 7);
          const tw = Math.sin(now / 300) * 0.5 + 0.5;
          c.fillStyle = `rgba(190,120,255,${0.6 + 0.4 * tw})`; c.beginPath(); c.moveTo(x + 24, y + 50); c.lineTo(x + 31, y + 66); c.lineTo(x + 17, y + 66); c.fill();
          c.fillStyle = '#F2E2B0'; c.fillRect(x + 62, y + 56, 22, 10); c.fillStyle = '#C0392B'; c.fillRect(x + 71, y + 56, 4, 10);
          for (const lx of [x + 10, x + 98]) { c.fillStyle = '#FF6A3D'; c.beginPath(); c.ellipse(lx, y + 44, 6, 8, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(255,220,120,${0.4 + 0.4 * tw})`; c.beginPath(); c.arc(lx, y + 44, 11, 0, Math.PI * 2); c.fill(); }
        }
        const tw = Math.sin(now / 330 + 1) * 0.5 + 0.5; c.fillStyle = `rgba(210,170,255,${0.35 + 0.5 * tw})`; c.fillRect(n.x - 40, top + 30 - tw * 4, 3, 3); c.fillRect(n.x + 36, top + 46 + tw * 3, 2, 2);
        n.topY = top; npcTags(c, { ...n, def: { ...n.def, name: '잡화상' } }, top + 2, now);
      }
      function npcTags(c, n, y, now) {
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        c.strokeText(n.def.name, n.x, y - 6); c.fillStyle = n.def.color || '#9AE6FF'; c.fillText(n.def.name, n.x, y - 6);
        let top = y - 22;
        if (!n.guard && !n.walker) {   // v110 가게 사람 머리 위 느낌표 (그림 NPC 도 같게)
          const by = top - 8 - Math.abs(Math.sin(now / 260)) * 5; c.fillStyle = '#1D2340'; rr(c, n.x - 9, by - 12, 18, 22, 6); c.fill(); c.fillStyle = '#FFD23F'; rr(c, n.x - 7, by - 10, 14, 18, 5); c.fill();
          c.fillStyle = '#1D2340'; c.fillRect(n.x - 1.5, by - 7, 3, 8); c.fillRect(n.x - 1.5, by + 3, 3, 3); top = by - 16;
        }
        if (n.say && n.sayT > 0) (G.sayQ || (G.sayQ = [])).push([n, top]);   // v158 말풍선은 맨 마지막에 (비석·건물에 가려지지 않게) — sayFlush
      }
      function drawArmy(c, n, now) {
        const im = img79(n.def.img), H0 = Math.round((n.def.h || 64) * (n.scale || 1));
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(n.x, n.y, n.still ? 28 : 16, 5, 0, 0, Math.PI * 2); c.fill();
        if (!im) return;
        const h = H0, w = Math.round(im.naturalWidth * h / im.naturalHeight), y = Math.round(n.y - h + 3);
        if (!n.cv) { const [cv, cx] = P.mk(w, h); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(im, 0, 0, w, h); n.cv = cv; }   // v83 병사도 팔다리 움직임 (그림을 한 번 줄여 둠)
        c.save(); c.translate(n.x, y); if (n.face < 0) c.scale(-1, 1); c.translate(-w / 2, 0);
        if (n.still) c.drawImage(n.cv, 0, 0); else rig(c, n.cv, w, h, n.def.img === 'jo_horse' ? 'quad' : 'biped', n.moving ? (n.walk || 0) * 8.5 : now / 700 + n.ph, n.moving, 0);
        c.restore();
        npcTags(c, n, y, now);
      }
      // v213 초보 길잡이 (도움말 첫 탭): 사냥터 1~100 → 지옥도(저승 열 관문) → 광개토대왕 던전 → 이순신 장군님 던전. 던전은 힌트만
      function guideHtml() {
        const reb = S.reb || 0, hell = S.hell || 0;
        const done = [S.lv >= D.MAX_LV || reb > 0 || hell > 0, reb > 0 || hell >= 50, !!S.kingAt, !!S.ysAt];
        const cur = done.indexOf(false);
        const vil = D.REGIONS.map((R, i) => `<span class="gd-v${MAPBY[S.map] && MAPBY[S.map].region === i && !MAPBY[S.map].hell ? ' here' : ''}"><b>${R.name}</b><small>Lv.${D.LV_RANGE[i][0]}~${D.LV_RANGE[i][1]}</small></span>`).join('<i>→</i>');
        const step = (n, ic, title, sub, body) => `<section class="gd-step${done[n] ? ' done' : ''}${cur === n ? ' now' : ''}"><div class="gd-no">${done[n] ? '✔' : n + 1}</div><div class="gd-body"><h4>${ic} ${title}${cur === n ? ' <em>지금 여기!</em>' : ''}</h4><small>${sub}</small>${body}</div></section>`;
        return `<div class="rg-guide">
          <p class="gd-lead">처음이라면 이 순서대로 모험해요! 🗺 지도(M)를 열면 지금 어디인지 보여요.</p>
          ${step(0, '🌱', '사냥터 1~100', '권장 Lv.1~100', `<p>의주에서 시작해 지도 <b>오른쪽 끝</b>으로 가면 다음 사냥터예요. 마을마다 사냥터 10곳 → 다음 마을.</p><div class="gd-vils">${vil}</div><p class="gd-tip">💡 마을 <b>도술 서원</b>에서 새 마법 배우기 · <b>대장간</b>에서 장비 강화 · <b>역참</b>으로 다른 마을 이동 · 막히면 레벨을 조금 더 올리고 가요.</p>`)}
          ${step(1, '🔥', '지옥도 — 저승 열 관문', 'Lv.100 이상', `<p>Lv.100 이 되면 마지막 마을 <b>부산</b>에 <b>저승차사 강림</b>이 나타나요. 지옥 열 관문(관문마다 5단계)의 대왕들을 차례로 이겨요.</p><p class="gd-tip">💡 마지막 <b>10-5 오도전륜대왕</b>을 이기면 <b>환생</b>(스탯 포인트 +20) · 저승에서 쓰러지면 장비를 잃을 수 있으니 조심!</p>`)}
          ${step(2, '🏯', '광개토대왕 던전', '숨은 던전', `<p class="gd-hint">🔎 힌트: <b>할아버지의 이야기를 잘 들으세요.</b></p>`)}
          ${step(3, '⚓', '이순신 장군님 던전', '숨은 던전', `<p class="gd-hint">🔎 힌트: <b>벽화를 찾아보세요.</b></p>`)}
        </div>`;
      }
      // v213 사방신의 수호 = 작은 사방신 넷이 둘레를 돎 · 필사즉생 = 금빛 보호막 + 빛살
      const SX4 = [['sx_jj', 'fire'], ['sx_hm', 'water'], ['sx_bh', 'earth'], ['sx_cr', 'thunder']];
      function drawPetSpFx(c, now) {
        const cx = G.px, cy = G.py - 30;
        if (G.sxGuard) {
          const g = G.sxGuard, fade = g.t < 1 ? 0.5 + 0.5 * Math.abs(Math.sin(now / 90)) : 1;
          c.save(); c.globalAlpha = 0.5 * fade; c.lineWidth = 3;
          const sx = SX4.filter(([, el]) => g.els.includes(el)), n4 = sx.length;
          sx.forEach(([, el], i) => { c.strokeStyle = ELEM[el].color; c.beginPath(); c.arc(cx, cy, 50, now / 500 + i * Math.PI * 2 / n4, now / 500 + i * Math.PI * 2 / n4 + (n4 > 1 ? Math.PI / 3 : Math.PI * 1.6)); c.stroke(); });
          c.globalAlpha = fade;
          sx.forEach(([im, el], i) => {
            const a = now / 700 + i * Math.PI * 2 / n4, x = cx + Math.cos(a) * 50, y = cy + Math.sin(a) * 26 + Math.sin(now / 200 + i) * 3, img = img79(im);
            c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow && Fx.drawGlow(c, x, y, 20, ELEM[el].color, 0.55); c.restore();
            if (img) { const h = 30, w = h * img.naturalWidth / img.naturalHeight; c.drawImage(img, x - w / 2, y - h / 2, w, h); }
            else { c.fillStyle = ELEM[el].color; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); }
          });
          c.restore();
        }
        if (G.yiGuard) {
          const g = G.yiGuard, k = 1 + 0.05 * Math.sin(now / 80);
          c.save(); c.globalCompositeOperation = 'lighter';
          const rg = c.createRadialGradient(cx, cy, 10, cx, cy, 58 * k); rg.addColorStop(0, 'rgba(255,240,180,.05)'); rg.addColorStop(0.7, 'rgba(255,210,63,.28)'); rg.addColorStop(1, 'rgba(255,210,63,0)');
          c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, 58 * k, 0, Math.PI * 2); c.fill();
          for (let i = 0; i < 10; i++) { const a = now / 600 + i * Math.PI / 5; c.strokeStyle = 'rgba(255,230,140,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); c.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66); c.stroke(); }
          c.restore();
          c.save(); c.strokeStyle = '#FFD23F'; c.lineWidth = 3; c.globalAlpha = g.t < 0.6 ? 0.5 + 0.5 * Math.abs(Math.sin(now / 70)) : 1; c.beginPath(); c.arc(cx, cy, 50 * k, 0, Math.PI * 2); c.stroke();
          c.font = '15px "Jua", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#3A1E0A'; c.strokeText(g.tag || '무적', cx, cy - 58); c.fillStyle = g.color || '#FFE27A'; c.fillText(g.tag || '무적', cx, cy - 58); c.restore();
        }
      }
      /* v241 선생님 11/30 '무기 강화 아우라': 무기 강화 +8 부터 캐릭터 둘레에 빛 (다른 사람 화면에도)
       *  +8~10 흰 · +11~13 파랑 · +14~16 초록 · +17~19 노랑 · +20 빨강 — 같은 색 안에서도 단계가 오를수록 진하고 알갱이가 많아짐
       *  back = 캐릭터 뒤(발밑 빛 고리 + 몸 둘레 번짐) · front = 캐릭터 앞(올라가는 빛 알갱이 · 17 이상 반짝 별 · 20 불꽃) */
      const AURA = [[8, '#FFFFFF', '#BFE4FF'], [11, '#5CB8FF', '#3A7BFF'], [14, '#3CFF8A', '#12C060'], [17, '#FFD23F', '#FF9A1A'], [20, '#FF3A3A', '#FF8A1A']];
      const auraOf = en => { en = +en || 0; if (en < 8) return null; let i = 0; for (let j = 0; j < AURA.length; j++) if (en >= AURA[j][0]) i = j; return { i, k: Math.min(2, en - AURA[i][0]), c1: AURA[i][1], c2: AURA[i][2], en }; };
      const silC = new WeakMap();
      function auraSil(img, col) {   // 그림 모양 그대로 번진 빛 (그림·색마다 한 번만 만들어 둠)
        let m = silC.get(img); if (!m) silC.set(img, m = {}); if (m[col]) return m[col];
        const p = 7, t = document.createElement('canvas'); t.width = img.width; t.height = img.height; const tc = t.getContext('2d');
        tc.drawImage(img, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = col; tc.fillRect(0, 0, t.width, t.height);
        const o = document.createElement('canvas'); o.width = img.width + p * 2; o.height = img.height + p * 2; const oc = o.getContext('2d');
        oc.shadowColor = col; oc.shadowBlur = 6; oc.drawImage(t, p, p); oc.drawImage(t, p, p); oc.shadowBlur = 3; oc.drawImage(t, p, p);
        o.pad = p; return (m[col] = o);
      }
      function drawAura(c, back, A, img, x, y, w, h, px, py, face, now, seed) {
        if (!A) return;
        const T = now / 1000, pul = 0.5 + 0.5 * Math.sin(T * (2.4 + A.i * 0.3) + seed), lvK = (A.i + A.k / 3) / 4.6;   // 0(+8) ~ 1(+20)
        c.save(); c.globalCompositeOperation = 'lighter';
        if (back && back !== 'sil') {   // v243 발밑 빛 고리 ('ring' = 고리만)
          const rx = 24 + A.k * 3 + A.i * 2, g = c.createRadialGradient(px, py, 2, px, py, rx);
          g.addColorStop(0, A.c1); g.addColorStop(0.55, A.c2); g.addColorStop(1, 'rgba(0,0,0,0)');
          c.globalAlpha = 0.28 + 0.22 * lvK + 0.12 * pul; c.fillStyle = g; c.beginPath(); c.ellipse(px, py, rx, rx * 0.32, 0, 0, Math.PI * 2); c.fill();
          if (A.i >= 2) { c.globalAlpha = (0.35 + 0.3 * pul) * (0.6 + 0.4 * lvK); c.strokeStyle = A.c1; c.lineWidth = 1.5; c.beginPath(); c.ellipse(px, py, rx * (0.7 + 0.25 * ((T * 0.9 + seed) % 1)), rx * 0.24 * (0.7 + 0.25 * ((T * 0.9 + seed) % 1)), 0, 0, Math.PI * 2); c.stroke(); }
        }
        if (back && back !== 'ring') {   // v243 몸 둘레 번짐 ('sil' = 번짐만 · 마법 동작 변환 안에서)
          if (img && img.width) {
            const sl = auraSil(img, A.c1), k = w / img.width, pd = sl.pad * k, gw = sl.width * k, gh = sl.height * k, z = 1.04 + 0.03 * pul + 0.03 * lvK;
            c.globalAlpha = Math.min(1, 0.6 + 0.3 * lvK + 0.2 * pul);
            c.translate(px, y + h); if (face < 0) c.scale(-1, 1); c.scale(z, z);
            c.drawImage(sl, x - px - pd, -h - pd, gw, gh);
            if (A.i >= 3) { c.globalAlpha *= 0.55; c.drawImage(sl, x - px - pd, -h - pd - 2, gw, gh); }   // 17 이상은 한 겹 더
          }
        }
        if (!back) {
          const N = 5 + A.i * 3 + A.k * 2, top = h * 0.95;
          for (let i = 0; i < N; i++) {
            const r1 = Math.sin(i * 12.9898 + seed * 7.1) * 43758.5453, r = r1 - Math.floor(r1), sp = 0.45 + r * 0.4, ph = (T * sp + i / N + r) % 1;
            const ax = px + (r - 0.5) * (26 + A.i * 4) + Math.sin(T * 3 + i) * 3, ay = py - 4 - ph * top, al = Math.sin(ph * Math.PI) * (0.55 + 0.4 * lvK), sz = 1.4 + r * 1.6 + A.i * 0.25;
            c.globalAlpha = al; c.fillStyle = i % 3 ? A.c1 : A.c2;
            if (A.i === 4 && i % 2) { c.beginPath(); c.moveTo(ax, ay - sz * 2.6); c.quadraticCurveTo(ax + sz * 1.3, ay, ax, ay + sz); c.quadraticCurveTo(ax - sz * 1.3, ay, ax, ay - sz * 2.6); c.fill(); }   // +20 불꽃
            else { c.beginPath(); c.arc(ax, ay, sz, 0, Math.PI * 2); c.fill(); }
          }
          if (A.i >= 3) {   // 17 이상: 반짝이는 별
            for (let i = 0; i < 3 + A.k; i++) {
              const ph = (T * 0.8 + i * 0.37 + seed) % 1, tw = Math.sin(ph * Math.PI), sx = px + Math.sin(i * 2.4 + seed) * 20, sy = y + h * (0.2 + 0.55 * ((i * 0.61 + seed) % 1)), L = 3 + 4 * tw;
              c.globalAlpha = tw * 0.9; c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sx - L, sy); c.lineTo(sx + L, sy); c.moveTo(sx, sy - L); c.lineTo(sx, sy + L); c.stroke();
              c.fillStyle = A.c1; c.beginPath(); c.arc(sx, sy, 1.6, 0, Math.PI * 2); c.fill();
            }
          }
          // 무기 쪽 빛
          c.globalAlpha = 1; Fx.drawGlow(c, px + (face < 0 ? -14 : 14), y + 14, 10 + A.i * 2 + A.k * 2, A.c1, 0.25 + 0.2 * pul + 0.15 * lvK);
        }
        c.restore();
      }
      const myAura = () => { const w = S.eq.weapon && !S.hide && ITEMS[S.eq.weapon]; return w ? auraOf(w.en) : null; };
      function drawMe(c, now) {
        const pose = actPose(G, now), walkMv = (G.wamp || 0) > 0.02, fr = 0;   // v79 마법·공격 동작 · v105 걷기는 한 장을 조각내 부드럽게(drawFig) · v218 동작은 팔을 돌려서 (actPose · 걸으면서도)
        const view = pose && G.view === 'b' ? 'f' : G.view || 'f', fs = figSet(Hub.user ? Hub.user.avatar : AV.normalize({}), S.eq, S.hide, fr, view), img = fs.img;
        const s = img.width > AV.size.w ? 1 : 2, w = img.width * s, h = img.height * s, bob = walkMv || pose ? 0 : Math.round(Math.sin(now / 400)), x = Math.round(G.px - w / 2), y = Math.round(G.py - h + 2 + bob);
        G.meImg = { img, x, y, w, h };
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(G.px, G.py, 16, 5, 0, 0, Math.PI * 2); c.fill();
        if (G.setSh) { const sp = Math.max(0.25, G.setSh.hp / G.setSh.max), r = 34 + Math.sin(now / 160) * 2; c.save(); c.globalAlpha = 0.35 * sp + 0.1; const gr = c.createRadialGradient(G.px, G.py - 30, 8, G.px, G.py - 30, r); gr.addColorStop(0, 'rgba(61,224,208,0)'); gr.addColorStop(0.75, 'rgba(61,224,208,.35)'); gr.addColorStop(1, 'rgba(127,245,230,.9)'); c.fillStyle = gr; c.beginPath(); c.ellipse(G.px, G.py - 30, r, r * 1.15, 0, 0, Math.PI * 2); c.fill(); c.restore(); }   // v252 청룡의 보호막
        if (G.sageReady) { const fl = Math.sin(now / 120) * 2; c.save(); c.globalAlpha = 0.9; const fx0 = G.px, fy0 = G.py - 74 + fl; const g2 = c.createRadialGradient(fx0, fy0, 1, fx0, fy0, 13); g2.addColorStop(0, 'rgba(255,240,255,1)'); g2.addColorStop(0.45, 'rgba(199,155,255,.9)'); g2.addColorStop(1, 'rgba(140,80,230,0)'); c.fillStyle = g2; c.beginPath(); c.moveTo(fx0, fy0 - 15); c.quadraticCurveTo(fx0 + 11, fy0 + 2, fx0, fy0 + 9); c.quadraticCurveTo(fx0 - 11, fy0 + 2, fx0, fy0 - 15); c.fill(); c.restore(); }   // v261 현자의 깨달음 (보라 불꽃)
        if (G.rallyT > 0) { const r = 30 + Math.sin(now / 90) * 3; c.save(); c.globalAlpha = 0.45; const gr = c.createRadialGradient(G.px, G.py - 30, 6, G.px, G.py - 30, r); gr.addColorStop(0, 'rgba(255,122,107,0)'); gr.addColorStop(0.7, 'rgba(255,90,80,.35)'); gr.addColorStop(1, 'rgba(255,200,120,.85)'); c.fillStyle = gr; c.beginPath(); c.ellipse(G.px, G.py - 30, r, r * 1.2, 0, 0, Math.PI * 2); c.fill(); c.restore(); }   // v262 의병의 함성 (붉은 빛)
        if (G.dash) Fx.afterimage(img, x, y, w, h, G.face < 0, Fx.pal(G.dash.els[0])[2]);
        if (G.inv > 0 && !G.dash && Math.floor(now / 60) % 2) c.globalAlpha = 0.45;
        const AU = myAura(); if (AU) drawAura(c, 'ring', AU, img, x, y, w, h, G.px, G.py, G.face, now, 0.3);   // v243 고리는 땅에
        const mt = Fx.motionTf ? Fx.motionTf(G.mot, now, G.face) : null;   // v153 마법 동작 (발밑을 기준으로 옮기고·기울이고·늘이고)
        if (mt) { c.save(); c.translate(G.px + mt.dx, G.py + mt.dy); c.rotate(mt.rot); c.scale(mt.sx, mt.sy); c.translate(-G.px, -G.py); }
        if (AU) drawAura(c, 'sil', AU, img, x, y, w, h, G.px, G.py, G.face, now, 0.3);   // v241 무기 강화 아우라 (뒤) · v243 마법 동작(뛰기·돌기)을 따라가게 변환 안에서
        drawFig(c, img, x, y, w, h, G.face, G.wph || 0, walkMv, S.eq.weapon && !S.hide ? 'left' : true, fs.side, walkMv ? G.wamp : undefined, turnK(G), { pose, wp: fs.wp, held: fs.held, look: fs.look });
        if (mt) c.restore();
        if (Fx.motionGlow) Fx.motionGlow(c, G.mot, now, G.px, G.py, G.motEl);
        c.globalAlpha = 1;
        if (AU) drawAura(c, false, AU, img, x, y, w, h, G.px, G.py, G.face, now, 0.3);   // v241 아우라 (앞 · 알갱이)
        // 장비 단계 빛 (정예 무기)
        const wp = S.eq.weapon && ITEMS[S.eq.weapon]; if (wp && wp.rare && !S.hide) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, G.px + (G.face < 0 ? -14 : 14), y + 14, 18, D.TIER[wp.tier].gem, 0.35 + 0.2 * Math.sin(now / 200)); c.restore(); }
        if (G.shield) Fx.drawShield(c, G.px, G.py - 28, now, G.shield.el, G.shield.t, G.shield.sid);
        drawPetSpFx(c, now);   // v213 전설 펫 특수 능력
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        const nm = (Hub.user ? Hub.user.nickname : '손님') + ' Lv.' + S.lv, nw = c.measureText(nm).width; if (SET.names !== 'off') { c.strokeText(nm, G.px + 8, y - 6); c.fillStyle = '#FFE45C'; c.fillText(nm, G.px + 8, y - 6); if (Hub.user && !S.rkOff) rkIcon(c, G.rk.tier, G.px + 8 - nw / 2 - 17, y - 19, 15); }   // v351 이름표 설정   // v245 이름 앞 계급
        if (myTitle()) { c.save(); drawTitle(c, myTitle(), G.px, y - 6 + 6); c.restore(); }   // v176 타이틀
        if (G.pst) {   // v87 내 상태 효과 표시 (이름 위 작은 딱지) + 효과 그림
          const P = G.pst, chips = [];
          if (P.burn) chips.push(['화상', '#FF6A3D']); if (P.slow > 0) chips.push(['느림', '#3BA8F5']); if (P.stun > 0) chips.push(['기절', '#FFE45C']); if (P.curse > 0) chips.push(['저주', '#B08AFF']); if (P.root > 0) chips.push(['속박', '#9AF0B0']); if (P.silence > 0) chips.push(['침묵', '#C8A8FF']); if (P.fear > 0) chips.push(['공포', '#FF8A8E']);
          c.font = '10px "Jua", "Malgun Gothic", sans-serif'; let cx = G.px - chips.length * 17;
          chips.forEach(([t, col]) => { c.fillStyle = 'rgba(10,14,36,.85)'; c.fillRect(cx, y - 34, 32, 14); c.fillStyle = col; c.fillRect(cx, y - 22, 32, 2); c.fillText(t, cx + 16, y - 23); cx += 34; });
          if (P.burn && Math.random() < 0.4) Fx.emit({ x: G.px + rand(-10, 10), y: G.py - rand(6, 40), vx: rand(-10, 10), vy: rand(-80, -40), life: 0.5, size: rand(3, 5), color: pick(['#FFE45C', '#FF9A3D', '#E8402A']), shape: 'glow', add: true });
          if (P.stun > 0) for (let i = 0; i < 3; i++) { const a = now / 150 + i * 2.1; c.fillStyle = '#FFE45C'; c.fillRect(G.px + Math.cos(a) * 14 - 2, y - 42 + Math.sin(a) * 4, 4, 4); }
          if (P.curse > 0 && Math.random() < 0.2) Fx.emit({ x: G.px + rand(-12, 12), y: G.py - rand(10, 50), vx: 0, vy: -30, life: 0.7, size: 3, color: '#B08AFF', shape: 'glow', add: true });
        }
      }
      /* v83 몬스터·병사 움직임: 그림 한 장을 조각내어 다리·팔을 따로 흔듦 (Meshy 그림·도트 그림 모두)
       *  biped 두 발(왜군·해골·도깨비·골렘…): 다리 두 쪽을 엉덩이 기준으로 번갈아 앞뒤로 · 팔(몸 양옆)은 다리와 반대로 · 공격하면 앞팔을 휘두름
       *  quad 네 발(짐승·구미호·전갈·용·기마): 다리 네 조각을 짝지어 번갈아 · float 유령·박쥐: 둥실 + 날갯짓 · plant 식물: 줄기째 흔들림
       *  blob 슬라임·버섯 / hop 장승: 예전처럼 통통 튀며 찌그러짐 */
      const RIG = { ashigaru: 'biped', gunner: 'biped', samurai: 'biped', skeleton: 'biped', imp: 'biped', golem: 'biped', beast: 'quad', gumiho: 'quad', scorpion: 'quad', dragon: 'quad', ghost: 'float', bat: 'flap', plant: 'plant', slime: 'blob', mushroom: 'blob', jangseung: 'hop' };
      /* v288 선생님 12/5 "몬스터가 너무 빨라 그림이 미끄러지는지": 예전엔 다리 박자가 시간(now/125)이라 돌아다닐 때(40px/s)는 맞고 쫓아올 때(80px/s)는 몸이 발보다 1.5~2.2배 빨리 나감 ·
       *  옆에 붙어 공격하는 동안에도 다리가 걸음(싸우는 시간의 60~92%). → 한 걸음(π) = 키의 0.30(두 발)·0.32(네 발) 만큼 실제로 움직였을 때 · 거의 안 움직이면 다리 멈춤 */
      function monGait(m, now, h, kind) {
        const W = m._gw || (m._gw = { t: now, x: m.x, y: m.y, ph: (m.hx || 0) * 3, v: 0, mv: false });
        const dt = Math.min(0.1, Math.max(0, (now - W.t) / 1000)); W.t = now;
        const d = Math.hypot(m.x - W.x, m.y - W.y); W.x = m.x; W.y = m.y;
        if (d > 60) return W;   // 순간이동·다시 나타남
        if (dt > 0) { W.v += (d / dt - W.v) * (1 - Math.exp(-dt * 12)); W.mv = W.v > (W.mv ? 6 : 10); }
        W.ph += d / Math.max(8, h * (kind === 'quad' ? 0.32 : 0.30)) * Math.PI;
        return W;
      }
      const rigKind = def => (def.rig || (def.img79 === 'wae_cavalry' ? 'quad' : RIG[def.shape] || 'blob'));
      /* v286 렉 줄이기 (선생님 12/5 '렉 점검'): 두 발·네 발 몬스터는 다리를 24~32개 띠로 나눠 그려서 몬스터 하나에 그리기 ~30번 (사냥터 36마리면 한 화면에 ~1,000번)
       *  → 걸음 한 바퀴를 16장으로 나눠 미리 그려 두고(그림·크기·걷는지·화면 배율마다) 한 번에 붙임. 공격 중·유령·박쥐·식물은 예전처럼 바로 그림 */
      let RIGC = new WeakMap(), RIG_PX = 0; const RIG_N = 16, RIG_MAX = 9e6;   // 미리 그린 그림 전체가 900만 픽셀(약 36MB)을 넘으면 비우고 다시 (휴대폰 메모리)
      function rig(c, im, w, h, kind, p, mv, atk) {
        if (atk || !(kind === 'biped' || kind === 'quad') || !im || !im.width || w < 4 || h < 4) return rigLive(c, im, w, h, kind, p, mv, atk);
        const T = c.getTransform(), sc = Math.max(1, Math.min(3, Math.round(Math.hypot(T.a, T.b) * 2) / 2));
        const fr = ((Math.round(p / (Math.PI * 2) * RIG_N) % RIG_N) + RIG_N) % RIG_N;
        let M = RIGC.get(im); if (!M) { M = new Map(); RIGC.set(im, M); }
        const key = kind + '|' + Math.round(w) + '|' + Math.round(h) + '|' + (mv ? 1 : 0) + '|' + fr + '|' + sc + '|' + (c.imageSmoothingEnabled ? 1 : 0);
        let cv = M.get(key);
        if (!cv) {
          if (RIG_PX > RIG_MAX) { RIGC = new WeakMap(); RIG_PX = 0; M = new Map(); RIGC.set(im, M); }
          const pad = Math.ceil(Math.max(w, h) * 0.35); cv = document.createElement('canvas'); cv.width = Math.ceil((w + pad * 2) * sc); cv.height = Math.ceil((h + pad * 2) * sc);
          const x = cv.getContext('2d'); x.imageSmoothingEnabled = c.imageSmoothingEnabled; x.imageSmoothingQuality = c.imageSmoothingQuality || 'low'; x.scale(sc, sc); x.translate(pad, pad);
          rigLive(x, im, w, h, kind, fr / RIG_N * Math.PI * 2, mv, 0); cv.pad = pad; M.set(key, cv); RIG_PX += cv.width * cv.height;
        }
        c.drawImage(cv, -cv.pad, -cv.pad, cv.width / sc, cv.height / sc);
      }
      function rigLive(c, im, w, h, kind, p, mv, atk) {
        const SW = im.width, SH = im.height, kx = w / SW, ky = h / SH;
        // 조각 그리기: 그림의 (x0~x1, y0~y1) 비율 부분을, 기준선 ay(비율) 를 축으로 sh 만큼 기울이고 (dx, dy) 옮김
        const pc = (x0, y0, x1, y1, sh, ay, dx, dy) => {
          const sx = Math.round(x0 * SW), sy = Math.round(y0 * SH), sw = Math.max(1, Math.round((x1 - x0) * SW)), shh = Math.max(1, Math.round((y1 - y0) * SH));
          c.save(); if (sh) { c.translate(0, ay * h); c.transform(1, 0, sh, 1, 0, 0); c.translate(0, -ay * h); }
          c.drawImage(im, sx, sy, sw, shh, sx * kx + (dx || 0), sy * ky + (dy || 0), sw * kx, shh * ky); c.restore();
        };
        const s = mv ? Math.sin(p) : 0, cs = mv ? Math.cos(p) : 0;
        if (kind === 'biped') {
          const HIP = 0.64, SHO = 0.3, bob = mv ? -Math.abs(cs) * h * 0.03 : Math.sin(p) * h * 0.006, leg = s * 0.42, arm = -s * 0.2;
          { const side = x => Math.max(-1, Math.min(1, (0.5 - x) * 5)), N = 24; for (let i = 0; i < N; i++) { const a = i / N, b = Math.min(1, (i + 1) / N + 0.008), xm = (a + b) / 2; pc(a, HIP - 0.03, b, 1, leg * side(xm), HIP, 0, -Math.max(0, -cs * side(xm)) * h * 0.025); } }   // 뒷다리·앞다리 (v218 가는 띠로 서서히 → 찢어짐 없음)
          c.save(); if (atk) { c.translate(w * 0.5, HIP * h); c.rotate(atk * 0.16); c.translate(-w * 0.5 + atk * w * 0.07, -HIP * h); }   // 공격: 윗몸을 앞으로 숙이며 내지름 (무기는 몸과 함께)
          pc(0, SHO, 0.4, HIP + 0.03, arm, SHO, 0, bob);                                    // 뒷팔 쪽
          pc(0.28, 0, 0.72, HIP + 0.04, 0, 0, 0, bob); pc(0, 0, 1, SHO + 0.02, 0, 0, 0, bob);  // 몸통 · 머리
          pc(0.6, SHO, 1, HIP + 0.03, -arm + atk * 0.2, SHO, 0, bob);                       // 앞팔 쪽
          c.restore();
        } else if (kind === 'quad') {
          const HIP = 0.6, bob = mv ? -Math.abs(cs) * h * 0.025 : Math.sin(p) * h * 0.006, leg = s * 0.4;
          { const wv = x => Math.cos(x * Math.PI * 4 - Math.PI / 4) * (x > 0.5 ? 0.9 : 1), N = 32; for (let i = 0; i < N; i++) { const a = i / N, b = Math.min(1, (i + 1) / N + 0.006), xm = (a + b) / 2; pc(a, HIP - 0.03, b, 1, leg * wv(xm), HIP, 0, -Math.max(0, -cs * wv(xm)) * h * 0.02); } }   // v218 네 다리 = 물결 두 번 (꼬리가 찢어지지 않게)
          pc(0, 0, 1, HIP + 0.03, 0, 0, atk * w * 0.08, bob);
        } else if (kind === 'float' || kind === 'flap') {
          const t = performance.now() / 380, fy = Math.sin(t + p) * h * 0.05;
          if (kind === 'flap') { const f = 1 + Math.sin(t * 4 + p) * 0.12; c.save(); c.translate(w / 2, h / 2 + fy); c.scale(1, f); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }
          else { pc(0, 0, 1, 0.7, 0, 0, atk * w * 0.08, fy); pc(0, 0.68, 1, 1, Math.sin(t * 2 + p) * 0.15, 0.68, atk * w * 0.08, fy); }   // 유령: 아래 꼬리가 하늘하늘
        } else if (kind === 'plant') {
          const t = performance.now() / 600; pc(0, 0, 1, 1, Math.sin(t + p) * 0.09 + atk * 0.3, 1, 0, 0);
        } else c.drawImage(im, 0, 0, w, h);
      }
      /* v218 선생님 11/26: 보스·장수·사방신 움직임을 부드럽게 (옛 PC 리니지 느낌)
       *  ① 그리는 자리를 살짝 따라가게(위치 끊김 없앰) ② 걸음은 시간이 아니라 '간 거리'로 맞춤 (발이 미끄러지지 않게)
       *  ③ 걷기 두 장 + 기본 그림을 4박자(디딤-지나감-디딤-지나감)로 섞어 이어 줌 ④ 자세(공격·마법·맞음)가 바뀔 때 0.13초 겹쳐 바뀜
       *  ⑤ 돌아설 때 0.1초 동안 몸을 돌림 ⑥ 가는 쪽으로 몸을 기울이고 디딜 때 살짝 눌림 · 큰 몸은 발밑 흙먼지
       *  걷기 그림이 없는 지역 보스·백호·현무: 아랫몸(다리)을 번갈아 내딛게 그림을 나눠 움직임 · 슬라임은 통통 · 청룡은 몸이 물결 · 주작은 날갯짓 */
      const MOT = { rb0: 'blob', rb1: 'biped', rb2: 'blob', rb3: 'quad', rb4: 'biped', rb5: 'biped', rb6: 'biped', rb7: 'biped', rb8: 'quad', sx_bh: 'quad', sx_hm: 'quad', sx_cr: 'serpent', sx_jj: 'wing' };
      const motKind = (m, F) => m.def.motion || MOT[(F && F.idle || '').replace(/_idle$/, '')] || (F && F.walk ? 'frames' : 'biped');
      function motion(m, now, stride) {
        const M = m._mo || (m._mo = { t: now, x: m.x, y: m.y, lx: m.x, ly: m.y, mv: 0, spd: 0, ph: 0, face: 0, step: 0 });
        const dt = Math.min(0.1, Math.max(0, (now - M.t) / 1000)); M.t = now;
        const dx = m.x - M.x, dy = m.y - M.y;
        if (Math.hypot(dx, dy) > 180) { M.x = m.x; M.y = m.y; }   // 순간이동은 바로
        else { const k = 1 - Math.exp(-dt * 18); M.x += dx * k; M.y += dy * k; }
        const md = Math.hypot(m.x - M.lx, m.y - M.ly); M.lx = m.x; M.ly = m.y;
        const v = dt > 0 && md < 120 ? md / dt : 0; M.spd += (v - M.spd) * (1 - Math.exp(-dt * 9));
        const tgt = Math.min(1, M.spd / 30); M.mv += (tgt - M.mv) * (1 - Math.exp(-dt * (tgt > M.mv ? 8 : 5)));
        if (md < 120) M.ph += md / Math.max(18, stride) * Math.PI;   // 한 걸음(π) = stride px
        if (M.mv < 0.05) M.ph += dt * 0.6;   // 멈추면 숨쉬기 쪽으로 천천히
        const want = m.ifc ? m.ifc : (m.aggro || M.spd < 12 ? G.px < m.x : (m.x - (M.px == null ? m.x : M.px)) < 0) ? -1 : 1; M.px = m.x;   // v295 이무기는 천천히 돌아섬(ifc)
        if (!M.face) M.face = want; M.face += (want - M.face) * (1 - Math.exp(-dt * 20)); if (Math.abs(want - M.face) < 0.02) M.face = want;
        const st = Math.floor(M.ph / Math.PI); M.stepped = st !== M.step && M.mv > 0.45; M.step = st;
        return M;
      }
      // 자세가 바뀔 때 겹쳐 바꾸기: 지금 그림 k(0→1) · 앞 그림
      function poseFade(m, im, now) {
        const X = m._xf || (m._xf = { cur: im, prev: null, t: 0 });
        if (im !== X.cur) { X.prev = X.cur; X.cur = im; X.t = now; X.dur = X.sub ? 60 : 80; X.sub = 0; }
        const k = X.prev ? Math.min(1, (now - X.t) / (X.dur || 80)) : 1; if (k >= 1) X.prev = null;   // 자세 바뀜은 아주 짧게만 겹침
        return { k, prev: X.prev };
      }
      const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      // 그림 하나로 걸음 만들기 (그림 왼쪽 위 = 0,0 · w×h)
      function gait(c, im, w, h, kind, p, mv, t) {
        const SW = im.width, SH = im.height, kx = w / SW, ky = h / SH;
        const pc = (x0, y0, x1, y1, sh, ay, dx, dy) => {
          const sx = Math.round(x0 * SW), sy = Math.round(y0 * SH), sw = Math.max(1, Math.round((x1 - x0) * SW)), shh = Math.max(1, Math.round((y1 - y0) * SH));
          c.save(); if (sh) { c.translate(0, ay * h); c.transform(1, 0, sh, 1, 0, 0); c.translate(0, -ay * h); }
          c.drawImage(im, sx, sy, sw, shh, sx * kx + (dx || 0), sy * ky + (dy || 0), sw * kx, shh * ky); c.restore();
        };
        const s = Math.sin(p), cs = Math.cos(p);
        /* v218 (선생님 11/27 "꼬리·팔이 잘려 보임") 예전: 아래쪽을 2~4 덩어리로 나눠 서로 반대로 기울임 → 덩어리 경계에서 꼬리·팔·옷자락이 찢어져 보임
         *  새로: 가는 띠 32개로 나누고 기울기를 가로 위치에 따라 '서서히' 바꿈 (이웃한 띠는 거의 같게) → 찢어지는 틈이 없음 */
        const legBand = (HIP, kOf, lOf) => { const N = 32; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N + 0.006, xm = (a + b) / 2; pc(a, HIP - 0.02, Math.min(1, b), 1, kOf(xm), HIP, 0, lOf(xm)); } };
        if (kind === 'biped' && mv > 0.03) {
          const HIP = 0.66, leg = s * 0.34 * mv, lift = h * 0.022 * mv, side = x => Math.max(-1, Math.min(1, (0.5 - x) * 5));   // 왼쪽 반 +1 · 오른쪽 반 -1 · 가운데는 서서히
          legBand(HIP, x => leg * side(x), x => -Math.max(0, -cs * side(x)) * lift);
          pc(0, 0, 1, HIP + 0.02, 0, 0, 0, 0);
        } else if (kind === 'quad' && mv > 0.03) {
          const HIP = 0.62, leg = s * 0.22 * mv, lift = h * 0.016 * mv, wv = x => Math.cos(x * Math.PI * 4 - Math.PI / 4);   // 앞다리·뒷다리 짝이 번갈아 (물결 두 번)
          legBand(HIP, x => leg * wv(x), x => -Math.max(0, -cs * wv(x)) * lift);
          pc(0, 0, 1, HIP + 0.02, 0, 0, 0, Math.sin(p * 2) * h * 0.006 * mv);
        } else if (kind === 'serpent') {   // 청룡: 세로 띠마다 물결 (머리 쪽이 먼저)
          const N = 14; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N + 0.004, off = Math.sin(t * 2.6 - a * 5.5) * h * (0.018 + 0.012 * mv); pc(a, 0, b, 1, 0, 0, 0, off); }
        } else if (kind === 'wing') {   // 주작: 몸은 그대로, 날개 끝일수록 위아래로 크게
          const N = 16, f = Math.sin(t * (5 + 3 * mv)); for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N + 0.004, d = Math.pow(Math.abs((a + b) / 2 - 0.5) * 2, 1.6); pc(a, 0, b, 1, 0, 0, 0, -f * d * h * 0.07); }
        } else c.drawImage(im, 0, 0, w, h);
      }
      /* v295 이무기 v3.1 휘기 (첫 계정 sim3.html 의 warpDraw 를 옮김): 그림을 12×8 격자로 잘라 꼬리는 물결, 목은 뿌리를 축으로, 머리는 따로 끄덕임
       *  P3 = [머리, 목 뿌리, 꼬리 끝] (그림 안 비율) · PO = { n 목 각도, h 머리 각도, tailA 꼬리 크기, tailW 꼬리 빠르기 } · 크기는 원본 1322px 폭 기준으로 맞춤 */
      const wRot = (px, py, cx, cy, a) => { const co = Math.cos(a), si = Math.sin(a), dx = px - cx, dy = py - cy; return [cx + dx * co - dy * si, cy + dx * si + dy * co]; };
      function warpPt(P3, PO, px, py, W, H, t) {
        const u = W / 1322, hx = P3[0][0] * W, hy = P3[0][1] * H, nx = P3[1][0] * W, ny = P3[1][1] * H, tx = P3[2][0] * W, ty = P3[2][1] * H;
        let x0 = px, y0 = py;
        const d = Math.hypot(px - tx, py - ty) / (511 * u), wt = Math.pow(Math.max(0, 1 - d), 1.6);
        if (wt > 0) { const ph = PO.tailW * t * 3 - d * 7; x0 += wt * 26 * u * PO.tailA * Math.sin(ph); y0 += wt * 20 * u * PO.tailA * Math.cos(ph * 1.07); }
        const wb = 1 - wt; y0 += wb * 3.5 * u * Math.sin(t * 2.4 + px / W * 9); x0 += wb * 2 * u * Math.cos(t * 1.9 + py / H * 7);
        const vx = hx - nx, vy = hy - ny, s = ((px - nx) * vx + (py - ny) * vy) / (vx * vx + vy * vy);
        const mask = sstep(ny + 0.10 * H, ny - 0.04 * H, py) * sstep(nx - 0.22 * W, nx - 0.05 * W, px), wn = sstep(0, 1, s) * mask;
        if (wn > 0) {
          [x0, y0] = wRot(x0, y0, nx, ny, PO.n * wn);
          const wh = sstep(0.55, 0.9, s) * mask; if (wh > 0) { const q = wRot(nx + vx * 0.68, ny + vy * 0.68, nx, ny, PO.n); [x0, y0] = wRot(x0, y0, q[0], q[1], PO.h * wh); }
        }
        return [x0, y0];
      }
      function warpDraw(c, im, w, h, P3, PO, t) {
        const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, kx = w / W, ky = h / H, GX = 12, GY = 8, P = [];
        for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { const sx = W * i / GX, sy = H * j / GY, q = warpPt(P3, PO, sx, sy, W, H, t); P.push([sx, sy, q[0] * kx, q[1] * ky]); }
        const tri = (a, b, e) => {
          const [s0x, s0y, d0x, d0y] = a, [s1x, s1y, d1x, d1y] = b, [s2x, s2y, d2x, d2y] = e;
          const cx = (d0x + d1x + d2x) / 3, cy = (d0y + d1y + d2y) / 3, ex = (px, py) => { const l = Math.hypot(px - cx, py - cy) || 1; return [px + (px - cx) / l * 0.9, py + (py - cy) / l * 0.9]; };   // 틈 안 보이게 살짝 넓힘
          c.save(); c.beginPath(); let q = ex(d0x, d0y); c.moveTo(q[0], q[1]); q = ex(d1x, d1y); c.lineTo(q[0], q[1]); q = ex(d2x, d2y); c.lineTo(q[0], q[1]); c.closePath(); c.clip();
          const den = (s1x - s0x) * (s2y - s0y) - (s2x - s0x) * (s1y - s0y);
          const ma = ((d1x - d0x) * (s2y - s0y) - (d2x - d0x) * (s1y - s0y)) / den, mc = ((d2x - d0x) * (s1x - s0x) - (d1x - d0x) * (s2x - s0x)) / den;
          const mb = ((d1y - d0y) * (s2y - s0y) - (d2y - d0y) * (s1y - s0y)) / den, md = ((d2y - d0y) * (s1x - s0x) - (d1y - d0y) * (s2x - s0x)) / den;
          c.transform(ma, mb, mc, md, d0x - ma * s0x - mc * s0y, d0y - mb * s0x - md * s0y); c.drawImage(im, 0, 0); c.restore();
        };
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = P[j * (GX + 1) + i], b = P[j * (GX + 1) + i + 1], e = P[(j + 1) * (GX + 1) + i], f = P[(j + 1) * (GX + 1) + i + 1]; tri(a, b, e); tri(b, f, e); }
      }
      /* v295 자세별 목·머리·꼬리 (sim3 drawBoss 와 같은 식) · k = 그 자세가 된 뒤 지난 초 */
      function warpPose(fr, k, t) {
        const PO = { n: 0.07 * Math.sin(t * 1.6), h: 0.10 * Math.sin(t * 2.5 + 0.8) + 0.04 * Math.sin(t * 5.3), tailA: 1, tailW: 1 };
        const p = fr === 'atk1' || fr === 'atk2' ? 'atk' : fr === 'cast' || fr === 'cast2' ? 'cast' : fr === 'melee' || fr === 'sweep' ? 'melee' : fr === 'half' ? 'rage' : fr;
        if (p === 'atk') { if (k < 0.5) { PO.n = -0.16 * (k / 0.5); PO.h = -0.12 * (k / 0.5); } else if (k < 1.3) { const q = Math.min(1, (k - 0.5) / 0.12); PO.n = -0.16 + 0.34 * q; PO.h = -0.12 + 0.30 * q + 0.05 * Math.sin(k * 40) * (1 - q * 0.5); } else { const q = Math.min(1, (k - 1.3) / 0.7); PO.n = 0.18 * (1 - q); PO.h = 0.18 * (1 - q); } PO.tailA = 1.6; PO.tailW = 1.5; }
        if (p === 'cast') { const q = Math.min(1, k / 0.4); PO.n = -0.10 * q + 0.03 * Math.sin(t * 3); PO.h = -0.14 * q + 0.06 * Math.sin(t * 9) * q; PO.tailA = 1.3; }
        if (p === 'melee') { PO.tailA = k < 0.45 ? 1 + 2 * (k / 0.45) : 3 * Math.max(0.4, 1 - (k - 0.45)); PO.tailW = 2.2; PO.n = 0.06 * Math.sin(k * 6); PO.h = -0.08; }
        if (p === 'hit') { const r = k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.12) / 0.7); PO.n = -0.14 * r; PO.h = -0.22 * r + 0.05 * Math.sin(k * 50) * r; PO.tailA = 1 + 1.5 * r; PO.tailW = 2; }
        if (p === 'rage') { PO.n = (k < 0.5 ? 0.06 * Math.sin(k * 60) : -0.12 * Math.min(1, (k - 0.5) / 0.4)) + 0.03 * Math.sin(t * 4); PO.h = k < 0.5 ? 0.1 * Math.sin(k * 47) : -0.2 * Math.min(1, (k - 0.5) / 0.4) + 0.07 * Math.sin(t * 7); PO.tailA = 1.8; PO.tailW = 1.8; }
        return PO;
      }
      /* 몸 그리기 (지금 자리 = 발밑 가운데): fim = 자세 그림, F = 그림 묶음, fd = 그리는 크기, ax = 발 자리(가로 비율) */
      function bossBody(c, m, now, F, fim, fd, ax, flash) {
        const M = m._mo, mv = M.mv, p = M.ph, kind = motKind(m, F), t = now / 1000;
        const walking = m._fr === 'walk' || m._fr === 'idle';
        const ground = kind !== 'serpent' && kind !== 'wing';
        const real = !!(F.walk && F.walk.length >= 3);   // 걷기 그림이 있으면 몸짓은 그림이 하고, 코드는 살짝만 거듦
        const bob = ground && walking ? -Math.abs(Math.sin(p)) * fd.h * (kind === 'blob' ? (real ? 0.05 : 0.07) : real ? 0.01 : 0.022) * mv : 0;
        const squash = ground && walking ? (kind === 'blob' ? 0.06 * Math.cos(p * 2) * mv : -0.022 * Math.abs(Math.cos(p)) * mv) : 0;
        const breath = 0.016 * Math.sin(t * 2.2 + m.hx) * (1 - mv);
        const lean = walking ? 0.055 * mv : 0, sway = walking && ground ? Math.sin(p) * 0.022 * mv : 0;
        const act0 = m._fr === 'atk1' ? -0.05 : m._fr === 'atk2' || m._fr === 'melee' ? 0.07 : m._fr === 'hit' ? -0.06 : 0;
        /* v336 모션 부드럽게 (선생님 12/14 "몬스터 모션 최대한 부드럽게"):
         *  ① 기울기는 자세가 바뀔 때 '툭' 대신 용수철처럼 따라감  ② 기술을 시작하면 0.18초 움츠렸다가 펴짐(예비 동작)
         *  ③ 맞으면 뒤로 10px 밀렸다 돌아오고 살짝 찌그러짐  (그림은 그대로 · 코드만) */
        const SP = m._sp || (m._sp = { act: 0, ox: 0, hs: 0, ant: 0, lt: now, co: null, fl: false }), sdt = Math.max(0, Math.min(0.05, (now - SP.lt) / 1000)); SP.lt = now;
        const co = m.cast || m.slam || null; if (co && co !== SP.co) SP.ant = 0.18; SP.co = co; if (SP.ant > 0) SP.ant = Math.max(0, SP.ant - sdt);
        if (flash && !SP.fl) { SP.ox = -10; SP.hs = 1; } SP.fl = !!flash;
        SP.act += (act0 - SP.act) * (1 - Math.exp(-sdt * 16)); SP.ox *= Math.exp(-sdt * 9); SP.hs *= Math.exp(-sdt * 12);
        const antK = SP.ant > 0 ? Math.sin((0.18 - SP.ant) / 0.18 * Math.PI) : 0, act = SP.act - 0.06 * antK, away = m.x >= G.px ? 1 : -1;
        const PF = poseFade(m, fim, now);
        c.save(); c.translate(SP.ox * -away, bob); c.rotate((lean + act) * Math.sign(M.face) + sway);
        c.scale((M.face < 0 ? -1 : 1) * (0.82 + 0.18 * Math.abs(M.face)) * (1 - squash * 0.6) * (1 + 0.04 * antK + 0.03 * SP.hs), 1 + squash + breath - 0.05 * antK - 0.04 * SP.hs);   // 돌아설 때 얇아지지 않게 (살짝만 좁아졌다 펴짐)
        const draw = (im, a) => {
          if (a <= 0.01 || !im) return; c.globalAlpha = a;
          const d = im === fim ? fd : frameDim(im, F, m.spr), x0 = -d.w * ax;
          c.save(); c.translate(x0, -d.h);
          const nm = m.def.warp && Object.values(F).find(n => typeof n === 'string' && img79(n) === im), WP = nm && m.def.warp[nm];
          if (WP) warpDraw(c, im, d.w, d.h, WP, warpPose(m._fr, (now - (m._xf ? m._xf.t : 0)) / 1000, t), t);   // v295 이무기 v3.1 휘기
          else if (walking && !F.walk && im === img79(F.idle)) gait(c, im, d.w, d.h, kind, p, mv, t);   // 걷기 그림이 없을 때만 그림을 나눠 다리 움직임
          else if (!ground) gait(c, im, d.w, d.h, kind, p, mv, t);
          else c.drawImage(im, 0, 0, d.w, d.h);
          c.restore();
        };
        const WL = walking && F.walk && F.walk.length >= 3 ? F.walk.map(n => img79(n)) : null;
        if (WL && WL.every(Boolean)) { const M2 = m._mo; M2.wk = M2.wk ? M2.mv > 0.12 : M2.mv > 0.3; }   // 걷기 시작·멈춤 (흔들림 없게 문턱 둘)
        if (WL && WL.every(Boolean) && m._mo.wk) {   // v218 Gemini 걷기 그림 4장: 간 거리에 맞춰 또렷하게 한 장씩 (도트 게임처럼 · 겹치면 두 겹으로 보임)
          const N = WL.length, cyc = ((p / (Math.PI * 2)) % 1 + 1) % 1 * N;
          draw(WL[Math.floor(cyc) % N], 1);
        } else if (walking && F.walk && F.walk.length === 2 && mv > 0.08 && img79(F.walk[0]) && img79(F.walk[1])) {   // v230 걷기 4박자를 또렷하게 한 장씩: 왼발(걷기1) - 모음(기본) - 오른발(걷기2) - 모음 (겹쳐 섞으면 미끄러지듯 보여서)
          const cyc = Math.floor((((p / (Math.PI * 2)) % 1 + 1) % 1) * 4);
          draw(cyc === 0 ? img79(F.walk[0]) : cyc === 2 ? img79(F.walk[1]) : fim, 1);
        } else {
          if (PF.prev) draw(PF.prev, 1);
          draw(fim, PF.prev ? PF.k : 1);
        }
        if (flash) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; if (m.def.warp) draw(fim, 0.45); else c.drawImage(fim, -fd.w * ax, -fd.h, fd.w, fd.h); }   // v295 휘는 그림은 번쩍임도 같이 휨
        c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        if (ground && M.stepped && fd.h > 100) for (let i = 0; i < 5; i++) Fx.emit({ x: M.x + rand(-fd.w * 0.25, fd.w * 0.25), y: M.y + rand(-4, 2), vx: rand(-40, 40), vy: rand(-26, -6), life: rand(0.4, 0.7), size: rand(4, 7), grow: 1.4, color: pick(['#E8DCC0', '#CDBB98', '#F4ECDA']), shape: 'glow' });
      }
      /* v341 일반 몬스터 영상 장면 (data.js VMON): 서 있기·걷기 = 앞 ni 장을 1초에 12장 · 공격(m._va 뒤 0.7초) = 뒤 na 장 · 그림이 아직 없으면 false (예전 흔들기) */
      function vmDraw(c, m, now, w, h, sp) {
        const d = m.def, ak = d.img79 || d.img || (d.ri != null && d.k != null ? 'mon_r' + d.ri + '_' + d.k : ''), V = !m.boss && D.VMON && D.VMON[ak]; if (!V) return false;
        const im = img79(V[0]); if (!im || !im.naturalWidth) return false;
        const [, fw, fh, ni, na, feet, cx, rh] = V, s = sp.h / rh, ta = m._va ? now - m._va : 1e9;
        const fi = ta < 700 ? ni + Math.min(na - 1, Math.floor(ta / 700 * na)) : Math.floor(now / 83 + (m.hx || 0) * 7) % ni;
        const dx = w / 2 - cx * s, dy = h - feet * s;
        c.drawImage(im, fi * fw, 0, fw, fh, dx, dy, fw * s, fh * s);
        if (m.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55; c.drawImage(im, fi * fw, 0, fw, fh, dx, dy, fw * s, fh * s); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        return true;
      }
      function drawMon(c, m, now) {
        if (m.hidden) return;   // v173 땅속·공중
        if (m.stealth > 0 && !m.drawingSt) { c.save(); c.globalAlpha = 0.14; m.drawingSt = true; drawMon(c, m, now); m.drawingSt = false; c.restore(); return; }   // v173 투명
        if (m.dummy) return drawDummy(c, m, now);   // v144
        if (m.spr.wait) { const s2 = monSprite(m.def, m.boss ? 6 : 3); if (!s2.wait) m.spr = s2; }   // v80 Meshy 그림이 늦게 오면 바꿔 끼움
        if (m.def.cjRule && !m.dead) { c.save(); c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,14,36,.9)'; const ht = cjHint(m.def); c.strokeText(ht, m.x, m.y + 14); c.fillStyle = '#FFE45C'; c.fillText(ht, m.x, m.y + 14); c.restore(); }   // v270 몸 아래 '?·? 데미지에 취약'
        if (m.def.float || m.def.aura) return drawFloater(c, m, now);   // v150 사방신: 떠 있음(float) · 땅을 딛고 섬(aura) + 발밑 물·불·바람 기운
        const RF0 = m.boss && rbFrames(m.def), MO = RF0 ? motion(m, now, (m.spr.h || 150) * (RF0.walk ? 0.2 : 0.34)) : null, MX = MO ? MO.x : m.x, MY = MO ? MO.y : m.y;   // v218
        const sp = m.spr, moving = m.aggro || Math.abs(m.wx) + Math.abs(m.wy) > 0.1, kind = rigKind(m.def);
        const ph = now / (moving ? 110 : 260) + m.hx, bounce = (kind === 'blob' || kind === 'hop') && !(m.boss && rbFrames(m.def));   // v83 통통 튀기·찌그러지기는 슬라임·버섯·장승만
        const hop = bounce && moving ? Math.abs(Math.sin(ph)) * (m.boss ? 6 : 5) : 0, sq = !bounce ? 1 : moving ? 1 + Math.cos(ph * 2) * 0.05 : 1 + Math.sin(ph) * 0.04;
        const lunge = m.lunge > 0 ? Math.sin(m.lunge / 0.25 * Math.PI) * 10 : 0, la = Math.atan2(G.py - MY, G.px - MX);
        const w = sp.w * (2 - sq), h = sp.h * sq, bx = MX + Math.cos(la) * lunge + (m.knock || 0), x = Math.round(bx - w / 2), y = Math.round(MY - h - hop + Math.sin(la) * lunge * 0.5);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(MX, MY, sp.w * 0.38 * (1 - hop / 30), sp.w * 0.12, 0, 0, Math.PI * 2); c.fill();
        if (m.boss) { c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, MX, MY - sp.h / 2, sp.w * 0.9, m.def.colors.d || '#FF3D4A', 0.35 + 0.15 * Math.sin(now / 300)); c.restore(); if (Math.random() < 0.3) Fx.emit({ x: MX + rand(-sp.w / 2, sp.w / 2), y: MY - rand(0, sp.h), vx: 0, vy: rand(-60, -20), life: 0.8, size: rand(3, 5), color: m.def.colors.d || '#FF3D4A', shape: 'glow', add: true }); }
        const flip = m.aggro || Math.abs(m.wx) < 0.1 ? G.px < MX : m.wx < 0;   // v83 돌아다닐 때는 가는 쪽을 봄
        m._fs = flip ? -1 : 1;   // v239 맞는 곳(그림 칸)도 같이 뒤집음
        c.save(); if (flip) { c.translate(x + w, y); c.scale(-1, 1); } else c.translate(x, y);
        const atk = m.lunge > 0 ? Math.sin(Math.min(1, m.lunge / 0.25) * Math.PI) : 0, wp = now / (m.boss ? 170 : kind === 'quad' ? 95 : 125) + m.hx * 3;
        const RF = m.boss && rbFrames(m.def);
        if (RF) {   /* v150 지역 보스: 하는 일에 따라 그림을 바꿔 끼움 (공격·마법·맞음) + 숨 쉬듯 들썩 */
          const fim = kingFrame(m, now, RF), fd = frameDim(fim, RF, sp);
          c.restore(); c.save(); c.translate(MX + (x + w / 2 - MX), MY - hop + (y + h - (MY - hop)));   // v218 뒤집기는 bossBody 가 천천히
          if (m.sizeK) c.scale(m.sizeK, m.sizeK);   // v269 불가사리 쇠 삼키기 = 커짐
          bossBody(c, m, now, RF, fim, fd, 0.5, m.flash > 0);
          if (m._fr === 'cast') { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; Fx.drawGlow(c, 0, -fd.h * 0.55, 50 + 10 * Math.sin(now / 110), m.def.colors.d || '#FFE45C', 0.4); }
        } else if (vmDraw(c, m, now, w, h, sp)) { /* v341 영상 장면 동작 */ }
        else if (bounce) c.drawImage(m.flash > 0 ? sp.flash : sp.img, 0, 0, w, h);
        else { const GW2 = monGait(m, now, h, kind); rig(c, m.flash > 0 ? sp.flash : sp.img, w, h, kind, GW2.mv ? GW2.ph : now / 700 + m.hx, GW2.mv, atk); }   // v288 걸음 = 실제로 간 거리 (쫓아올 때 미끄러짐·붙어서 제자리걸음 없앰)
        c.restore();
        if (m.stun > 0) for (let i = 0; i < 3; i++) { const a = now / 150 + i * 2.1; c.fillStyle = '#FFE45C'; c.fillRect(MX + Math.cos(a) * 14 - 2, y - 6 + Math.sin(a) * 4, 4, 4); }
        if (m.slow > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(Fx.glow('#5AB8F5', 24), MX - 24, MY - sp.h / 2 - 24); c.restore(); if (Math.random() < 0.1) Fx.emit({ x: MX + rand(-10, 10), y: MY - rand(0, sp.h), vx: 0, vy: 20, life: 0.5, size: 2, color: '#BDE8FF', shape: 'star', add: true }); }
        if (m.curse > 0 && Math.random() < 0.15) Fx.emit({ x: MX + rand(-10, 10), y: MY - rand(4, sp.h), vx: 0, vy: -30, life: 0.7, size: 3, color: '#B08AFF', shape: 'glow', add: true });   // v87 저주
        if (m.burn && Math.random() < 0.4) Fx.emit({ x: MX + rand(-sp.w / 3, sp.w / 3), y: MY - rand(4, sp.h * 0.8), vx: rand(-10, 10), vy: rand(-80, -40), life: 0.5, size: rand(3, 5), color: pick(['#FFE45C', '#FF9A3D', '#E8402A']), shape: 'glow', add: true });
        if ((m.hp < m.max || m.aggro) && !m.boss) {
          const bw = 36, hpw = bw * Math.max(0, m.hp / m.max); m.hpShow = m.hpShow == null ? hpw : m.hpShow + (hpw - m.hpShow) * 0.1;
          c.fillStyle = '#0A0E24'; c.fillRect(m.x - bw / 2 - 1, y - 9, bw + 2, 6); c.fillStyle = '#FFE45C'; c.fillRect(m.x - bw / 2, y - 8, m.hpShow, 4); c.fillStyle = '#FF5A5F'; c.fillRect(m.x - bw / 2, y - 8, hpw, 4); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(m.x - bw / 2, y - 8, hpw, 1);
          c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
          const t = m.name + ' Lv.' + m.lvl; c.strokeText(t, m.x, y - 13); c.fillStyle = m.lvl > S.lv + 3 ? '#FF8A8E' : '#FFFFFF'; c.fillText(t, m.x, y - 13);
          if (m.el && ELEM[m.el]) { const tw = c.measureText(t).width, ex = m.x - tw / 2 - 11, ey = y - 17; c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(ex - 2, ey, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = ELEM[m.el].color; c.beginPath(); c.arc(ex - 2, ey, 7.5, 0, Math.PI * 2); c.fill(); c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#1D2340'; c.fillText(ELEM[m.el].name[0], ex - 2, ey + 4); }   // v87 속성 표시
        }
      }
      // v150 떠다니는 보스 (청룡 …): 몸은 그림 그대로 위아래로 둥실 · 살짝 기울기 · 발밑 소용돌이 그림은 일렁이며 물결 고리가 퍼짐
      /* v150 광개토대왕 그림 고르기: 칼 기술은 0.7초 들었다가 내려치고(0.3초 더 멈춤), 마법은 손을 뻗고, 움직이면 걷기 두 장, 맞으면 1.4초에 한 번 0.22초 움찔 */
      /* v150 자세 그림 크기: 기본(idle) 그림의 높이 = 화면 높이(sp.h) 가 되는 비율로 다른 자세도 같은 비율로 키움 (자세마다 칼·불꽃 때문에 그림 크기가 다름) */
      function frameDim(im, F, sp) {
        const b = img79(F.idle), V = D.DBV && D.DBV[F.idle], k = b && b.naturalHeight ? sp.h / b.naturalHeight / (V && V[4] && im !== b && /_v(idl|atk|cast)\d/.test(im.src || '') ? V[4] : 1) : 0;   // v355 던전 보스 영상 장면은 줄여 저장(V[4] 배)
        return k && im.naturalWidth ? { w: im.naturalWidth * k, h: im.naturalHeight * k } : { w: sp.w, h: sp.h };
      }
      /* v150 지역 보스 9마리: Gemini 그림 4장 (기본·공격·마법·맞음) — 그림이 다 들어간 지역만 RB_ART 에 적음 */
      const RB_ART = P.RB_ART || [];
      const RB_WALK = [1, 2, 3, 4, 5, 6, 7];   // v218 Gemini 걷기 그림 4장(rb{n}_walk1~4)이 들어간 지역 보스
      /* v343 지역 보스 영상 장면: data.js RBV = { 지역번호: [서 있기 장수, 공격 장수, 마법 장수] } · 그림 rb{n}_vidl1~ · rb{n}_vatk1~ · rb{n}_vcast1~ */
      const rbVA = ri => { const V = D.RBV && D.RBV[ri]; if (!V) return {}; const L = (k, a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'rb' + ri + '_v' + k + (a + i)); const h = Math.max(2, Math.round(V[1] * 0.35));
        return { anim: { idle: L('idl', 1, V[0]), atk1: L('atk', 1, h), atk2: L('atk', h + 1, V[1]), cast: L('cast', 1, V[2]) }, hold: { atk2: 520, cast: 760 } }; };
      const rbFrames = def => def && def.kind === 'boss' && def.ri != null && !def.dot && !def.img && !def.img79 && RB_ART.includes(def.ri) ? (def._rbF || (def._rbF = { idle: 'rb' + def.ri + '_idle', atk1: 'rb' + def.ri + '_atk', atk2: 'rb' + def.ri + '_atk', cast: 'rb' + def.ri + '_cast', hit: 'rb' + def.ri + '_hit', walk: RB_WALK.includes(def.ri) ? [1, 2, 3, 4].map(n => 'rb' + def.ri + '_walk' + n) : undefined, ...rbVA(def.ri) })) : null;
      const BIG_CAST = { ring: 1, laser: 1, mines: 1, windwall: 1, whirl: 1, bomb: 1, realm: 1, hook: 1, barrage: 1 };
      /* v354 던전 보스 영상 장면 (data.js DBV): 그림 묶음 F 에 서 있기·공격·마법 여러 장을 덧붙인 사본 (한 번 만들어 둠) */
      const DBVC = new WeakMap();
      function dbvF(F) {
        const V = F && D.DBV && D.DBV[F.idle]; if (!V) return F; let R = DBVC.get(F); if (R) return R;
        const L = (k, n, a) => Array.from({ length: n - (a || 0) }, (_, i) => V[0] + '_v' + k + ((a || 0) + i + 1)), h = Math.max(2, Math.round(V[2] * 0.35));
        const A = { idle: L('idl', V[1]), atk1: L('atk', h), atk2: L('atk', V[2], h), cast: L('cast', V[3]) }; A.melee = A.atk2; A.cast2 = A.cast;
        R = Object.assign({}, F, { walk: undefined, anim: Object.assign({}, F.anim || {}, A), hold: Object.assign({}, F.hold || {}, { atk2: 520, melee: 520, cast: 760, cast2: 760 }) });
        DBVC.set(F, R); return R;
      }
      function kingFrame(m, now, F) {
        F = dbvF(F || m.def.frames); const c = m.cast;
        if (!m._pre) { m._pre = 1; [F.idle, F.atk1, F.atk2, F.cast, F.hit, F.melee, F.cast2, F.half, F.sweep, F.dive, F.rise, F.down].concat(F.walk || [], ...Object.values(F.anim || {})).forEach(n => n && img79(n)); }
        /* v192 선생님 11/23: 기본 공격·마법 공격 그림 더 넣음 — melee(돌진·박치기·순간이동·몸통 박치기) · cast2(큰 마법: 고리·레이저·지뢰·바람벽 …) · 그림이 없으면 예전대로 */
        let k = 'idle', held = false;   // v230 held = 잠깐 유지 중인 자세 (유지 시간을 다시 늘리지 않음)
        if (c && F.melee && (c.k === 'charge' || c.k === 'blink' || c.k === 'kick')) k = 'melee';
        else if (c && (c.k === 'blades' || c.k === 'charge')) k = c.t < 0.7 ? 'atk1' : 'atk2';
        else if (m.slam) k = m.slam.t < 0.6 ? 'atk1' : 'atk2';
        else if (c && F.cast2 && BIG_CAST[c.k]) k = 'cast2';
        else if (c && (c.k === 'ring' || c.k === 'fan' || BIG_CAST[c.k])) k = 'cast';
        else if (m.lunge > 0) k = m.lunge > 0.14 ? 'atk1' : F.melee ? 'melee' : 'atk2';   // v230 몸통 박치기: 들어 올림(atk1) → 휘두름(atk2) 두 동작
        else if (m._hold && now < m._hold.until) { k = m._hold.k; held = true; }
        else if (m.flash > 0 && now > (m._hitNext || 0)) { m._hitNext = now + 1400; m._hold = { k: 'hit', until: now + 220 }; k = 'hit'; }
        else {
          if (m._mo) { if (m._mo.mv > 0.12) k = 'walk'; }   // v218 걷기는 부드러운 움직임(motion) 값으로
          else { if (m._lx != null && Math.hypot(m.x - m._lx, m.y - m._ly) > 0.3) m._mvT = now; if (now - (m._mvT || -1e9) < 160) k = 'walk'; }
        }
        if (!held && (k === 'atk2' || k === 'cast' || k === 'melee' || k === 'cast2') && !(m._hold && m._hold.k === k && now < m._hold.until)) m._hold = { k, until: now + (m.lunge > 0 ? 140 : (F.hold && F.hold[k]) || 300) };   // v230 고침: 예전엔 유지 시간이 매 장면 다시 늘어나 휘두른 자세가 끝나지 않았음   // v230 박치기 뒤엔 0.11초만 (휘두른 자세가 계속 남지 않게)
        m._lx = m.x; m._ly = m.y; m._fr = k;
        const n = k === 'walk' ? (m._mo ? F.idle : F.walk ? F.walk[Math.floor(now / 260) % 2] : F.idle) : F[k] || F.idle;   // v218 걷기 그림 섞기는 bossBody
        /* v301 선생님 12/7 "동작그림은 최대한 많이 해서 자연스럽게": F.anim[자세] = 그림 여러 장 — 서 있기는 되풀이(0.21초에 한 장), 공격·마법·맞음은 잡고 있는 동안 한 번 끝까지
         *  같은 자세 안에서 그림이 바뀔 때는 겹쳐 바꾸기(poseFade)를 하지 않음 (또렷하게 한 장씩) */
        const ka = k === 'walk' && !F.walk ? 'idle' : k;   // v344 걷기 그림이 없으면 걸을 때도 서 있기 영상 장면을 이어서 보여 줌
        const AN = ka !== 'walk' && F.anim && F.anim[ka];
        if (AN && AN.length) {
          const hk = m._hold && m._hold.k === ka ? m._hold.until : 0;
          if (m._ak !== ka || (hk && hk !== m._aU)) { m._ak = ka; m._aT = now; }   // 자세가 바뀌거나 같은 자세로 새 기술 → 처음 그림부터
          m._aU = hk;
          const el = now - m._aT, i = ka === 'idle' ? Math.floor(el / 210) % AN.length : Math.min(AN.length - 1, Math.floor(el / (Math.max(240, hk ? hk - m._aT : (F.hold && F.hold[ka]) || 300) / AN.length)));
          const im = img79(AN[(isFinite(i) ? (i % AN.length + AN.length) % AN.length : 0)]);   // v351 시간이 거꾸로 가면(맵 바뀜 등) i 가 음수 → undefined.png 를 부르던 것 고침
          if (im) { if (m._xf && m._aIm && m._xf.cur === m._aIm && m._aIm !== im) m._xf.sub = 1; m._aIm = im; return im; }   // v336 같은 자세 안에서도 60ms 겹쳐 바꿈 (예전엔 또렷하게 툭)
        } else { m._ak = k; m._aIm = null; }
        return img79(n) || img79(F.idle) || m.spr.img;
      }
      function drawFloater(c, m, now) {
        const MO = motion(m, now, (m.spr.h || 380) * 0.3), MX = MO.x, MY = MO.y;   // v218 부드러운 자리·걸음·돌아서기
        const sp = m.spr, d = m.def, t = now / 1000, col = m.cjCol || d.baseCol || '#9AE6FF';   // v295 반룡 = 붉은 기운
        const fly = !!d.float, bob = fly ? Math.sin(t * 1.6 + m.hx) * 9 : 0, lift = (fly ? 26 + bob : 0) + (m.cjLift || 0),   /* v295 이무기 승천 */ flip = G.px < m.x, breath = fly ? 1 : 1 + 0.018 * Math.sin(t * 2.1 + m.hx);   // v150 aura = 땅을 딛고 숨 쉬듯 들썩
        const lunge = m.lunge > 0 ? Math.sin(m.lunge / 0.25 * Math.PI) * 14 : 0, la = Math.atan2(G.py - MY, G.px - MX);
        const bx = MX + Math.cos(la) * lunge, by = MY + Math.sin(la) * lunge * 0.4;
        // 발밑 소용돌이 (그림 + 일렁임 + 퍼지는 물결)
        const pool = d.base ? img79(d.base) : null;   // v295 발밑 그림이 없는 보스(요괴 장군·이무기)는 undefined.png 를 부르지 않게
        if (pool) {
          const pw = sp.w * 1.08, ph = pw * pool.naturalHeight / pool.naturalWidth, sx = 1 + 0.035 * Math.sin(t * 2.2), sy = 1 + 0.06 * Math.sin(t * 2.2 + 1.3);
          c.save(); c.translate(bx, by); c.globalAlpha = 0.95; c.scale(sx * (flip ? -1 : 1), sy); c.drawImage(pool, -pw / 2, -ph * 0.62, pw, ph);
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18 + 0.1 * Math.sin(t * 3.1); c.drawImage(pool, -pw / 2 + 6 * Math.sin(t * 1.7), -ph * 0.62, pw, ph); c.restore();
        } else { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(bx, by, sp.w * 0.38, sp.w * 0.1, 0, 0, Math.PI * 2); c.fill(); c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, bx, by, sp.w * 0.45, col, 0.25 + 0.1 * Math.sin(t * 2.6)); c.restore(); }
        c.save(); c.strokeStyle = col;
        for (let i = 0; i < 3; i++) { const k = ((t * 0.45 + i / 3) % 1), r = sp.w * (0.22 + 0.42 * k); c.globalAlpha = 0.45 * (1 - k); c.lineWidth = 2.5 * (1 - k) + 0.5; c.beginPath(); c.ellipse(bx, by - 4, r, r * 0.26, 0, 0, Math.PI * 2); c.stroke(); }
        c.restore();
        if (Math.random() < 0.35) Fx.emit({ x: bx + rand(-sp.w * 0.35, sp.w * 0.35), y: by - rand(0, 10), vx: rand(-15, 15), vy: rand(-90, -40), life: rand(0.5, 0.9), size: rand(2, 4), color: pick([col, '#FFFFFF', '#9AE6FF']), shape: 'glow', add: true });
        // 그림자처럼 몸 밑에 빛
        c.save(); c.globalCompositeOperation = 'lighter'; Fx.drawGlow(c, bx, by - sp.h * 0.45 - lift, Math.min(sp.w * 0.8, 260), col, 0.16 + 0.06 * Math.sin(t * 2)); c.restore();
        // 몸
        const tilt = Math.sin(t * 1.1 + m.hx) * 0.035 + (fly ? 0.07 * MO.mv * Math.sign(MO.face) : 0);   // v218 날 때는 가는 쪽으로 몸을 숙임
        m._fs = MO.face < 0 ? -1 : 1;   // v239 맞는 곳(그림 칸)도 같이 뒤집음
        c.save(); c.translate(bx, by - lift); c.rotate(fly ? tilt : tilt * 0.4);
        if (d.frames) {
          const fim = kingFrame(m, now), fd = frameDim(fim, d.frames, sp);
          bossBody(c, m, now, d.frames, fim, fd, d.ax || 0.5, m.flash > 0);
          if (m._fr === 'cast') { const ca = d.castAt || [0, 0.55]; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; Fx.drawGlow(c, fd.w * ca[0] * Math.sign(MO.face), -fd.h * ca[1], 60 + 12 * Math.sin(t * 9), d.castCol || col, 0.55); c.globalCompositeOperation = 'source-over'; }
        } else { c.scale((MO.face < 0 ? -1 : 1) * (0.82 + 0.18 * Math.abs(MO.face)), breath); c.drawImage(m.flash > 0 ? sp.flash : sp.img, -sp.w / 2, -sp.h, sp.w, sp.h); }
        c.restore();
        const top = by - lift - sp.h;
        if (m.stun > 0) for (let i = 0; i < 3; i++) { const a = now / 150 + i * 2.1; c.fillStyle = '#FFE45C'; c.fillRect(MX + Math.cos(a) * 18 - 2, top + 10 + Math.sin(a) * 4, 4, 4); }
        if (m.burn && Math.random() < 0.4) Fx.emit({ x: MX + rand(-sp.w / 3, sp.w / 3), y: by - lift - rand(4, sp.h * 0.8), vx: rand(-10, 10), vy: rand(-80, -40), life: 0.5, size: rand(3, 5), color: pick(['#FFE45C', '#FF9A3D', '#E8402A']), shape: 'glow', add: true });
        if (m.curse > 0 && Math.random() < 0.15) Fx.emit({ x: MX + rand(-10, 10), y: by - lift - rand(4, sp.h), vx: 0, vy: -30, life: 0.7, size: 3, color: '#B08AFF', shape: 'glow', add: true });
      }
      // v105 사람 그리기: 걸을 때는 AV.rig 로 다리·팔·몸을 이어서 움직임 (순찰병처럼 부드럽게), 왼쪽을 보면 뒤집음
      /* v218 아바타 걸음 부드럽게: 걸음 위상 = 간 거리 (37px 에 반 걸음) · 흔들림 크기(wamp)는 출발 0.08초·멈춤 0.15초 동안 서서히
       *  돌아설 때 0.1초 살짝 좁아졌다 펴짐 (turnK) */
      function stepAnim(o, dist, dt, moving) {
        const ph0 = o.wph || 0; o.wph = ph0 + dist / 26 * Math.PI;   // v288 37 → 26 (옆모습 발보다 몸이 3배 빨리 나가 미끄러지던 것)
        o.stepped = moving && Math.floor(o.wph / Math.PI) !== Math.floor(ph0 / Math.PI);
        const tg = moving && dist > 0.01 ? 1 : 0, a = o.wamp || 0; o.wamp = a + (tg - a) * (1 - Math.exp(-dt * (tg > a ? 14 : 9)));
        if (!moving && o.wamp < 0.03) { o.wamp = 0; o.wph = Math.round(o.wph / Math.PI) * Math.PI; }   // 멈추면 두 발 모은 자세로
        if (o.face !== o._f0) { o._f0 = o.face; o.turnAt = performance.now(); }
      }
      const turnK = o => { const t = (performance.now() - (o.turnAt || 0)) / 100; return t >= 1 ? 1 : 0.8 + 0.2 * t; };
      /* v218 팔 동작 (선생님 11/27 "무기를 자연스럽게 들고 · 쓸 때 팔 움직임")
       *  예전: 공격·마법 때 정지 그림으로 툭 바뀌고(옆모습이어도 앞모습), 0.22초 뒤 툭 돌아옴
       *  새로: 지금 모습 그대로 어깨를 축으로 팔(+무기)을 돌림 — 공격 = 들어 올림(0.3) → 내려 벰(0.55) → 제자리 · 마법 = 0.22 동안 들어 올려 버팀 → 내림
       *  걷는 중에 공격해도 다리는 계속 걸음 · 칼을 휘두를 때 하얀 칼자국 */
      const eS = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
      const keyf = (t, K) => { for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * eS((t - a[0]) / (b[0] - a[0])); } return K[K.length - 1][1]; };
      function actPose(o, now) {
        if (o.poseUntil !== o._pu) { o._pu = o.poseUntil; o._ps = now; o._pk = o.poseK || 'c'; }
        const D = (o._pu || 0) - (o._ps || 0), t = D > 0 ? (now - o._ps) / D : 1;
        if (!(t >= 0 && t < 1)) return null;
        // R·L·S = 팔 각도(라디안: 앞모습 오른팔·왼팔, 옆모습 팔) · bf·bs = 칼날 방향(도, 위=0 · 시계 방향) — null 이면 들고 있던 기울기 그대로
        if (o._pk === 'a') return { k: 'a', t, R: keyf(t, [[0, 0], [0.3, -1.0], [0.55, -0.35], [1, 0]]), L: keyf(t, [[0, 0], [0.3, 0.3], [0.55, -0.12], [1, 0]]), S: keyf(t, [[0, 0], [0.3, -2.7], [0.55, -0.35], [1, 0]]),
          bf: [[0.3, 5], [0.55, 125]], bs: [[0.3, -55], [0.55, 85]] };
        return { k: 'c', t, R: keyf(t, [[0, 0], [0.22, -0.85], [0.78, -0.85], [1, 0]]), L: keyf(t, [[0, 0], [0.22, 0.85], [0.78, 0.85], [1, 0]]),   // v288 1.25 → 0.85 (옆으로 들면 팔이 막대처럼 가늘어 보임)   // 앞모습은 팔을 옆으로 비스듬히 (더 들면 어깨에서 떨어져 보임)
          S: keyf(t, [[0, 0], [0.22, -1.35], [0.78, -1.35], [1, 0]]),
          bf: [[0.22, 0], [0.78, 0]], bs: [[0.22, 38], [0.78, 38]] };
      }
      const HOLD = { sword: [32, 100], staff: [18, -12] };   // 들고 있을 때 칼날 기울기(도) [앞, 옆] — world.js WP_ANG·WP_ANG_S 와 같게
      const bladeAt = (ps, side, H) => { const K = side ? ps.bs : ps.bf; return keyf(ps.t, [[0, H]].concat(K, [[1, H]])); };
      function drawFig(c, img, x, y, w, h, face, ph, mv, arms, side, amp, tk, ex) {
        c.save(); if (face < 0) { c.translate(x + w, y); c.scale(-1, 1); } else c.translate(x, y);
        if (tk && tk < 1) { c.translate(w / 2, 0); c.scale(tk, 1); c.translate(-w / 2, 0); }
        const ps = ex && ex.pose, wp = ex && ex.wp, o = amp == null && !ps && !wp ? undefined : { amp: (amp == null ? 1 : amp) * (side && mv && amp != null ? 1.45 : 1), arms: wp ? 'left' : arms };   // v288 옆으로 걸을 때 보폭 1.45배
        if (o && wp) o.wp = wp;
        if (o && ps) {
          o.armR = ps.R; o.armL = arms === true || wp ? ps.L : 0; o.armAng = ps.S;
          const H = ex.held && HOLD[ex.look]; if (H) { const hs = side ? H[1] : H[0]; o.wpAng = (bladeAt(ps, !!side, hs) - hs) * Math.PI / 180 - (side ? ps.S : ps.R); }
        }
        if (o && side && ex && ex.held) o.aAmp = 0.45;   // 무기를 든 팔은 덜 흔듦
        const mv2 = mv || !!ps;   // 동작 중에는 숨쉬기 대신 팔만
        if (side && AV.rigSide) AV.rigSide(c, side.body, side.arm, 0, 0, w, h, ph, mv, o);   // v107 옆모습: 다리 둘 · v218 떼어 낸 팔(+무기)을 어깨 축으로
        else if (AV.rig) AV.rig(c, img, 0, 0, w, h, ph, mv, o || { arms }); else c.drawImage(img, 0, 0, w, h);
        if (ps && ps.k === 'a' && ex.held && ps.t > 0.28 && ps.t < 0.8) {   // 칼자국: 어깨를 중심으로 휘두른 길
          const u = h / AV.size.h, AB = side && AV.armBox ? AV.armBox(side.body) : null, gx = (img.width / (img.height / AV.size.h) - AV.size.w) / 2;
          const cx = AB && AB.ok ? AB.px * (w / side.body.width) : (13.4 + gx) * u, cy = (AB && AB.ok ? AB.py : 13.3) * u, r = 15 * u, H = HOLD[ex.look] || HOLD.sword, hs = side ? H[1] : H[0];
          const a1 = -Math.PI / 2 + bladeAt(ps, !!side, hs) * Math.PI / 180, a0 = Math.max(-Math.PI / 2 + (side ? ps.bs : ps.bf)[0][1] * Math.PI / 180, a1 - 1.9), al = 1 - (ps.t - 0.28) / 0.52;
          if (a1 > a0 + 0.05) {
            c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
            c.strokeStyle = 'rgba(160,220,255,' + (0.45 * al).toFixed(3) + ')'; c.lineWidth = 7 * u / 2; c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
            c.strokeStyle = 'rgba(255,255,255,' + (0.85 * al).toFixed(3) + ')'; c.lineWidth = 2.4 * u / 2; c.beginPath(); c.arc(cx, cy, r, a0 + (a1 - a0) * 0.3, a1); c.stroke();
            c.restore();
          }
        }
        c.restore(); return mv2;
      }
      // v107 방향별 그림 묶음 (옆모습이면 몸·팔 따로) · v218 앞모습에 무기를 들면 몸(noWp)·무기+손(wp) 따로 (팔과 함께 돌리려고)
      function figSet(av, eq, hide, fr, view) {
        const held = !hide && eq && eq.weapon, split = held && view === 'f' && !fr;
        const img = avatarSprite(av, eq, hide, fr, view, split ? 'noWp' : undefined);
        return { img, held: !!held, look: held && ITEMS[eq.weapon] ? ITEMS[eq.weapon].look : null, wp: split ? avatarSprite(av, eq, hide, 0, 'f', 'wp') : null, side: view === 's' ? { body: avatarSprite(av, eq, hide, 0, 's', 'noArm'), arm: avatarSprite(av, eq, hide, 0, 's', 'arm') } : null };
      }
      function drawNpc(c, n, now) {
        if (n.mural) return drawYsFrame(c, n, now);   // v174 빈 벽화 틀
        if (n.chest) return drawChest(c, n, now);   // v222 창고 보물상자
        if (n.stall) return drawStall(c, n, now);   // v223 잡화상 가판대
        if (n.key === 'jjsoul') return drawJjSoul(c, n, now);   // v224 사당의 넋 (둥실둥실 · 빛)
        if (n.baked) return npcTags(c, n, n.topY, now);   // v129 실내 그림 속 사람 (몸은 바닥 그림에 있음)
        if (n.def.img && (!n.def.av || img79(n.def.img))) return drawArmy(c, n, now);   // v110 NPC 그림 (못 불러오면 예전 아바타)
        const nv = n.moving ? 's' : 'f', fs = nv === 's' ? figSet(AV.normalize(n.def.av), {}, true, 0, 's') : null, img = fs ? fs.img : npcSprite(n.def.av, 0);   // v107 걸어 다니는 마을 사람은 옆모습
        const k = (img.width > AV.size.w ? 1 : 2) * (n.scale || 1), w = img.width * k, h = img.height * k, bob = n.moving ? 0 : Math.round(Math.sin(now / 420 + n.ph));
        const x = Math.round(n.x - w / 2), y = Math.round(n.y - h + 2 + bob);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(n.x, n.y, 16 * (n.scale || 1), 5, 0, 0, Math.PI * 2); c.fill();
        { const dtn = Math.min(0.1, (now - (n._at || now)) / 1000), d = n._ax == null ? 0 : Math.hypot(n.x - n._ax, n.y - n._ay); n._at = now; n._ax = n.x; n._ay = n.y; stepAnim(n, d < 60 ? d : 0, dtn, !!n.moving); }   // v218 마을 사람 걸음도 거리로 · 서서히 멈춤
        drawFig(c, img, x, y, w, h, n.face, n.wph || 0, (n.wamp || 0) > 0.02, true, fs && fs.side, n.wamp || 0, turnK(n));
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        c.strokeText(n.def.name, n.x, y - 6); c.fillStyle = n.def.color || '#9AE6FF'; c.fillText(n.def.name, n.x, y - 6);
        let top = y - 22;
        if (!n.guard && !n.walker) {   // 가게 사람 머리 위 느낌표 (통통 튐)
          const by = top - 8 - Math.abs(Math.sin(now / 260)) * 5; c.fillStyle = '#1D2340'; rr(c, n.x - 9, by - 12, 18, 22, 6); c.fill(); c.fillStyle = '#FFD23F'; rr(c, n.x - 7, by - 10, 14, 18, 5); c.fill();
          c.fillStyle = '#1D2340'; c.fillRect(n.x - 1.5, by - 7, 3, 8); c.fillRect(n.x - 1.5, by + 3, 3, 3); top = by - 16;
        }
        if (n.say && n.sayT > 0) (G.sayQ || (G.sayQ = [])).push([n, top]);   // v158 말풍선은 맨 마지막에 (비석·건물에 가려지지 않게) — sayFlush
      }
      let ysMuralImg = null;
      function drawYsFrame(c, n, now) {   // v177 Gemini 쌍룡 벽화 틀(img/v79/ys_frame.png · 선생님 11/23 A안) · 되찾은 조각은 그 자리에 · '?' = 아직 · 다 맞추면 금빛
        if (!ysMuralImg) { ysMuralImg = new Image(); ysMuralImg.src = 'games/action/rpg/img/v79/' + D.YS.mural + '.jpg?v=172'; }
        const fim = img79('ys_frame'), FW = 270, FH = fim ? Math.round(fim.naturalHeight * FW / fim.naturalWidth) : 212, fx = Math.round(n.x - FW / 2), fy = Math.round(n.y - FH + 6);
        const x = Math.round(fx + FW * 0.1908), y = Math.round(fy + FH * 0.2867), w = Math.round(FW * 0.6196), h = Math.round(FH * 0.4197), have = S.ysp, done = S.ysMural, ok = ysMuralImg.complete && ysMuralImg.naturalWidth;
        c.save(); c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(n.x, n.y, FW * 0.46, 10, 0, 0, Math.PI * 2); c.fill();
        if (fim) c.drawImage(fim, fx, fy, FW, FH); else { c.fillStyle = '#7A4A22'; c.fillRect(x - 8, y - 8, w + 16, h + 16); }
        c.fillStyle = '#1D2340'; c.fillRect(x, y, w, h);
        const cw = w / 3, ch = h / 3, iw = ok ? ysMuralImg.naturalWidth / 3 : 0, ih = ok ? ysMuralImg.naturalHeight / 3 : 0;
        if (done && ok) {
          c.save(); c.shadowColor = '#FFD23F'; c.shadowBlur = 14 + 6 * Math.sin(now / 300); c.strokeStyle = '#FFD23F'; c.lineWidth = 3; c.strokeRect(x - 2, y - 2, w + 4, h + 4); c.restore();
          c.drawImage(ysMuralImg, x, y, w, h);
        } else {
          c.font = '15px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          for (let i = 0; i < 9; i++) { const cx = x + (i % 3) * cw, cy = y + Math.floor(i / 3) * ch;
            /* v179 선생님 11/23: 조각은 캐릭터가 들고 있음 → 퍼즐을 맞추기 전까지 틀은 비어 있음 */ { c.strokeStyle = '#3C78F0'; c.lineWidth = 1.5; c.strokeRect(cx + 1.5, cy + 1.5, cw - 3, ch - 3); c.fillStyle = '#9AE6FF'; c.fillText('?', cx + cw / 2, cy + ch / 2 + 1); } }
        }
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        const nh = have.filter(Boolean).length, label = done ? '이순신 장군님 벽화' : nh >= 9 ? `들고 있는 벽화 조각 9개 · 틀 앞으로 다가가면 맞추기` : `${n.def.name} · 들고 있는 조각 ${nh}/9`; c.strokeText(label, n.x, fy - 4); c.fillStyle = n.def.color; c.fillText(label, n.x, fy - 4); c.restore();
        if (!done && nh >= 9 && Math.hypot(G.px - n.x, G.py - n.y) > 60) { const by = n.y + 26 + Math.sin(now / 250) * 4; c.save(); c.fillStyle = '#FFD23F'; c.strokeStyle = '#1D2340'; c.lineWidth = 3; c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.strokeText('▲ 여기로 오면 벽화 맞추기', n.x, by + 14); c.fillText('▲ 여기로 오면 벽화 맞추기', n.x, by + 14); c.restore(); }   // v180 어디로 가야 하는지
        if (n.say && n.sayT > 0) (G.sayQ || (G.sayQ = [])).push([n, fy - 16]);
      }
      // 다른 플레이어 (아바타 + 장비, 이름 하늘색)
      function drawPeer(c, p, now) {
        if (!p.av) return;
        if (Math.hypot(p.vx || 0, p.vy || 0) > 12) { const ay = Math.abs(p.vy), ax = Math.abs(p.vx), cur = p.view || 'f'; if (cur === 's' ? ay > ax * 1.5 : ax > ay * 1.5) p.view = ay > ax ? (p.vy > 0 ? 'f' : 'b') : 's'; else if (cur !== 's' && ay > ax) p.view = p.vy > 0 ? 'f' : 'b'; }   // v107 · v218 문턱 둘
        { const dtp = Math.min(0.1, (now - (p._at || now)) / 1000), d = p._ax == null ? 0 : Math.hypot(p.x - p._ax, p.y - p._ay); p._at = now; p._ax = p.x; p._ay = p.y; stepAnim(p, d < 60 ? d : 0, dtp, !!p.moving); }   // v218 다른 사람 걸음도 거리로
        const pose = actPose(p, now), pv = pose && p.view === 'b' ? 'f' : p.view || 'f', fs = figSet(AV.normalize(p.av), p.eq || {}, p.hide, 0, pv), img = fs.img;   // v218 다른 사람 마법 동작도 팔을 돌려서
        const k = img.width > AV.size.w ? 1 : 2, w = img.width * k, h = img.height * k, x = Math.round(p.x - w / 2), y = Math.round(p.y - h + 2);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(p.x, p.y, 16, 5, 0, 0, Math.PI * 2); c.fill();
        const PA = !p.hide && p.eq && p.eq.weapon ? auraOf(p.wen) : null, pseed = p._aseed || (p._aseed = 0.5 + [...String(p.cid || p.nick || 'x')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97 / 97);   // v241 다른 사람 무기 강화 아우라
        if (PA) drawAura(c, true, PA, img, x, y, w, h, p.x, p.y, p.face, now, pseed);
        drawFig(c, img, x, y, w, h, p.face, p.wph || 0, (p.wamp || 0) > 0.02, p.eq && p.eq.weapon && !p.hide ? 'left' : true, fs.side, p.wamp || 0, turnK(p), { pose, wp: fs.wp, held: fs.held, look: fs.look });
        c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        if (PA) { drawAura(c, false, PA, img, x, y, w, h, p.x, p.y, p.face, now, pseed); c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; }
        const pm = G.party && G.party.mate && G.party.mate.cid === p.cid, nm = (pm ? '🤝 ' : '') + p.nick + ' Lv.' + p.lv, nw = c.measureText(nm).width; if (SET.names === 'all' || pm) { c.strokeText(nm, p.x + 8, y - 6); c.fillStyle = pm ? '#7CFFB2' : '#9AE6FF'; c.fillText(nm, p.x + 8, y - 6); if ((p.rk | 0) >= 0) rkIcon(c, p.rk | 0, p.x + 8 - nw / 2 - 17, y - 19, 15); }   // v351 이름표 설정   // v245 이름 앞 계급
        if (p.title) { c.save(); drawTitle(c, p.title, p.x, y); c.restore(); }   // v176 다른 사람 타이틀
        if (pm && G.party.mate.down) {   // v372 쓰러진 파티원: 살리기 고리 (곁에 10초)
          const k = clamp((G.party.revT || 0) / PTR.sec, 0, 1); c.save(); c.lineWidth = 5; c.strokeStyle = 'rgba(10,14,36,.7)'; c.beginPath(); c.arc(p.x, p.y - 30, 34, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = '#7CFFB2'; c.beginPath(); c.arc(p.x, p.y - 30, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke();
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; const tx = k > 0 ? `살리는 중 ${Math.floor((G.party.revT || 0))}/${PTR.sec}초` : '💀 곁에 10초 서 있으면 살아나요'; c.strokeText(tx, p.x, p.y + 22); c.fillStyle = '#FF8A8E'; c.fillText(tx, p.x, p.y + 22); c.restore();
        }
      }
      // 건물 안 움직이는 장식 (마법진 · 벽난로 불 · 촛불 · 가마솥 거품 · 떠다니는 책)
      function drawRoomFx(c, now, floor) {
        (G.map.fx || []).forEach(f => {
          if (floor && f.type === 'circle') {
            c.save(); c.translate(f.x, f.y); c.scale(1, 0.5); c.globalCompositeOperation = 'lighter';
            const a = 0.35 + 0.15 * Math.sin(now / 500);
            [[f.r, 3], [f.r * 0.78, 2], [f.r * 0.45, 2]].forEach(([r, lw], i) => { c.strokeStyle = `rgba(${i === 1 ? '255,214,120' : '176,138,255'},${a})`; c.lineWidth = lw * 2; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); });
            c.rotate(now / 3000); c.strokeStyle = `rgba(200,168,255,${a + 0.1})`; c.lineWidth = 3;
            for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2, t2 = t + Math.PI * 2 / 3; c.beginPath(); c.moveTo(Math.cos(t) * f.r * 0.78, Math.sin(t) * f.r * 0.78); c.lineTo(Math.cos(t2) * f.r * 0.78, Math.sin(t2) * f.r * 0.78); c.stroke(); }
            for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; c.fillStyle = `rgba(255,230,160,${a + 0.2})`; c.fillRect(Math.cos(t) * f.r * 0.9 - 3, Math.sin(t) * f.r * 0.9 - 3, 6, 6); }
            c.restore();
            if (Math.random() < 0.25) Fx.emit({ x: f.x + rand(-f.r, f.r) * 0.8, y: f.y + rand(-f.r, f.r) * 0.35, vx: 0, vy: rand(-50, -20), life: 1.2, size: rand(2, 4), color: pick(['#C8A8FF', '#FFE9A8', '#FFFFFF']), shape: 'star', add: true });
          }
          if (floor) return;
          if (f.type === 'fire') {
            c.save(); c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 7; i++) { const ph = now / 120 + i * 1.7, hh = 26 + Math.sin(ph) * 8 + (i % 3) * 6, xx = f.x - 26 + i * 9; c.fillStyle = i % 2 ? 'rgba(255,154,61,.85)' : 'rgba(255,90,40,.8)'; c.beginPath(); c.moveTo(xx - 7, f.y); c.quadraticCurveTo(xx + Math.sin(ph) * 4, f.y - hh, xx + 7, f.y); c.fill(); }
            c.fillStyle = 'rgba(255,240,170,.9)'; c.beginPath(); c.ellipse(f.x, f.y - 6, 18, 8 + Math.sin(now / 90) * 2, 0, 0, Math.PI * 2); c.fill(); c.restore();
            if (Math.random() < 0.3) Fx.emit({ x: f.x + rand(-20, 20), y: f.y - 14, vx: rand(-15, 15), vy: rand(-70, -40), life: 0.8, size: rand(2, 3), color: pick(['#FFE45C', '#FF9A3D']), shape: 'glow', add: true });
          } else if (f.type === 'flame') {
            const fl = Math.sin(now / 80 + f.x) * 1.5; c.save(); c.globalCompositeOperation = 'lighter';
            c.fillStyle = 'rgba(255,154,61,.9)'; c.beginPath(); c.ellipse(f.x, f.y, 4, 8 + fl, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = 'rgba(255,240,180,.95)'; c.beginPath(); c.ellipse(f.x, f.y + 2, 2, 4 + fl / 2, 0, 0, Math.PI * 2); c.fill(); c.restore();
          } else if (f.type === 'cauldron') {
            if (Math.random() < 0.35) Fx.emit({ x: f.x + rand(-16, 16), y: f.y, vx: rand(-8, 8), vy: rand(-45, -25), life: 1.1, size: rand(3, 6), color: pick(['#9AF0B0', '#3DDC84', '#DFFFE8']), shape: 'glow', add: true });
            c.save(); c.globalAlpha = 0.25 + 0.1 * Math.sin(now / 300); c.fillStyle = '#DFFFE8'; c.beginPath(); c.ellipse(f.x + Math.sin(now / 700) * 6, f.y - 30, 16, 8, 0, 0, Math.PI * 2); c.fill(); c.restore();
          } else if (f.type === 'books') {
            for (let i = 0; i < 3; i++) { const t = now / 900 + i * 2.1, bx = f.x + Math.cos(t) * 40, by = f.y - 40 + Math.sin(t * 1.3) * 10 - i * 14, col = ['#D2343A', '#3E7BD8', '#3DDC84'][i];
              c.fillStyle = '#1D2340'; c.fillRect(bx - 9, by - 7, 18, 14); c.fillStyle = col; c.fillRect(bx - 8, by - 6, 16, 12); c.fillStyle = '#F5E2B8'; c.fillRect(bx - 6 + (Math.floor(now / 200 + i) % 2) * 6, by - 4, 6, 8); }
          }
        });
      }
      // HUD 도구
      /* v127 선생님 시안: 금테 두른 남색 판 (바깥 검은 선 · 금 테두리 · 안쪽 옅은 금 선 · 네 귀퉁이 금 장식) */
      const GOLD = ['#FFE7A0', '#D8B25A', '#9A6E22'];
      function goldStroke(c, y, h) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, GOLD[0]); g.addColorStop(0.5, GOLD[1]); g.addColorStop(1, GOLD[2]); return g; }
      function gem(c, x, y, s) {   // 귀퉁이 마름모 장식
        c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
        c.fillStyle = '#0A0E24'; c.fillRect(-s - 1.5, -s - 1.5, s * 2 + 3, s * 2 + 3);
        const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, GOLD[0]); g.addColorStop(1, GOLD[2]); c.fillStyle = g; c.fillRect(-s, -s, s * 2, s * 2);
        c.fillStyle = '#7A2A3A'; c.fillRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8); c.restore();
      }
      function panelBox(c, x, y, w, h, r, opt) {
        opt = opt || {};
        const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(38,46,96,.94)'); g.addColorStop(1, 'rgba(12,16,40,.94)');
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, w + 6, h + 6, r + 3); c.fill();
        c.fillStyle = g; rr(c, x, y, w, h, r); c.fill();
        c.strokeStyle = goldStroke(c, y, h); c.lineWidth = 2.5; rr(c, x - 0.5, y - 0.5, w + 1, h + 1, r + 0.5); c.stroke();
        c.strokeStyle = 'rgba(255,226,150,.28)'; c.lineWidth = 1; rr(c, x + 3, y + 3, w - 6, h - 6, Math.max(1, r - 3)); c.stroke();
        if (opt.gems !== false) { const s = w > 120 && h > 30 ? 3.2 : 2.4; gem(c, x + 1, y + 1, s); gem(c, x + w - 1, y + 1, s); gem(c, x + 1, y + h - 1, s); gem(c, x + w - 1, y + h - 1, s); }
      }
      // v127 지도 이름 띠: 양 끝이 뾰족한 두루마리 모양 + 금테
      function bannerBox(c, cx, y, w, h) {
        const x0 = cx - w / 2, x1 = cx + w / 2, k = 14, path = (d) => { c.beginPath(); c.moveTo(x0 + k - d, y - d); c.lineTo(x1 - k + d, y - d); c.lineTo(x1 + d * 0.6, y + h / 2); c.lineTo(x1 - k + d, y + h + d); c.lineTo(x0 + k - d, y + h + d); c.lineTo(x0 - d * 0.6, y + h / 2); c.closePath(); };
        path(4); c.fillStyle = '#0A0E24'; c.fill();
        const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(44,52,108,.96)'); g.addColorStop(1, 'rgba(14,18,46,.96)');
        path(0); c.fillStyle = g; c.fill(); c.strokeStyle = goldStroke(c, y, h); c.lineWidth = 2.5; c.stroke();
        c.save(); c.translate(0, 0); path(-4); c.strokeStyle = 'rgba(255,226,150,.3)'; c.lineWidth = 1; c.stroke(); c.restore();
        gem(c, x0 - 1, y + h / 2, 3.2); gem(c, x1 + 1, y + h / 2, 3.2);
        // 위·아래 가운데 작은 장식 줄
        c.fillStyle = goldStroke(c, y - 3, 6); c.fillRect(cx - 18, y - 2, 36, 3); c.fillRect(cx - 18, y + h - 1, 36, 3);
      }
      function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
      function bar(c, x, y, w, h, v, cols, label, ghost) {
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, w + 6, h + 6, 5); c.fill(); c.strokeStyle = goldStroke(c, y - 2, h + 4); c.lineWidth = 1.5; rr(c, x - 1.5, y - 1.5, w + 3, h + 3, 4); c.stroke(); c.fillStyle = '#1E2650'; c.fillRect(x, y, w, h);   // v127 금테
        if (ghost != null && ghost > v) { c.fillStyle = '#FFF3B0'; c.fillRect(x, y, Math.round(w * clamp(ghost, 0, 1)), h); }
        const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
        c.fillStyle = g; c.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), h); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, y + 1, Math.round(w * clamp(v, 0, 1)), Math.max(1, h / 4));
        if (label) { c.font = (h >= 14 ? 14 : 12) + 'px "Jua", "Malgun Gothic", sans-serif';   /* v331 11 → 14·12 (휴대폰에서 읽히게) */ c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,14,36,.8)'; c.strokeText(label, x + w / 2, y + h / 2 + 1); c.fillStyle = '#FFFFFF'; c.fillText(label, x + w / 2, y + h / 2 + 1); }
      }
      let portrait = null, portraitKey = '';
      function getPortrait() {
        const av = Hub.user ? Hub.user.avatar : AV.normalize({}), k = JSON.stringify(av);
        if (portrait && portraitKey === k) return portrait;
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
        AV.draw(x, av, 0, 0, 4, { crop: 'bust' }); portraitKey = k; return (portrait = cv);
      }
      function drawHud(c, now) {
        const M = G.map.M;
        // 왼쪽 위: 초상화 + 이름·레벨 + 체력·마나 + 골드
        panelBox(c, 8, 8, 270, 82, 10);
        c.fillStyle = '#0A0E24'; rr(c, 14, 14, 70, 70, 8); c.fill(); c.strokeStyle = goldStroke(c, 14, 70); c.lineWidth = 2; rr(c, 14, 14, 70, 70, 8); c.stroke();   // v127 금테 초상화
        const pg = c.createLinearGradient(0, 16, 0, 82); pg.addColorStop(0, '#5C86FF'); pg.addColorStop(1, '#2F3FA0'); c.fillStyle = pg; rr(c, 16, 16, 66, 66, 7); c.fill();
        c.drawImage(getPortrait(), 17, 17, 64, 64);
        if (S.sp > 0) {   // 올릴 스탯 포인트가 있으면 얼굴 오른쪽 위에 + 표시 (톡톡 튐)
          const k2 = 1 + 0.12 * Math.abs(Math.sin(now / 250)); c.save(); c.translate(80, 18); c.scale(k2, k2);
          c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.fill(); c.fillStyle = '#FF5A5F'; c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#FFFFFF'; c.fillRect(-5, -1.5, 10, 3); c.fillRect(-1.5, -5, 3, 10); c.restore();
        }
        c.fillStyle = '#0A0E24'; rr(c, 10, 68, 40, 22, 6); c.fill(); c.fillStyle = goldStroke(c, 70, 18); rr(c, 12, 70, 36, 18, 5); c.fill(); c.fillStyle = '#1D2340'; c.font = '12px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Lv.' + S.lv, 30, 80);
        c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; { const rkOn = Hub.user && !S.rkOff && G.rk && rkIcon(c, G.rk.tier, 91, 14, 17); c.fillText(Hub.user ? Hub.user.nickname : '손님', rkOn ? 111 : 92, 28); }   // v245 아이디 앞 계급
        c.textAlign = 'right'; c.fillStyle = '#FFD23F'; c.fillText(fmtN(S.gold) + ' G', 270, 28);
        c.fillStyle = '#8A5A10'; c.beginPath(); c.arc(270 - c.measureText(fmtN(S.gold) + ' G').width - 10, 23, 6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(270 - c.measureText(fmtN(S.gold) + ' G').width - 10, 23, 4.5, 0, Math.PI * 2); c.fill();
        G.hpGhost = G.hpGhost == null ? S.hp / ST.hp : Math.max(S.hp / ST.hp, G.hpGhost - 0.4 / 60);
        const low = S.hp / ST.hp < 0.3 && Math.floor(now / 250) % 2;
        bar(c, 92, 36, 178, 16, S.hp / ST.hp, low ? ['#FFB0B0', '#FF5A5F'] : ['#FF7A7E', '#D2343A'], `체력 ${fmtN(S.hp)} / ${fmtN(ST.hp)}`, G.hpGhost);
        bar(c, 92, 58, 178, 12, S.mp / ST.mp, ['#7FA0FF', '#2F55D9'], `마나 ${fmtN(S.mp)} / ${fmtN(ST.mp)}`);
        // 맨 아래 경험치 막대
        const ex = S.lv >= D.MAX_LV ? 1 : S.exp / D.F.need(S.lv);
        c.fillStyle = 'rgba(10,14,36,.85)'; c.fillRect(0, H - 8, W, 8); const eg = c.createLinearGradient(0, 0, W, 0); eg.addColorStop(0, '#FFD23F'); eg.addColorStop(1, '#FFF3B0'); c.fillStyle = eg; c.fillRect(0, H - 7, W * ex, 6);
        for (let i = 1; i < 10; i++) { c.fillStyle = 'rgba(10,14,36,.6)'; c.fillRect(W * i / 10, H - 7, 1, 6); }
        c.font = '14px "Jua", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; const et = S.lv >= D.MAX_LV ? '만렙!' : `경험치 ${(ex * 100).toFixed(1)}%`; c.strokeText(et, W - 6, H - 11); c.fillStyle = '#FFF3B0'; c.fillText(et, W - 6, H - 11);
        // 위 가운데: 지도 이름
        const t = M.kind !== 'field' || M.hell || M.custom || M.arena ? M.name + (M.test ? ' 🔒' : '') : `사냥터 ${M.no}. ${M.name}`, rec = M.arena ? '⚔ 1:1 결투' : M.kind === 'room' ? MAPBY[S.map].name + ' · 건물 안' : M.kind === 'village' ? '마을' : dgKeyOf(M) && dgTierRaw() ? `던전 Lv${dgTierRaw()}${M.hell && dgTierRaw() === 1 ? ` · 권장 Lv.${M.rec}` : ''}` : `권장 Lv.${M.rec}`, dgOn = !!(dgKeyOf(M) && dgTierRaw() && !(M.hell && dgTierRaw() === 1));
        c.font = '17px "Jua", "Malgun Gothic", sans-serif'; const tw = Math.max(c.measureText(t).width, 90) + 56;
        bannerBox(c, W / 2, 9, tw, 40);   // v127 두루마리 띠
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(t, W / 2, 23); c.fillStyle = '#FFF3D6'; c.fillText(t, W / 2, 23);
        c.font = '11px "Jua", sans-serif'; c.fillStyle = M.kind !== 'field' ? '#9AE6FF' : M.rec > S.lv + 6 ? '#FF8A8E' : M.rec > S.lv + 2 ? '#FFD23F' : '#9AF0B0'; c.fillText(rec + (!dgOn && M.kind !== 'village' && M.rec > S.lv + 6 ? ' · 위험!' : ''), W / 2, 39);
        // v104 채널 이동 버튼 (온라인일 때만)
        { const want = !!(net && net.joined && net.chNo), b = $('#rgChBtn'); if (b && b.hidden === want) b.hidden = !want; if (want && b._no !== net.chNo) { b._no = net.chNo; b.firstChild.textContent = net.chNo + '채널'; } }
        // 서버 표시 (위 가운데 이름 아래)
        if (net && net.joined) {
          const st = `${net.name(net.server)}${net.chNo ? ` · ${net.chNo}채널` : ''} · 여기 ${net.peers.size + 1}명`; c.font = '12px "Jua", "Malgun Gothic", sans-serif'; const sw = c.measureText(st).width + 18;
          c.fillStyle = 'rgba(10,14,36,.85)'; rr(c, W / 2 - sw / 2, 55, sw, 20, 9); c.fill(); c.strokeStyle = goldStroke(c, 55, 20); c.lineWidth = 1.5; rr(c, W / 2 - sw / 2, 55, sw, 20, 9); c.stroke(); c.fillStyle = '#F2E6C4'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(st, W / 2, 66);
        }
        // 오른쪽 위: 작은 지도
        if (!G.room) drawMini(c, now);
        // 보스 체력 (큰 막대)
        const boss = G.mons.find(m => m.boss && !m.isClone && !m.dead && (m.aggro || Math.hypot(m.x - G.px, m.y - G.py) < 420));
        if (boss) {
          const bw = 372, bx = W / 2 - bw / 2, by = net && net.joined ? 84 : 58, shOn = boss.shieldHp > 0 && boss.shieldMax > 0; panelBox(c, bx - 8, by - 4, bw + 16, shOn ? 50 : 34, 8);   // v245 보호막이 있으면 아래 줄 하나 더
          c.font = '13px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#FF8A8E'; { const bt = '보스 ' + boss.name + ' Lv.' + boss.lvl + (boss.def && boss.def.cjRule ? ' · ' + cjHint(boss.def) : boss.def && boss.def.immune ? (Array.isArray(boss.def.immune) ? ' · ' + boss.def.immune.map(e => ELEM[e].name).join('·') + ' 공격 무효' : boss.def.immune === 'all' ? ' · 모든 공격 무효' : ' · ' + ELEM[boss.def.immune].name + ' 공격 무효') : boss.el && ELEM[boss.el] ? ' · ' + ELEM[boss.el].name + ' 속성 (약점 ' + ELEM[D.HELL.weak[boss.el]].name + ')' : ''); if (c.measureText(bt).width > bw - 46) c.font = '11px "Jua", "Malgun Gothic", sans-serif'; c.fillText(bt, bx, by + 7, bw - 46); c.font = '13px "Jua", "Malgun Gothic", sans-serif'; }   /* v318 막대를 줄여 내 체력 창과 안 겹치게 · 긴 이름은 작은 글씨 */
          c.textAlign = 'right'; c.fillStyle = '#FFFFFF'; c.fillText(Math.ceil(boss.hp / boss.max * 100) + '%', bx + bw, by + 7);
          boss.hpShow = boss.hpShow == null ? boss.hp / boss.max : Math.max(boss.hp / boss.max, boss.hpShow - 0.3 / 60);
          bar(c, bx, by + 16, bw, 9, boss.hp / boss.max, ['#FF5A5F', '#8A1E22'], null, boss.hpShow);
          if (shOn) {   // v245 선생님 11/30: 보스·장수 보호막 게이지 (체력 막대 바로 밑 · 먼저 깨야 체력이 깎임)
            const sp = clamp(boss.shieldHp / boss.shieldMax, 0, 1), sec = Math.max(0, Math.ceil(boss.shieldT || 0));
            c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'left'; c.fillStyle = '#FFE45C'; c.fillText('🛡 보호막', bx, by + 36);
            bar(c, bx + 62, by + 31, bw - 62 - 92, 9, sp, ['#FFE45C', '#C98A10']);
            if (Math.sin(now / 120) > 0) { c.globalAlpha = 0.35; c.fillStyle = '#FFFFFF'; c.fillRect(bx + 62, by + 31, (bw - 154) * sp, 3); c.globalAlpha = 1; }
            c.textAlign = 'right'; c.fillStyle = '#FFFFFF'; c.fillText(`${kfmt(boss.shieldHp)} · ${sec}초`, bx + bw, by + 36);
          }
        }
        // 지도 들어올 때 큰 제목
        if (G.title && G.title.t < 3) {
          const k = G.title.t, a = k < 0.4 ? k / 0.4 : k > 2.3 ? 1 - (k - 2.3) / 0.7 : 1;
          c.save(); c.globalAlpha = clamp(a, 0, 1); c.textAlign = 'center'; c.textBaseline = 'middle';
          const g = c.createLinearGradient(W / 2 - 260, 0, W / 2 + 260, 0); g.addColorStop(0, 'rgba(10,14,36,0)'); g.addColorStop(0.5, 'rgba(10,14,36,.75)'); g.addColorStop(1, 'rgba(10,14,36,0)');
          c.fillStyle = g; c.fillRect(W / 2 - 260, H * 0.3 - 40, 520, 84);
          c.fillStyle = '#FFD23F'; c.fillRect(W / 2 - 160 * a, H * 0.3 - 34, 320 * a, 2); c.fillRect(W / 2 - 160 * a, H * 0.3 + 38, 320 * a, 2);
          c.font = '14px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = '#FFE9A8'; c.fillText(G.title.sub, W / 2, H * 0.3 - 16);
          c.font = '32px "Jua", "Malgun Gothic", sans-serif'; c.lineWidth = 5; c.strokeStyle = '#0A0E24'; c.strokeText(G.title.text, W / 2, H * 0.3 + 14); c.fillStyle = '#FFFFFF'; c.fillText(G.title.text, W / 2, H * 0.3 + 14);
          c.restore();
        }
        drawDuelHud(c);   // v143 결투 HP 막대 · 3초 세기
        drawRankHud(c);   // v245 대결자 찾는 중
        drawHellWait(c);   // v250 저승 보스 다시 나오기까지
        drawTrainHud(c);   // v144 훈련장 딜량
        drawPartyHud(c, now);   // v372 파티원 창 (왼쪽)
        drawDownHud(c, now);   // v372 쓰러져 파티원 기다림
        if (G.touch || (G.room && !G.room.duel && !G.room.train)) return;   // v144 훈련장은 마법 칸 보임   // 건물 안에서는 아래 마법 칸을 숨김 (나가는 문이 보이게) · 결투장은 보임
        // 아래 가운데: 기본 마법 4칸(1~4) + 융합 마법 4칸(Q W E R) + v213 특수 능력(T, 작은 칸) + 포션 2칸(Z X) + v125 귀환(V)
        const SPW = 38, bw = 12 * 54 + 3 * 12 + SPW * 2 - 4 + 6 + 12, x0 = Math.round(W / 2 - bw / 2), y0 = H - 62, xw = x0 + 8 * 54 + 24, xs = xw + SPW + 12, xp = xs + SPW + 18;   // v215 xw = 마법 세팅 칸
        panelBox(c, x0 - 8, y0 - 8, bw + 16, 60, 12);
        for (let i = 0; i < 4; i++) skillSlot(c, x0 + i * 54, y0, 46, i, now);
        for (let i = 0; i < 4; i++) skillSlot(c, x0 + 4 * 54 + 12 + i * 54, y0, 46, 4 + i, now);
        setSlot(c, xw, y0 + 4, SPW, now); G.setBox = { x: xw, y: y0 + 4, s: SPW };
        petSpSlot(c, xs, y0 + 4, SPW, now); G.petSpBox = { x: xs, y: y0 + 4, s: SPW };
        potionSlot(c, xp, y0, 46, 'hp', 'Z'); potionSlot(c, xp + 54, y0, 46, 'mp', 'X');
        recallSlot(c, xp + 108, y0, 46); G.recallBox = { x: xp + 108, y: y0, s: 46 };
        toolSlot(c, xp + 162, y0, 46); G.toolBox = { x: xp + 162, y: y0, s: 46 };   // v229 B 도구
      }
      // v215 마법 세팅 칸: ⇄ + 지금 세팅 번호 + 남은 시간
      function setSlot(c, x, y, s, now) {
        c.fillStyle = '#0A0E24'; rr(c, x - 2, y - 2, s + 4, s + 4, 8); c.fill();
        const bg = c.createLinearGradient(0, y, 0, y + s); bg.addColorStop(0, '#6B4AE0'); bg.addColorStop(1, '#3A2590'); c.fillStyle = bg; rr(c, x, y, s, s, 6); c.fill();
        c.lineWidth = 2; c.strokeStyle = '#B79CFF'; rr(c, x, y, s, s, 6); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.font = '18px "Jua", sans-serif'; c.fillText('⇄', x + s / 2, y + s / 2 - 5);
        c.font = '11px "Jua", sans-serif'; c.fillStyle = '#FFE27A'; c.fillText('세팅' + (S.setNo || 1), x + s / 2, y + s - 8);
        if (G.setCd > 0) { c.fillStyle = 'rgba(10,14,36,.6)'; rr(c, x, y, s, s, 6); c.fill(); c.font = '14px "Jua", sans-serif'; c.fillStyle = '#FFE45C'; c.fillText(String(Math.ceil(G.setCd)), x + s / 2, y + s / 2); }
        c.font = '10px "Jua", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText('Y', x + 3, y + 2); c.fillStyle = '#FFFFFF'; c.fillText('Y', x + 3, y + 2);
      }
      // v213 특수 능력 칸 (전설 펫 그림 · 남은 시간 · 쓰는 중이면 초록 테)
      function petSpSlot(c, x, y, s, now) {
        const P = petSp(), act = !!(P && (P.kind ? G.petAct > 0 : P.els ? G.sxGuard : G.yiGuard));
        c.fillStyle = '#0A0E24'; rr(c, x - 2, y - 2, s + 4, s + 4, 8); c.fill();
        const bg = c.createLinearGradient(0, y, 0, y + s); bg.addColorStop(0, P ? '#5A3A0E' : '#2A325E'); bg.addColorStop(1, P ? '#2A1A06' : '#1A2148'); c.fillStyle = bg; rr(c, x, y, s, s, 6); c.fill();
        if (P) {
          const im = img79(P.icon);
          c.save(); rr(c, x, y, s, s, 6); c.clip();
          if (im) { const h = s * 1.25, w = h * im.naturalWidth / im.naturalHeight; c.drawImage(im, x + s / 2 - w / 2, y + s - h + 4, w, h); }
          const left = petSpLeft(P.id);
          if (left > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(x + s / 2, y + s / 2); c.arc(x + s / 2, y + s / 2, s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / P.cd); c.closePath(); c.fill(); }
          c.restore();
          c.lineWidth = act ? 3 : 2; c.strokeStyle = act ? '#5FE3A1' : left > 0 ? '#8A6A2A' : '#FFD23F'; rr(c, x, y, s, s, 6); c.stroke();
          if (!act && left <= 0) { c.save(); c.globalAlpha = 0.25 + 0.2 * Math.sin(now / 300); c.strokeStyle = '#FFF3B0'; c.lineWidth = 4; rr(c, x - 2, y - 2, s + 4, s + 4, 8); c.stroke(); c.restore(); }
          if (left > 0) { c.font = '13px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; const t = mmss(left); c.strokeText(t, x + s / 2, y + s / 2 + 1); c.fillStyle = '#FFE45C'; c.fillText(t, x + s / 2, y + s / 2 + 1); }
        } else { c.lineWidth = 2; c.strokeStyle = '#4A5590'; rr(c, x, y, s, s, 6); c.stroke(); c.font = '10px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9AB0FF'; c.fillText('특수', x + s / 2, y + s / 2 + 2); }
        c.font = '10px "Jua", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText('T', x + 3, y + 2); c.fillStyle = '#FFFFFF'; c.fillText('T', x + 3, y + 2);
      }
      // v125 귀환 칸: 집 그림 + 남은 시간
      function recallSlot(c, x, y, s) {
        const left = recallLeft();
        const ric = img79('ic_recall');   /* v150 Gemini 귀환 아이콘 (소용돌이 문 + 한옥) — 못 불러오면 예전 그림 */
        if (ric) { c.fillStyle = '#0A0E24'; rr(c, x - 1, y - 1, s + 2, s + 2, 7); c.fill(); c.drawImage(ric, x, y, s, s); if (recallLeft() <= 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18 + 0.12 * Math.sin(performance.now() / 380); c.drawImage(ric, x, y, s, s); c.restore(); } }
        else { c.fillStyle = '#0A0E24'; rr(c, x - 1, y - 1, s + 2, s + 2, 7); c.fill(); c.fillStyle = '#1F4A3A'; rr(c, x, y, s, s, 6); c.fill(); }
        if (!ric) { c.save(); c.translate(x + s / 2, y + s / 2 + 2);
        c.fillStyle = '#FFD23F'; c.beginPath(); c.moveTo(-14, -2); c.lineTo(0, -15); c.lineTo(14, -2); c.closePath(); c.fill();   // 지붕
        c.fillStyle = '#F5E2B8'; c.fillRect(-10, -3, 20, 15); c.fillStyle = '#8A5A2B'; c.fillRect(-3, 3, 6, 9);                    // 벽 · 문
        c.strokeStyle = '#0A0E24'; c.lineWidth = 2; c.strokeRect(-10, -3, 20, 15); c.restore(); }
        if (left > 0) {
          c.save(); rr(c, x, y, s, s, 6); c.clip(); c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(x + s / 2, y + s / 2); c.arc(x + s / 2, y + s / 2, s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / RECALL_CD)); c.closePath(); c.fill(); c.restore();
          c.font = '15px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; const t = left >= 60 ? Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') : String(Math.ceil(left)); c.strokeText(t, x + s / 2, y + s / 2); c.fillStyle = '#FFFFFF'; c.fillText(t, x + s / 2, y + s / 2);
        }
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, 15, 15, 4); c.fill(); c.font = '11px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFD23F'; c.fillText('V', x + 4.5, y + 5);
      }
      /* v173 지도 아래 「☰ 메뉴」 (선생님 11/21): 누르면 3×3 — 스탯·가방·마법·펫·서버·도움말·Fight 대결·음악·저장 (크게 보기 뺌)
       *  건물 안(작은 지도 없음)에서는 오른쪽 위 · 펼친 동안에도 게임은 계속 진행 · 하나 고르거나 밖을 누르면 닫힘 */
      /* v280 선생님 12/4: 메뉴에서 'Fight 대결'(skillcom-fight) 뺌 · 계급 대전은 그대로 */
      const menuL = () => MENU.filter(it => it[0] !== 'orb' || drOpen());   // v301 구슬 창은 동래성이 열린 사람만
      const MENU = [['stat', 'mb_stat', '스탯'], ['inv', 'mb_bag', '가방'], ['skill', 'mb_magic', '마법'], ['pet', 'mb_pet', '펫'], ['servers', 'mb_server', '서버'], ['help', 'mb_help', '도움말'], ['party', 'mb_party', '파티'], ['rank', 'rank6', '계급 대전'], ['dex', 'mb_dex', '장비 도감'], ['set', 'mb_set', '설정'], ['bgm', 'mb_music', '음악'], ['sfx', 'mb_music', '효과음'], ['video', 'mb_video', '영상'], ['save', 'mb_save', '지금 저장'], ['orb', 'orb6', '구슬']];
      function menuGeo() {
        const mb = G.miniBox, x = W - 168, tw = 158, ty = !G.room && mb ? mb.y + mb.h + 22 : 12, cw = 78, ch = 64, gap = 6, pw = cw * 3 + gap * 4, ph = ch * Math.ceil(menuL().length / 3) + gap * (Math.ceil(menuL().length / 3) + 1);   // v245 줄 수는 메뉴 개수대로
        return { tab: { x, y: ty, w: tw, h: 28 }, pop: { x: x + tw - pw, y: ty + 34, w: pw, h: ph }, cw, ch, gap };
      }
      function drawMenuTab(c, now) {
        const g = menuGeo(), t = g.tab; G.menuGeo = g;
        c.save(); c.fillStyle = '#0A0E24'; rr(c, t.x, t.y + 3, t.w, t.h, 8); c.fill();
        const gr = c.createLinearGradient(0, t.y, 0, t.y + t.h); gr.addColorStop(0, '#FFE48A'); gr.addColorStop(1, '#F3C23A'); c.fillStyle = gr; rr(c, t.x, t.y, t.w, t.h, 8); c.fill(); c.strokeStyle = '#6B4A12'; c.lineWidth = 2; rr(c, t.x, t.y, t.w, t.h, 8); c.stroke();
        c.font = '15px "Jua", "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1D2340'; c.fillText('☰ 메뉴 ' + (G.menuOpen ? '▲' : '▼'), t.x + t.w / 2, t.y + t.h / 2 + 1);
        if (G.menuOpen) {
          const p = g.pop; c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, p.x + 3, p.y + 6, p.w, p.h, 12); c.fill();
          const gp = c.createLinearGradient(0, p.y, 0, p.y + p.h); gp.addColorStop(0, '#1E2A55'); gp.addColorStop(1, '#0E1532'); c.fillStyle = gp; rr(c, p.x, p.y, p.w, p.h, 12); c.fill(); c.strokeStyle = '#C9A24A'; c.lineWidth = 3; rr(c, p.x, p.y, p.w, p.h, 12); c.stroke();
          const bgmOff = (($('#rgBgm') || {}).textContent || '').includes('켜기');
          menuL().forEach(([k, ic, lb], i) => {
            const x = p.x + g.gap + (i % 3) * (g.cw + g.gap), y = p.y + g.gap + Math.floor(i / 3) * (g.ch + g.gap);
            const cols = k === 'rank' ? ['#D9443A', '#8A1A22', '#FFB0A0', '#FFFFFF'] : k === 'fight' ? ['#8A5AE8', '#5A2FB0', '#C9A8FF', '#FFFFFF'] : k === 'save' ? ['#F3D27A', '#C8922E', '#6B4A12', '#1D2340'] : ['#2C3A66', '#1A2446', '#5A6CA8', '#FFF4D0'];
            const gb = c.createLinearGradient(0, y, 0, y + g.ch); gb.addColorStop(0, cols[0]); gb.addColorStop(1, cols[1]); c.fillStyle = gb; rr(c, x, y, g.cw, g.ch, 8); c.fill(); c.strokeStyle = cols[2]; c.lineWidth = 2; rr(c, x, y, g.cw, g.ch, 8); c.stroke();
            const im = img79(ic); if (im) { c.imageSmoothingEnabled = false; c.drawImage(im, x + g.cw / 2 - 15, y + 7, 30, 30); c.imageSmoothingEnabled = true; }
            c.font = '12px "Jua", "Malgun Gothic", sans-serif'; c.fillStyle = cols[3]; c.fillText(k === 'bgm' ? (bgmOff ? '음악 켜기' : '음악 끄기') : k === 'sfx' ? (SND.muted ? '효과음 켜기' : '효과음 끄기') : lb, x + g.cw / 2, y + g.ch - 13);
          });
        }
        c.restore();
      }
      function menuClick(q) {   // true = 메뉴가 눌림을 썼음
        const g = G.menuGeo; if (!g) return false; const inR = (r) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
        if (inR(g.tab)) { G.menuOpen = !G.menuOpen; return true; }
        if (!G.menuOpen) return false;
        G.menuOpen = false;
        if (!inR(g.pop)) return true;   // 밖을 누르면 닫기만
        const cx = Math.floor((q.x - g.pop.x - g.gap / 2) / (g.cw + g.gap)), cy = Math.floor((q.y - g.pop.y - g.gap / 2) / (g.ch + g.gap)), it = menuL()[cy * 3 + cx]; if (!it) return true;
        const b = it[0] === 'fight' ? el.querySelector('.rg-mb-fight') : el.querySelector(`.rg-bar [data-rg="${it[0]}"]`); if (b) b.click();
        return true;
      }
      function drawMini(c, now) {
        const map = G.map, mw = 150, k = mw / map.w, mh = Math.round(map.h * k), x0 = W - mw - 14, y0 = 12;
        panelBox(c, x0 - 4, y0 - 4, mw + 8, mh + 8, 6); G.miniBox = { x: x0 - 4, y: y0 - 4, w: mw + 8, h: mh + 8 };   // v172 누르면 큰 지도
        c.save(); c.globalAlpha = 0.9; c.imageSmoothingEnabled = false; c.drawImage(map.mini, x0, y0, mw, mh); c.restore();
        G.mons.forEach(m => { if (m.dead) return; c.fillStyle = m.boss ? '#FF3D4A' : m.aggro ? '#FF8A3D' : '#FFD8D8'; const s = m.boss ? 5 : 3; c.fillRect(x0 + m.x / TS * k - s / 2, y0 + m.y / TS * k - s / 2, s, s); });
        if (net) net.peers.forEach(p => { const pm = G.party && G.party.mate && G.party.mate.cid === p.cid; c.fillStyle = pm ? '#7CFFB2' : '#9AE6FF'; const s = pm ? 6 : 4; c.fillRect(x0 + p.x / TS * k - s / 2, y0 + p.y / TS * k - s / 2, s, s); });   // v372 파티원 = 초록 큰 점
        map.buildings.forEach(b => { c.fillStyle = '#FFD27A'; c.fillRect(x0 + (b.door.x + 0.5) * k - 2, y0 + (b.door.y + 0.5) * k - 2, 4, 4); });
        c.font = '11px "Jua", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'top'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText('🗺 지도 (M)', x0 + mw, y0 + mh + 6); c.fillStyle = '#FFD23F'; c.fillText('🗺 지도 (M)', x0 + mw, y0 + mh + 6);
        const bl = Math.floor(now / 300) % 2; c.fillStyle = bl ? '#FFFFFF' : '#3DDC84'; c.fillRect(x0 + G.px / TS * k - 3, y0 + G.py / TS * k - 3, 6, 6); c.strokeStyle = '#0A0E24'; c.lineWidth = 1; c.strokeRect(x0 + G.px / TS * k - 3, y0 + G.py / TS * k - 3, 6, 6);
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.strokeRect(x0 + cam.x / TS * k, y0 + cam.y / TS * k, W / TS * k, H / TS * k);
      }
      function skillSlot(c, x, y, s, i, now) {
        const fu = i >= 4, id = fu ? S.fslots[i - 4] : S.slots[i], sk = skill(id);
        c.fillStyle = '#0A0E24'; rr(c, x - 1, y - 1, s + 2, s + 2, 7); c.fill(); c.fillStyle = fu ? '#2A1A48' : '#1A2148'; rr(c, x, y, s, s, 6); c.fill();
        if (sk) {
          c.save(); rr(c, x + 1, y + 1, s - 2, s - 2, 5); c.clip(); c.drawImage(Fx.icon(sk, 48), x + 1, y + 1, s - 2, s - 2);
          const cd = G.cds[id] || 0;
          if (cd > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(x + s / 2, y + s / 2); c.arc(x + s / 2, y + s / 2, s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / (sk.cd * cdK()))); c.closePath(); c.fill(); c.font = '15px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(cd >= 1 ? Math.ceil(cd) : cd.toFixed(1), x + s / 2, y + s / 2 + 1); }
          else if (G.ready && G.ready[id] > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,' + G.ready[id].toFixed(2) + ')'; c.fillRect(x, y, s, s); c.globalCompositeOperation = 'source-over'; }
          if (S.mp < sk.mp) { c.fillStyle = 'rgba(40,60,160,.6)'; c.fillRect(x, y, s, s); }
          c.restore();
        }
        if (sk) { c.lineWidth = 3; c.strokeStyle = MGR[mgG(id)].c; rr(c, x + 0.5, y + 0.5, s - 1, s - 1, 6); c.stroke(); }   // v361 등급 테두리
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, 15, 15, 4); c.fill(); c.font = '11px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fu ? '#E7A6FF' : '#FFD23F'; c.fillText(fu ? FKEY[i - 4] : String(i + 1), x + 4.5, y + 5);
        { const v = dVal(i); if (v != null) { const t = dTxt(v); c.font = '13px "Jua", sans-serif'; const w = Math.max(16, c.measureText(t).width + 7); c.fillStyle = '#0A0E24'; rr(c, x + s - w + 4, y - 5, w, 16, 5); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dCol(v); c.fillText(t, x + s - w / 2 + 4, y + 3.5); } }   // v361 스킬 창 강화 숫자
      }
      function potionSlot(c, x, y, s, kind, key) {
        const n = POT_T.reduce((a, t) => a + count(kind + t), 0);
        c.fillStyle = '#0A0E24'; rr(c, x - 1, y - 1, s + 2, s + 2, 7); c.fill(); c.fillStyle = '#1A2148'; rr(c, x, y, s, s, 6); c.fill();
        const best = POT_T.map(t => kind + t).find(i => count(i) > 0) || kind + '1';
        const im = potionImgs[best] || (potionImgs[best] = Object.assign(new Image(), { src: P.itemImg(best) }));
        if (im.complete) { c.globalAlpha = n ? 1 : 0.35; c.drawImage(im, x + 5, y + 4, 40, 40); c.globalAlpha = 1; }
        c.font = '12px "Jua", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(String(n), x + s - 3, y + s - 4); c.fillStyle = '#FFFFFF'; c.fillText(String(n), x + s - 3, y + s - 4);
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, 15, 15, 4); c.fill(); c.font = '11px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFD23F'; c.fillText(key, x + 4.5, y + 5);
      }
      const potionImgs = {};
      function toolSlot(c, x, y, s) {   // v229 B 도구 칸
        const id = S.tool || 'firework', n = count(id);
        c.fillStyle = '#0A0E24'; rr(c, x - 1, y - 1, s + 2, s + 2, 7); c.fill(); const bg = c.createLinearGradient(0, y, 0, y + s); bg.addColorStop(0, '#3A1E5E'); bg.addColorStop(1, '#1A2148'); c.fillStyle = bg; rr(c, x, y, s, s, 6); c.fill();
        const im = potionImgs[id] || (potionImgs[id] = Object.assign(new Image(), { src: P.itemImg(id) }));
        if (im.complete && im.naturalWidth) { c.globalAlpha = n ? 1 : 0.35; c.drawImage(im, x + 5, y + 4, 40, 40); c.globalAlpha = 1; }
        if ((G.toolCd || 0) > 0) { c.fillStyle = 'rgba(10,14,36,.55)'; rr(c, x, y, s, s, 6); c.fill(); }
        c.lineWidth = 2; c.strokeStyle = n ? '#FF8AD8' : '#5A4A7A'; rr(c, x, y, s, s, 6); c.stroke();
        c.font = '12px "Jua", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(String(n), x + s - 3, y + s - 4); c.fillStyle = '#FFFFFF'; c.fillText(String(n), x + s - 3, y + s - 4);
        c.fillStyle = '#0A0E24'; rr(c, x - 3, y - 3, 15, 15, 4); c.fill(); c.font = '11px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFD23F'; c.fillText('B', x + 4.5, y + 5);
      }
      // 휴대폰 버튼 (캔버스 좌표)
      const TB = { atk: { x: 880, y: 456, r: 48 }, s0: { x: 768, y: 482, r: 31 }, s1: { x: 778, y: 398, r: 31 }, s2: { x: 836, y: 346, r: 31 }, s3: { x: 914, y: 334, r: 31 }, f0: { x: 694, y: 420, r: 26 }, f1: { x: 712, y: 346, r: 26 }, f2: { x: 768, y: 290, r: 26 }, f3: { x: 842, y: 262, r: 26 }, hp: { x: 688, y: 500, r: 25 }, mp: { x: 636, y: 500, r: 25 }, rc: { x: 584, y: 500, r: 25 }, sp: { x: 532, y: 500, r: 22 }, ss: { x: 480, y: 500, r: 20 }, tl: { x: 426, y: 500, r: 23 } };   // v241 tl = 휴대폰 B 도구 버튼   // v215 ss = 마법 세팅 바꾸기   // v213 sp = 전설 펫 특수 능력   // v125 rc = 귀환
      const JX = () => SET.left ? W - 110 : 110;   // v351 왼손 모드면 조이스틱 자리를 오른쪽으로
      function drawTouch(c) {
        if (G.joy && G.joy.on) { c.globalAlpha = 0.3; c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(G.joy.cx, G.joy.cy, 62, 0, Math.PI * 2); c.fill(); c.globalAlpha = 0.85; const g = c.createRadialGradient(G.joy.cx + G.joy.vx * 50, G.joy.cy + G.joy.vy * 50, 4, G.joy.cx + G.joy.vx * 50, G.joy.cy + G.joy.vy * 50, 28); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#9AA8E0'); c.fillStyle = g; c.beginPath(); c.arc(G.joy.cx + G.joy.vx * 50, G.joy.cy + G.joy.vy * 50, 28, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
        else { c.globalAlpha = 0.35; c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(JX(), 436, 62, 0, Math.PI * 2); c.fill(); c.globalAlpha = 0.85; c.strokeStyle = '#FFFFFF'; c.lineWidth = 3; c.beginPath(); c.arc(JX(), 436, 62, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(JX(), 436, 24, 0, Math.PI * 2); c.fill(); c.stroke(); c.globalAlpha = 1; }   // v331 조이스틱 테두리 진하게 (밝은 맵에서도 보이게)
        Object.entries(TB).forEach(([k, b]) => {
          c.globalAlpha = G.btnDown[k] ? 0.95 : 0.8; c.fillStyle = '#0A0E24';   /* v331 0.62 → 0.8 */ c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
          if (k === 'atk') { const g = c.createRadialGradient(b.x, b.y - 10, 4, b.x, b.y, b.r); g.addColorStop(0, '#FFE45C'); g.addColorStop(1, '#C88A10'); c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r - 5, 0, Math.PI * 2); c.fill(); c.font = '18px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1D2340'; c.fillText('공격', b.x, b.y + 1); return; }
          if (k === 'tl') {   // v241 선생님 11/30 휴대폰 B 도구 버튼 (가방에서 고른 도구 · 컴퓨터 B 칸과 같음)
            const id = S.tool || 'firework', n = count(id), R2 = b.r - 3, im = potionImgs[id] || (potionImgs[id] = Object.assign(new Image(), { src: P.itemImg(id) }));
            c.fillStyle = '#3A1E5E'; c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.strokeStyle = n ? '#FF8AD8' : '#5A4A7A'; c.stroke();
            if (im.complete && im.naturalWidth) { const z = R2 * 1.5; c.globalAlpha = n ? 1 : 0.35; c.drawImage(im, b.x - z / 2, b.y - z / 2, z, z); c.globalAlpha = 1; }
            if ((G.toolCd || 0) > 0) { c.fillStyle = 'rgba(10,14,36,.55)'; c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.fill(); }
            const tx = String(n); c.font = '12px "Jua", sans-serif'; const tw = Math.max(16, c.measureText(tx).width + 8), bx = b.x + R2 * 0.6, by = b.y + R2 * 0.66;
            c.fillStyle = '#C0399A'; rr(c, bx - tw / 2, by - 8, tw, 16, 8); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(tx, bx, by + 1);
            c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(b.x - R2 * 0.72, b.y - R2 * 0.72, 8, 0, Math.PI * 2); c.fill(); c.font = '11px "Jua", sans-serif'; c.fillStyle = '#FFD23F'; c.fillText('B', b.x - R2 * 0.72, b.y - R2 * 0.72 + 1);
            return;
          }
          if (k === 'ss') {   // v215 휴대폰 마법 세팅 바꾸기
            c.fillStyle = '#4A30B0'; c.beginPath(); c.arc(b.x, b.y, b.r - 3, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.strokeStyle = '#B79CFF'; c.stroke();
            c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.font = '15px "Jua", sans-serif'; c.fillText(G.setCd > 0 ? String(Math.ceil(G.setCd)) : '⇄' + (S.setNo || 1), b.x, b.y + 1);
            return;
          }
          if (k === 'sp') {   // v213 휴대폰 특수 능력 버튼 (전설 펫을 데리고 다닐 때만)
            const P = petSp(); if (!P) { c.globalAlpha = 1; return; }
            const R2 = b.r - 3, im = img79(P.icon), left = petSpLeft(P.id);
            c.save(); c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.clip(); c.fillStyle = '#5A3A0E'; c.fillRect(b.x - R2, b.y - R2, R2 * 2, R2 * 2);
            if (im) { const h = R2 * 2.4, w = h * im.naturalWidth / im.naturalHeight; c.drawImage(im, b.x - w / 2, b.y + R2 - h + 6, w, h); }
            if (left > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, R2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / P.cd); c.closePath(); c.fill(); }
            c.restore(); c.lineWidth = 3; c.strokeStyle = '#FFD23F'; c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.stroke();
            if (left > 0) { c.font = '13px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(mmss(left), b.x, b.y); c.fillStyle = '#FFE45C'; c.fillText(mmss(left), b.x, b.y); }
            return;
          }
          if (k === 'rc') {   // v173 휴대폰 귀환 버튼: 컴퓨터 화면과 같은 Gemini 귀환 그림 (선생님 11/21)
            const left = recallLeft(), R2 = b.r - 4, ric = img79('ic_recall');
            c.save(); c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.clip(); c.fillStyle = '#1F4A3A'; c.fillRect(b.x - R2, b.y - R2, R2 * 2, R2 * 2);
            if (ric) c.drawImage(ric, b.x - R2, b.y - R2, R2 * 2, R2 * 2); else { c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText('🏠', b.x, b.y + 1); }
            if (left > 0) { c.fillStyle = 'rgba(10,14,36,.72)'; c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, R2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / RECALL_CD); c.closePath(); c.fill(); }
            c.restore();
            if (left > 0) { const t = left >= 60 ? Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') : String(Math.ceil(left)); c.font = '14px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#0A0E24'; c.strokeText(t, b.x, b.y + 1); c.fillStyle = '#FFFFFF'; c.fillText(t, b.x, b.y + 1); }
            return;
          }
          if (k === 'hp' || k === 'mp') {   // v173 휴대폰 물약 버튼: 물약 그림 + 오른쪽 아래 개수
            const n = POT_T.reduce((a, t) => a + count(k + t), 0), R2 = b.r - 4, best = POT_T.map(t => k + t).find(i => count(i) > 0) || k + '1';
            const im = potionImgs[best] || (potionImgs[best] = Object.assign(new Image(), { src: P.itemImg(best) }));
            c.fillStyle = '#1A2148'; c.beginPath(); c.arc(b.x, b.y, R2, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.strokeStyle = k === 'hp' ? '#FF4A3A' : '#3C78F0'; c.stroke();
            if (im.complete && im.naturalWidth) { const z = R2 * 1.5; c.globalAlpha = n ? 1 : 0.35; c.drawImage(im, b.x - z / 2, b.y - z / 2, z, z); c.globalAlpha = 1; }
            const tx = String(n); c.font = '13px "Jua", sans-serif'; const tw = Math.max(18, c.measureText(tx).width + 8), bx = b.x + R2 * 0.55, by = b.y + R2 * 0.62;
            c.fillStyle = k === 'hp' ? '#D2343A' : '#2F55D9'; rr(c, bx - tw / 2, by - 9, tw, 18, 9); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(tx, bx, by + 1);
            return;
          }
          const fu = k[0] === 'f', i = +k[1], sk = skill(fu ? S.fslots[i] : S.slots[i]);
          c.save(); c.beginPath(); c.arc(b.x, b.y, b.r - 4, 0, Math.PI * 2); c.clip();
          if (sk) { c.drawImage(Fx.icon(sk, 64), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); const cd = G.cds[sk.id] || 0; if (cd > 0) { c.fillStyle = 'rgba(10,14,36,.7)'; c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / (sk.cd * cdK()))); c.fill(); c.font = '14px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(cd.toFixed(1), b.x, b.y + 1); } }
          else { c.fillStyle = fu ? '#3A2470' : '#24306E'; c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); c.font = '17px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(fu ? FKEY[i] : String(i + 1), b.x, b.y + 1); }
          c.restore();
          c.lineWidth = sk ? 3.5 : 2.5; c.strokeStyle = sk ? MGR[mgG(sk.id)].c : fu ? '#C08BFF' : '#FFD23F'; c.globalAlpha = sk ? 1 : 0.8; c.beginPath(); c.arc(b.x, b.y, b.r - 3, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;   // v361 마법이 있으면 등급 색 테두리
          { const v = dVal(fu ? 4 + i : i); if (v != null) { const t = dTxt(v), rx = b.x + (b.r - 6) * 0.72, ry = b.y - (b.r - 6) * 0.72; c.font = '12px "Jua", sans-serif'; const w = Math.max(16, c.measureText(t).width + 6); c.fillStyle = '#0A0E24'; rr(c, rx - w / 2, ry - 8, w, 16, 6); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dCol(v); c.fillText(t, rx, ry + 1); } }   // v361 칸 숫자   // v331 마법 버튼 테두리 (기본 노랑 · 융합 보라)
          if (sk) { const lx = b.x - (b.r - 6) * 0.72, ly = b.y - (b.r - 6) * 0.72; c.fillStyle = '#0A0E24'; c.beginPath(); c.arc(lx, ly, 8, 0, Math.PI * 2); c.fill(); c.font = '11px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fu ? '#D9B8FF' : '#FFD23F'; c.fillText(fu ? FKEY[i] : String(i + 1), lx, ly + 1); }
        });
        c.globalAlpha = 1;
      }

      /* ---------- 고리 ---------- */
      function loop(t) {
        if (!alive) return;
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
        if (!S || !G.map) { if (loadingText) { ctx.fillStyle = '#0F1430'; ctx.fillRect(0, 0, W, H); const k = imgOk('key'); if (k) { ctx.globalAlpha = 0.6; ctx.drawImage(k, 0, 0, W, H); ctx.globalAlpha = 1; } ctx.font = '22px "Jua", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.fillText(loadingText, W / 2, H - 40); } return; }
        rankTick(dt);   // v245 계급 대전 찾기·소개
        hellWaitTick();   // v250
        if (G.dead && G.party && !document.hidden) ptTick(dt);   // v372 쓰러져 있어도 파티 소식은 주고받음
        if (G.hitstop > 0) G.hitstop -= dt;
        else if (!G.paused && !G.dead && !document.hidden && !G.rintro) { let ud = dt; if (G.slowmo > 0) { G.slowmo -= dt; ud = dt * HITFX.slowK; } update(ud); }   // v274 보스 마지막 한 방 슬로 모션
        draw(t); drawRankIntro(ctx);
      }

      /* ---------- 저장 ---------- */
      function markDirty(soon) { G.dirty = true; if (soon && G.srvT < (CFG.serverSaveSec || 60) - 8) G.srvT = (CFG.serverSaveSec || 60) - 8; }
      async function save(server, xok) {
        if (!S) return;
        if (G.xLock && !xok) server = false;   // v145 포인트 교환 중에는 서버 저장을 미룸 (서버가 바꾼 골드를 옛 값으로 덮지 않게)
        const at = G.room ? G.room.back : { x: G.px, y: G.py };   // 건물 안이면 그 건물 문 앞을 저장
        S.x = Math.round(at.x); S.y = Math.round(at.y); S.savedAt = Date.now();
        if (!G.trade) pruneGear(S);   // v60 판 장비·부서진 장비 정보 지우기 (거래 중에는 그대로)
        if (ST) S.fc = fightCard();   // v174 Skillcom Fight 가 읽는 대결 카드
        const copy = JSON.parse(JSON.stringify(S));
        if (G.duel) { copy.hp = G.duel.hp0; copy.mp = G.duel.mp0; }   // v143 결투 중 저장: HP·MP 는 결투 전 값
        const uidNow = (Hub.user && Hub.user.id) || null;
        if (uidNow !== G.loadUid) { G.saveT = 0; if (!G.uidWarn) { G.uidWarn = 1; say('⚠ 로그인 상태가 바뀌었어요. 내 계정 캐릭터를 다시 불러옵니다…', 6); } return false; }   // v203 손님으로 시작한 캐릭터를 계정에 저장하지 않음
        Store.setLocal(uidNow, copy); G.saveT = 0;
        if (server) { G.srvT = 0; G.dirty = false; return Store.push(copy); }
        return true;
      }
      async function submitRank(pd, force) {
        if (!Hub.user) return;
        const now = Date.now(); if (now - G.lastSubmit < 4000 && !pd && !force) return; G.lastSubmit = now;
        const sec = Math.min(86400, Math.round(S.play - G.playMark)); G.playMark = S.play;
        try { await Hub.submitScore({ game_id: GAME, score: rankScore(), duration_sec: Math.max(0, sec), result: null, points_delta: pd || 0, extra: { lv: S.lv, map: S.map, kills: S.kills, hell: S.hell ? hellTxt(S.hell) : null, reb: S.reb || 0, dps: Math.min(1e13, Math.round(S.dpsBest || 0)), king: S.kingAt ? 9e12 - S.kingAt : 0, ys: S.ysAt && !(Hub.isAdmin && Hub.isAdmin()) ? 9e12 - S.ysAt : 0, jj: S.jjAt && !(Hub.isAdmin && Hub.isAdmin()) ? 9e12 - S.jjAt : 0, kingT: S.kingBest ? SPD_K - S.kingBest : 0, ysT: S.ysBest ? SPD_K - S.ysBest : 0, jjT: S.jjBest ? SPD_K - S.jjBest : 0, dr: S.drAt && !(Hub.isAdmin && Hub.isAdmin()) ? 9e12 - S.drAt : 0, drT: S.drBest ? SPD_K - S.drBest : 0, bs: S.bsAt && !(Hub.isAdmin && Hub.isAdmin()) ? 9e12 - S.bsAt : 0, bsT: S.bsBest ? SPD_K - S.bsBest : 0, tg: S.tgEnd && !(Hub.isAdmin && Hub.isAdmin()) ? 9e12 - S.tgEnd : 0, tgT: S.tgBest && !(Hub.isAdmin && Hub.isAdmin()) ? SPD_K - S.tgBest : 0 } });   /* v328 요괴왕 먼저 깬 시각 · 최단 (관리자 빼고) */   /* v317 부산왜성 먼저 깬 시각 · 최단 */   /* v304 동래성 먼저 깬 시각 · 최단 기록 */   /* v279 jjT = 9e9 − 진주성 최단(ms) */   /* v256 kingT·ysT = 9e9 − 가장 빠른 보스 잡기(ms) */   /* v182 ys = 9조 − 이순신 던전을 처음 깬 시각 (관리자는 기록에서 뺌 — 선생님 시험이 '첫 공략자'가 되지 않게) */   /* v158 king = 9조 − 처음 이긴 시각 → 클수록 먼저 이김 (extraTop 이 큰 값 1위) */ loadRank(); } catch (e) { console.warn('[rpg] 랭킹 저장 실패', e.message); }   // v134 환생 횟수(reb)도 기록 (메인 카드 '환생 1위')
      }
      function bossReward() { const p = (CFG.points && CFG.points.boss) || 0; if (p) { submitRank(p); A.toast(`보스 처치! +${p}P`); } }
      async function loadRank() {
        const rk = $('#rgRank'), mine = $('#rgMine'); if (!rk) return;
        try {
          const rows = await Hub.leaderboard(GAME, 10); if (!rk.isConnected) return;
          rk.innerHTML = A.rankItems(rows, 'best_score', GAME); AV.paintAll(rk);
          mine.textContent = Hub.user ? `내 레벨 Lv.${S ? S.lv : '-'}${S && S.hell ? ` · 저승 ${hellTxt(S.hell)} 통과` : ''}` : '로그인하면 레벨이 랭킹에 올라가요.';
        } catch (e) { rk.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.</li>'; }
      }

      /* ================= 창 ================= */
      let pane = null, paneArg = null, tab = {};
      function openPanel(kind, arg) {
        if (G.duel && kind !== 'help') { say('결투 중에는 창을 열 수 없어요', 2); return; }   // v143
        pane = kind; paneArg = arg || null; G.keys = {}; G.btnDown = {}; G.joy = null;
        tab.trash = false; tab.trashAsk = null; tab.trashSel = []; tab.sellAsk = null; tab.sellAll = false; tab.ysPz = null;   // v68 창을 새로 열면 버리기·팔기 확인은 꺼짐
        G.paused = !(net && net.joined && kind !== 'help');   // 온라인이면 창을 열어도 세상은 계속 (다른 사람이 계속 움직임)
        if (kind === 'rank') { G.rkTop = null; rankTopLoad(); G.rkReq = false; rankLoad(); }   // v245
        if (kind === 'chan') { chList = null; loadChans(); clearInterval(srvTimer); srvTimer = setInterval(() => { if (pane === 'chan') loadChans(); else clearInterval(srvTimer); }, 4000); }
        if (kind === 'servers') { srvList = null; loadServers(); clearInterval(srvTimer); srvTimer = setInterval(() => { if (pane === 'servers') loadServers(); else clearInterval(srvTimer); }, 5000); }
        renderPanel(); panel.hidden = false;
        if (kind === 'party') ptFindSync();   // v372 파티 찾기 목록 듣기
      }
      function closePanel() {
        if (pane === 'dead') return;
        G.keyPick = null;   // v351
        if (pane === 'rkBoss') rkBossBack();
        if (pane === 'dgtier' && paneArg && paneArg.auto && !paneArg.picked) setTimeout(() => { if (G.map && G.map.M.hell && !G.dead) { enter('v9', 'door'); say('저승 10-5 는 저승문 창에서 다시 들어갈 수 있어요', 3.5); } }, 0);   // v360 저승 10-4 → 10-5 단계 창을 그냥 닫으면 저승 마을로   // v245 안 들어가면 문에서 한 발 물러남
        const wasDoor = ['potion', 'school', 'chief', 'castle'].includes(pane);
        if (pane === 'trade' && G.trade) { if (tradeLocked()) return; endTrade(true); say('거래를 취소했어요', 2); return; }
        if (pane === 'tradeIn' && paneArg) net.trade({ k: 'no', to: paneArg.cid });
        if (pane === 'duelIn' && paneArg) net.trade({ k: 'dno', to: paneArg.cid });   // v143 결투 거절
        if (pane === 'partyIn' && paneArg) net.trade({ k: 'pno', to: paneArg.cid });   // v372 파티 거절
        if (pane === 'partyApply' && paneArg && net) net.fSend({ t: 'deny', to: paneArg.cid, why: 'no' });
        const was = pane; pane = null; panel.hidden = true; G.paused = false;
        if (was === 'party') ptFindSync();
        if (was === 'help' && Hub.user && net && !net.joined && !G.srvAsked) { G.srvAsked = true; openPanel('servers'); return; }
        if (wasDoor && G.onDoor) { const b = G.onDoor; G.px = (b.door.x + 0.5) * TS; G.py = (b.door.y + 1.9) * TS; G.onDoor = null; }
        if (!S.help) { S.help = true; markDirty(); }
        try { screenEl.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }
      // v110 대화 창 얼굴: NPC 그림이 있으면 그림 위쪽(머리·어깨)을 64칸에 맞춤
      const faceC = {};
      function npcFace(d) {
        const im = d.img && img79(d.img); if (!im) return d.av ? npcPortrait(d.av) : '';
        if (faceC[d.img]) return faceC[d.img];
        const [cv, cx] = P.mk(64, 64), sw = im.naturalWidth, sh = Math.min(im.naturalHeight, Math.round(sw * 1.0)), side = Math.max(sw, sh) * 0.62;
        const sx = (sw - side) / 2, k = 64 / side; cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
        cx.drawImage(im, sx, 0, side, side, 0, 2, 64, 64);
        return (faceC[d.img] = cv.toDataURL());
      }
      const npcBox = () => { const a = paneArg; if (!a || !a.npc) return ''; const d = a.npc.def; return `<div class="rg-npc"><img src="${npcFace(d)}" alt=""><div><b style="color:${d.color}">${d.name}</b><p>“${a.hello}”</p></div></div>`; };
      /* v176 타이틀: 얻었는지 · 스탯 창 고르기 칸 · 이름 위 표시 */
      const TT = D.TITLES || [], ttBy = id => TT.find(t => t.id === id);
      const titleHave = id => id === 'reb10' ? (S.reb || 0) >= 10 : id === 'reb20' ? (S.reb || 0) >= 20 : id === 'king' ? !!S.kingAt : id === 'ys' ? !!S.ysAt : id === 'ys1' ? !!(Hub.user && G.ysFirst && G.ysFirst === Hub.user.id) : id === 'jj' ? !!S.jjAt : id === 'bs' ? !!S.bsAt : id === 'tg' ? !!S.tgEnd : id === 'tg1' ? !!(Hub.user && G.tgFirst && G.tgFirst === Hub.user.id) : id === 'jj1' ? !!(Hub.user && G.jjFirst && G.jjFirst === Hub.user.id) : id === 'king1' ? !!(Hub.user && G.kingFirst && G.kingFirst === Hub.user.id) : false;
      const myTitle = () => (S && S.title && titleHave(S.title) ? S.title : '');
      const titleBox = () => { const have = TT.filter(t => titleHave(t.id));
        return `<div class="rg-ttl"><label>🏅 타이틀 <select data-title${have.length ? '' : ' disabled'}><option value="">${have.length ? '보이지 않기' : '아직 없음'}</option>${have.map(t => `<option value="${t.id}"${myTitle() === t.id ? ' selected' : ''}>${t.name}</option>`).join('')}</select></label><small>${TT.map(t => `${titleHave(t.id) ? '✔' : '·'} ${t.name} — ${t.how}`).join('<br>')}</small></div>`; };
      function drawTitle(c, id, x, y) {   // 이름 위 작은 띠 (y = 이름 글자 밑줄 높이)
        const t = ttBy(id); if (!t) return y;
        c.font = '11px "Jua", "Malgun Gothic", sans-serif'; const w = c.measureText(t.name).width + 14, yy = y - 26;
        c.fillStyle = '#1D2340'; rr(c, x - w / 2, yy - 8, w, 16, 7); c.fill(); c.strokeStyle = t.color; c.lineWidth = 1.5; rr(c, x - w / 2, yy - 8, w, 16, 7); c.stroke();
        c.fillStyle = t.color; c.textBaseline = 'middle'; c.fillText(t.name, x, yy + 0.5); c.textBaseline = 'alphabetic'; c.lineWidth = 3; c.strokeStyle = '#1D2340';
        return yy - 10;
      }
      const rebBox = () => { const n = S.reb || 0, max = D.REBIRTH.max, ok = S.rebReady && n < max;   // v131 스탯 창 아바타 아래 환생 칸
        return `<div class="rg-reb"><span class="cnt">환생 <b>${n}</b> / ${max}</span><span class="cdc">⏱ 마법 쿨타임 <b>−${fmP(rebCd())}%</b></span><button type="button" class="rg-rebbtn" data-rg2="rebirth" ${ok ? '' : 'disabled'}>♻ 환생하기</button><small>${n >= max ? '환생을 모두 마쳤어요' : ok ? '지금 환생할 수 있어요!' : '저승 10-5 오도전륜대왕을 이기면 열려요'}</small></div>`; };
      function wmapHtml() {
        const M = G.map.M, cur = S.map, vis = new Set(S.visited || []);
        const cls = id => id === cur ? 'cur' : vis.has(id) ? 'vis' : '';
        const dungeon = (title, sub, rows, extra, hide) => {
          const all = rows.concat(extra || []), cols = Math.max(...all.map(r => r.pos[0])) + 1, nr = Math.max(...all.map(r => r.pos[1])) + 1;
          // v190 선생님 11/23: 보스·장수를 이긴 방은 큰 지도에 ✖ (이순신 던전의 숨은 칸도 이기면 보임)
          const kill = r => { const k = r.kind, d = r.data || {}; if (M.jj) return k === 'gen' ? !!(S.jjg && S.jjg[d.ji]) : k === 'shrine' ? !!(S.jjl && S.jjl[d.ji]) : false; if (M.sx) return SX.gods.includes(k) ? !!S.sasin[k] : k === 'all' ? !!S.sasinAll : k === 'king' ? !!S.kingAt : false;
            return k === 'gen' ? !!(S.ysp && S.ysp[d.yi]) : k === 'all' ? !!S.ysAll : k === 'boss' ? !!S.ysAt : false; };
          const show = all.filter(r => !(hide && hide(r)) || r.id === cur || kill(r));   // v172 이순신 던전: 장수·회합·본진 칸은 지도에 아예 안 그림 (지금 그 방에 있을 때만 📍 · v190 이긴 방은 ✖ 로 보임)
          return head(title, sub) + `<div class="rg-wm-grid${nr > 9 ? ' tall' : ''}" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${nr},minmax(${nr > 9 ? 30 : 44}px,auto))">${show.map(r => { const x = kill(r), hid = hide && hide(r) && !x; return `<div class="rg-wm-c ${cls(r.id)}${x ? ' kill' : ''}" style="grid-column:${r.pos[0] + 1};grid-row:${r.pos[1] + 1}"${x ? ` title="${r.kind === 'king' || r.kind === 'boss' ? '이긴 적 있음 (다시 도전할 수 있어요)' : '이긴 곳'}"` : ''}>${r.id === cur ? '📍' + (hid ? '' : '<br>') : ''}${hid ? '' : r.name}</div>`; }).join('')}</div>`
            + '<p class="sub" style="margin-top:8px"><span class="rg-wm-key cur">📍 지금 있는 곳</span> <span class="rg-wm-key vis">가 본 곳</span> <span class="rg-wm-key">아직 안 가 본 곳</span> <span class="rg-wm-key kill">보스·장수를 이긴 곳</span></p>';
        };
        if (M.sx && D.SASIN) return dungeon('🗺 광개토대왕 던전', '이 던전 안의 지도예요', D.SASIN.rows);
        if (M.jj && D.JJ) return dungeon('🗺 진주성 던전', '가운데 촉석루 앞 마당에서 세 갈래 (북 김시민 · 서 황진 · 동 논개) · 왜장을 이기면 사당이 열려요 · 등불 셋 = 블랙홀', D.JJ.rows.filter(r => r.kind !== 'boss'), [{ id: 'v6', name: '진주', pos: D.JJ.top }]);
        if (M.ys && D.YS) return dungeon('🗺 이순신 장군님 던전', '어귀에서 한 바퀴 돌며 왜장 아홉을 만나요 (한산 → 명량 → 노량) · 가운데 길 = 벽화 → 회합 → 본진', D.YS.rows, [{ id: 'v7', name: '통영', pos: [D.YS.top[0], D.YS.top[1]] }]);   // v190 고리 길: 장수 칸도 처음부터 보임 (선생님 11/23 '지도가 너무 복잡하다')
        const rowsH = D.REGIONS.map((R, ri) => { const v = 'v' + (ri + 1); let s = `<div class="rg-wm-row"><span class="rg-wm-v ${cls(v)}">${ri + 1}. ${R.name}${R.castle ? ' 🏯' : ''}</span>`;
          for (let k2 = 0; k2 < 10; k2++) { const n = ri * 10 + k2 + 1, id = 'f' + n; s += `<span class="rg-wm-f ${cls(id)}" title="${R.fields[k2]}">${id === cur ? '📍' : n}</span>`; }
          return s + '</div>'; }).join('');
        const where = M.hell ? '지금은 저승에 있어요 · ' : M.custom ? '지금은 특별 지역에 있어요 · ' : '';
        return head('🗺 지도', where + '마을과 사냥터가 한 줄로 이어져 있어요 (마을 → 사냥터 10곳 → 다음 마을)') + `<div class="rg-wm-list">${rowsH}</div>`
          + '<p class="sub" style="margin-top:8px"><span class="rg-wm-key cur">📍 지금 있는 곳</span> <span class="rg-wm-key vis">가 본 곳</span> <span class="rg-wm-key">아직 안 가 본 곳</span></p>';
      }
      const setTxt = k => (k === 'hpAuto' || k === 'mpAuto') ? (SET[k] ? SET[k] + '% 아래' : '끔') : SET[k] + '%';   // v351
      const head = (t, sub) => `<h3>${t}<button type="button" class="x" data-x>닫기 (Esc)</button></h3>${sub ? `<p class="sub">${sub}</p>` : ''}`;
      /* v149 펫 창 HTML */
      const petCard = (id, extra, cls) => { const P = PETBY[id], g = PG[P.g], url = petUrl(id); return `<div class="rg-pcard ${cls || ''}" style="--c:${g.color}">${url ? `<img src="${url}" alt="${P.name}">` : '<span class="q">?</span>'}<b>${P.name}</b><small style="color:${g.color}">${g.name}</small>${extra || ''}</div>`; };
      function petShopHtml() {
        const R = petRates(), ok = S.gold >= D.PET.price, r = tab.petRes;
        let h = `<div class="rg-petshop"><div class="rg-pethead"><b>🐾 이장님의 펫 뽑기</b><span>한 번 <b class="rg-gold">${fmtN(D.PET.price)} G</b> · 가진 골드 <b class="rg-gold">${fmtN(S.gold)} G</b></span></div>`;
        h += `<div class="rg-petrates">${R.map(x => `<div class="${x.on ? '' : 'lock'}" style="--c:${x.g.color}"><b>${x.g.name}</b><span>${x.on ? x.p.toFixed(1) + '%' : '🔒'}</span><small>올스탯 +${x.g.stat}</small>${x.on ? '' : `<em>${x.g.lockTxt}</em>`}</div>`).join('')}</div>`;
        if (R.some(x => !x.on)) {   /* v151 선생님 11/15: 영웅·전설 얻는 법을 뽑기 창에 크게 알림 */
          const hero = PG.find(x => x.lock === 'hero'), leg = PG.find(x => x.lock === 'legend'), soon = D.SASIN && !D.SASIN.on;
          h += `<div class="rg-petlock" style="margin:8px 0;padding:9px 12px;border-radius:10px;background:#1D2340;border:2px solid #D8A8FF;line-height:1.55">`
            + `<b style="color:#FFE45C">🔒 영웅·전설 펫은 보스를 이겨야 뽑기에 나와요</b><br>`
            + (petOpenOf(hero) ? '' : `<span style="color:${hero.color}">🐉 영웅</span> <span style="color:#FFFFFF">청룡·주작·백호·현무 — 숨은 「광개토대왕 던전」에서 <b style="color:${hero.color}">사방신 넷을 모두 이기면</b> 열려요</span><br>`)
            + (petOpenOf(leg) ? '' : `<span style="color:${leg.color}">👑 전설</span> <span style="color:#FFFFFF">광개토대왕 — 광개토대왕 던전 가장 깊은 곳에서 <b style="color:${leg.color}">광개토대왕을 이기면</b> 열려요</span><br>`)
            + `<small style="color:#9AE6FF">${soon ? '광개토대왕 던전은 곧 열려요! (환생한 사람만 들어갈 수 있어요)' : '환생한 사람만 들어갈 수 있는 숨은 입구를 찾아보세요'}</small></div>`;
        }
        { const yl = D.PETS.filter(p => p.plock && !plockOk(p.plock));   // v182 거북선·이순신 펫 잠김 안내
          if (yl.length) h += `<div class="rg-petlock" style="margin:8px 0;padding:9px 12px;border-radius:10px;background:#1D2340;border:2px solid #9AE6FF;line-height:1.55"><b style="color:#9AE6FF">🔒 아직 잠긴 펫 (보스를 이기면 열려요)</b><br>${yl.map(p => `<span style="color:${PG[p.g].color}">${p.g === 4 ? '👑' : '⭐'} ${p.name}(${PG[p.g].name})</span> <span style="color:#FFFFFF">— ${p.lockTxt}${p.plock === 'gift' ? '' : ' 뽑기에 나와요'}</span>`).join('<br>')}</div>`; }
        h += `<div class="rg-srvact" style="justify-content:center"><button type="button" class="go rg-petgo" data-petdraw ${ok ? '' : 'disabled'}>${ok ? `🎁 펫 뽑기 · ${fmtN(D.PET.price)} G` : `골드가 모자라요 (${fmtN(D.PET.price)} G 필요)`}</button></div>`;
        if (r) { const P = PETBY[r.id], g = PG[P.g]; h += `<div class="rg-petres g${P.g}" style="--c:${g.color}" data-age="${Math.round(performance.now() - r.t)}">${petCard(r.id, `<em>올스탯 +${g.stat}${r.soul ? ` · 이미 +${D.PET.max} 이라서 <b style="color:${g.color}">${g.name} 영혼석</b> 1개로 바뀌었어요 (펫 창 P → 영혼석)` : r.dup ? ' · 같은 펫이 있어서 펫 창(P)에서 강화할 수 있어요' : ''}</em>`, 'flip')}</div>`; }
        h += `<p class="sub" style="text-align:center">뽑은 펫은 모두 스탯에 더해져요 (지금 올스탯 <b>+${petBonus(S)}</b>) · 펫 창(P)에서 데리고 다닐 펫을 골라요</p></div>`;
        return h;
      }
      function petSoulHtml() {   // v312 펫 영혼석 · 선택 상자
        let h = `<p class="sub" style="text-align:center;margin:4px 0 8px;color:#FFFFFF">+${D.PET.max}(최고 강화) 펫과 같은 펫을 더 얻으면 그 등급 <b style="color:#FFE45C">영혼석</b> 1개로 바뀌어요 · 영혼석 <b style="color:#FFE45C">${D.PET.soul}개</b>가 모이면 그 등급 <b style="color:#FFE45C">선택 상자</b> 🎁 (원하는 펫 1마리) · 거래는 안 돼요</p>`;
        const g = tab.petBoxG;
        if (g != null && S.petBox[g] > 0) {
          const G0 = PG[g], list = petBoxList(g);
          h += `<section class="rg-anvil rg-petenh" style="margin:0 0 10px"><p class="rg-forgeh" style="color:${G0.color}">🎁 ${G0.name} 선택 상자 — 갖고 싶은 펫 1마리를 골라요 (+0 으로 받아요)</p>`;
          h += list.length ? `<div class="rg-pgrid">${list.map(p => { const own = S.pets.filter(q => q.id === p.id), be = own.reduce((a, q) => Math.max(a, q.en), -1);
            return petCard(p.id, `<em>${own.length ? `가진 것 ${own.length}마리 · 최고 +${be}` : '아직 없음'}</em><span class="btns"><button type="button" class="rg-mini on" data-petpick="${g}:${p.id}">이 펫 받기</button></span>`); }).join('')}</div>`
            : `<div class="rg-fuse">이 등급 펫은 모두 +${D.PET.max} 이에요. 고를 수 있는 펫이 생기면(새 펫이 열리면) 열 수 있어요.</div>`;
          h += `<div class="rg-srvact" style="justify-content:center"><button type="button" class="rg-mini ghost" data-petbox="">닫기</button></div></section>`;
        }
        const r = tab.petBoxRes; if (r) h += `<div class="rg-petres g${PETBY[r.id].g}" style="--c:${PG[PETBY[r.id].g].color}" data-age="${Math.round(performance.now() - r.t)}">${petCard(r.id, '<em>선택 상자에서 받았어요! 펫 창 「내 펫」에서 강화할 수 있어요</em>', 'flip')}</div>`;
        h += `<div class="rg-soulgrid">${PG.map((g, i) => { const n = S.petSoul[i], b = S.petBox[i];
          return `<div class="rg-soul" style="--c:${g.color}"><b style="color:${g.color}">💠 ${g.name} 영혼석</b><div class="bar"><i style="width:${Math.round(n / D.PET.soul * 100)}%"></i></div><span>${n} / ${D.PET.soul}</span>`
            + `<button type="button" class="rg-mini${b ? ' on' : ''}" data-petbox="${i}" ${b ? '' : 'disabled'}>🎁 선택 상자 ${b}개${b ? ' · 열기' : ''}</button></div>`; }).join('')}</div>`;
        return h;
      }
      function petPaneHtml() {
        const t = tab.pet || 'my', pb = petBonus(S);
        let h = head('🐾 펫', `${S.pets.length}마리 · 가진 펫 모두 더해서 올스탯 <b>+${pb}</b> (힘·민첩·지혜·체력·저항) · 데리고 다니는 펫 1마리 · 이장 댁에서 뽑기`) + tabs('pet', [['my', '내 펫'], ['soul', '💠 영혼석' + (S.petBox.some(x => x > 0) ? ' 🎁' : '')], ['book', '도감']]);
        if (t === 'soul') return h + petSoulHtml();
        if (t === 'book') {
          PG.forEach((g, gi) => {
            const on = petOpenOf(g), list = D.PETS.filter(p => p.g === gi);
            h += `<div class="rg-region" style="--c:${g.color}"><b style="color:${g.color}">${g.name} · 올스탯 +${g.stat}${on ? '' : ' · 🔒 ' + g.lockTxt}</b><div class="rg-pgrid">${list.map(p => { const n = S.pets.filter(q => q.id === p.id).length; return petCard(p.id, `<em>${n ? n + '마리' : '없음'}</em>`, n ? '' : 'none'); }).join('')}</div></div>`;
          });
          return h;
        }
        if (!S.pets.length) return h + '<div class="rg-fuse"><p style="margin:0">아직 펫이 없어요. 마을 <b>이장 댁</b>에서 이장님께 펫을 뽑아 보세요! (한 번 1만 G)</p></div>';
        const sel = S.pets.find(p => p.u === tab.petSel);
        if (sel) {
          const P = PETBY[sel.id], g = PG[P.g], en = sel.en, full = en >= D.PET.max, mats = S.pets.filter(p => p.id === sel.id && p.u !== sel.u), rate = full ? 0 : D.PET.rate[en], keep = full ? 1 : D.PET.keep(en);
          const v0 = petVal(sel), v1 = g.stat * (1 + D.PET.per * (en + 1));
          h += `<section class="rg-anvil rg-petenh"><p class="rg-forgeh">✨ 펫 강화 — 같은 펫 1마리를 재료로 (골드 안 씀 · 부서지지 않음)</p><div class="big">${petCard(sel.id, `<em>+${en} · 올스탯 +${Math.round(v0 * 10) / 10}${full ? '' : ` → <b class="up">+${Math.round(v1 * 10) / 10}</b>`}</em>`)}<div class="grow"><b>재료: 같은 「${P.name}」 ${mats.length}마리 있음</b><small>${full ? '+10 최고 강화!' : `성공 ${rate}% · 실패하면 ${keep >= 1 ? '그대로' : `그대로 ${Math.round(keep * 100)}% · 한 단계 내려감 ${Math.round((1 - keep) * 100)}%`}`}</small></div></div>`;
          h += `<div class="ladder">${D.PET.rate.slice(0, D.PET.max).map((r, i) => `<span class="${i < en ? 'done' : i === en ? 'next' : ''}" title="+${i + 1} 성공 ${r}%">+${i + 1}<br>${r}%</span>`).join('')}</div>`;   /* v209 장비는 +20, 펫은 +10 */
          h += `<div class="rg-srvact" style="justify-content:center"><button type="button" class="go" data-petenh="${sel.u}" ${!full && mats.length ? '' : 'disabled'}>${full ? '최고 강화' : mats.length ? `✨ 강화하기 · 성공 ${rate}%` : '같은 펫이 한 마리 더 필요해요'}</button><button type="button" class="rg-mini ghost" data-petsel="">닫기</button></div>`;
          const R2 = tab.petEnhRes;
          if (R2) h += `<div class="rg-res ${R2.ok ? 'ok' : R2.keep ? 'down' : 'bad'}"><div><div class="ham">${R2.ok ? '★' : R2.keep ? '=' : '▼'}</div><b>${R2.ok ? `강화 성공! +${R2.en}` : R2.keep ? `강화 실패… 그대로 +${R2.en}` : `강화 실패… +${R2.en} 로 내려감`}</b><small>${PETBY[R2.id].name}${R2.soul ? ` · 남은 같은 펫 ${R2.soul}마리는 영혼석이 됐어요` : ''}</small><button type="button" class="rg-mini x2" data-petok>확인</button></div></div>`;
          h += '</section>';
        }
        const best = {}; S.pets.forEach(p => { const b = best[p.id]; if (!b || p.en > b.en || (p.en === b.en && p.u === S.petOn)) best[p.id] = p; });   // 같은 펫은 한 장(가장 강화된 것) · 나머지는 강화 재료
        const list = Object.values(best).sort((a, b) => PETBY[b.id].g - PETBY[a.id].g || b.en - a.en || (a.id < b.id ? -1 : 1));
        h += `<p class="sub" style="text-align:center;margin:2px 0 6px">데리고 다니는 펫을 바꾸면 <b>10분 뒤에</b> 다시 바꿀 수 있어요${petSwapLeft() > 0 ? ` · 남은 시간 <b>${mmss(petSwapLeft())}</b>` : ''} · 영웅·전설 펫은 <b>T</b> 로 특수 능력</p>`;
        h += `<div class="rg-pgrid">${list.map(p => { const P = PETBY[p.id], same = S.pets.filter(q => q.id === p.id), on = same.some(q => q.u === S.petOn), dup = same.length > 1;
          return petCard(p.id, `<em>${p.en ? '+' + p.en + ' · ' : ''}올스탯 +${Math.round(petVal(p) * 10) / 10}${dup ? ` · ${same.length}마리` : ''}</em><span class="btns"><button type="button" class="rg-mini${on ? ' on' : ''}" data-peton="${on ? '' : p.u}"${!on && petSwapLeft() > 0 ? ' disabled' : ''}>${on ? '함께 다니는 중' : petSwapLeft() > 0 ? '⏳ ' + mmss(petSwapLeft()) : '데리고 다니기'}</button><button type="button" class="rg-mini ghost" data-petsel="${p.u}" ${dup && p.en < D.PET.max ? '' : 'disabled'}>강화</button></span>`, on ? 'on' : ''); }).join('')}</div>`;
        return h;
      }
      const tabs = (key, list) => `<div class="rg-tabs">${list.map(([k, n]) => `<button type="button" data-tab="${key}:${k}" aria-pressed="${(tab[key] || list[0][0]) === k}">${n}</button>`).join('')}</div>`;
      const edefTxt = () => { const v = Object.values(ST.edefs), lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? lo + '%' : lo + '%+'; };
      /* v162 선생님 11/17: 장비를 누르면 옵션 위에 간단한 설명 (따로 적은 desc 가 있으면 그것 — 왕을 죽인 검·광개토대왕의 반지) */
      const BLURB = { sword: '가까이에서 베는 검이에요. 공격을 크게 올려 줘요.', staff: '마력을 모아 주는 지팡이예요. 공격과 마력을 함께 올려 마법이 세져요.',
        helmet: '머리를 지키는 투구예요. 방어와 체력을 올려 줘요.', armor: '몸을 지키는 갑옷이에요. 방어와 체력을 가장 많이 올려 줘요.',
        boots: '발을 지키는 신발이에요. 방어와 이동 속도를 올려 줘요.', ring: '손에 끼는 반지예요. 마나와 마력을 올려 줘요.' };
      function itemBlurb(it) {
        const B = ITEMS[it.base] || it, d0 = it.desc || B.desc, SW = D.STAT.sword;
        const sw = it.slot === 'weapon' && (it.look || B.look) === 'sword' ? ` 검을 끼면: 공격의 ${Math.round(SW.magK * 100)}%가 마력에도 더해져요 · 마법 쿨타임 −${Math.round(SW.cdCut * 100)}% · 받는 피해 −${Math.round(SW.dmgCut * 100)}%` : '';   // v237
        if (d0) return ((it.kingSword || B.kingSword) && inKingRoom() ? (it.descKing || B.descKing || d0) : d0) + sw;
        const k = it.slot === 'weapon' ? (B.look === 'staff' ? 'staff' : 'sword') : it.slot;
        const g = B.legend ? ' 전설 단계 — 아주 드물게 얻는 최고 장비예요.' : B.rare ? ' 정예 — 같은 단계 보통 장비보다 강해요.' : '';
        return (BLURB[k] || '') + g + sw;
      }
      const optList = it => {   // v252 전설(세트): ①②③ 세트 효과(2·3·5개 · 켜지면 녹색) + ④ 무작위 옵션(v260 언제나 플러스)
        const sk = setOf(it), SS = sk && D.SETS[sk];
        let pre = '';
        if (SS) { const n = ((ST && ST.setN) || {})[sk] || 0; pre = `<div class="rg-setbox"><b style="color:${SS.color}">${SS.name} 세트 (${n}/5)</b><span class="rg-setdots" style="--sc:${SS.color}">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span></div><ul class="rg-opts rg-setopts">${SS.fx.map((f, i) => `<li class="${n >= f.n ? 'son' : 'soff'}">${n >= f.n ? '✔ ' : ''}${'①②③'[i]} [${f.n}세트] ${f.txt}</li>`).join('')}</ul>`; }
        return pre + (it && it.op && it.op.length ? `<ul class="rg-opts">${it.op.map(o => `<li class="${o[1] > 0 ? 'pos' : 'neg'}">${SS ? '④ ' : ''}${optTxt(o)}</li>`).join('')}</ul>` : '');
      };
      const stOf = it => Object.entries(it.st || {}).map(([k, v]) => ({ atk: '공격', mag: '마력', def: '방어', hp: '체력', mp: '마나', spd: '속도%' }[k] + ' +' + v)).join(' · ');
      // v221 마법 목록을 레벨 높은 것부터 (선생님 11/27 · 같은 레벨이면 기본 마법 먼저 → 이름 순) · 저장된 S.skills 순서는 그대로
      const byLv = ids => ids.slice().sort((a, b) => { const A = skill(a), B = skill(b); return (B.lv - A.lv) || ((A.fusion ? 1 : 0) - (B.fusion ? 1 : 0)) || String(A.name).localeCompare(String(B.name), 'ko'); });
      /* ---------- v264 장비 도감 (선생님 12/1 '어떤 장비가 있고 기본 능력이 무엇이며 어떤 옵션이 있는지 · 전설(세트·특별·일반)도 다') ----------
       *  자료는 모두 data.js 에서 그대로 읽음 (ITEMS · TIER · OPTS · SETS) → 장비를 새로 넣으면 도감에도 저절로 나옴 */
      const DEX_PART = [['sw', '검'], ['st', '지팡이'], ['hm', '투구'], ['ar', '갑옷'], ['bt', '신발'], ['rg', '반지']];
      const DEX_ST = { atk: '공격', mag: '마력', def: '방어', hp: '체력', mp: '마나', spd: '이동 속도 %' };
      const dexOwned = () => { const o = {}; Object.values(S.gear || {}).forEach(g => { if (g && g.b) o[g.b] = 1; }); return o; };
      const dexSt = B => Object.entries(B.st || {}).map(([k, v]) => `<span class="st">${DEX_ST[k] || k} <b>+${v}</b></span>`).join('');
      const dexCard = (id, own, extra, sty) => { const B = ITEMS[id]; if (!B) return ''; return `<div class="rg-dexc${own[id] ? ' own' : ''}" style="${sty || ''}"><img src="${P.itemImg(id)}" alt=""><div class="tx"><b class="nm">${own[id] ? '<i class="ok">✔</i>' : ''}${B.name}</b><small class="dlv">착용 Lv.${B.req} · ${SLOT_NAME_K[B.slot] || ''}</small><div class="sts">${dexSt(B)}</div>${extra || ''}</div></div>`; };
      const SLOT_NAME_K = D.SLOT_NAME || { weapon: '무기', helmet: '투구', armor: '갑옷', boots: '신발', ring: '장신구' };
      const dexOpt = (q, v) => OPTS[q] ? (OPTS[q].txt ? OPTS[q].txt(v) : `${OPTS[q].name} +${v}%`) : q;
      function dexHtml(t) {
        const own = dexOwned(), TIER = D.TIER;
        if (t === 'nor') {
          const ti = clamp(+(tab.dexT || 0), 0, 8), T = TIER[ti], R = (D.REGIONS || [])[ti], cap = Math.round((0.25 + 0.75 * ti / 9) * 100);
          let h = `<div class="rg-dexchips">${TIER.slice(0, 9).map((x, i) => `<button type="button" data-dext="${i}" aria-pressed="${i === ti}" style="--tc:${x.color}">${i + 1}. ${x.name}</button>`).join('')}</div>`;
          h += `<p class="rg-dexnote"><b style="color:${T.color === '#F3F6FF' ? '#9AE6FF' : T.color}">${ti + 1}단계 「${T.name}」</b> — ${R ? `<b>${R.name}</b> 지역 사냥터` : '그 지역 사냥터'}에서 떨어져요 · 정예 장비는 같은 단계에서 더 강해요 · 이 단계 옵션은 최대치의 <b>${cap}%</b>까지</p>`;
          ['', 'r'].forEach(rr => {
            h += `<h4 class="rg-dexh">${rr ? '⭐ 정예' : '보통'}</h4><div class="rg-dexg">` + DEX_PART.map(([k]) => dexCard(k + (ti + 1) + rr, own, '', `--c:${T.color}`)).join('') + `</div>`;
          });
          // v266 선생님 12/1: 왕을 죽인 검(숨은 장비)은 도감에서 뺌
          h += `<div class="rg-dexrule"><b>일반 장비 옵션 규칙</b><ul><li>옵션 개수: 1개 45% · 2개 35% · 3개 15% · 4개 5% (정예 +1개 · 보스가 떨어뜨리면 +1개 · 최대 4개)</li><li>개수에 따라 등급: 1개 <b style="color:#FFFFFF">일반</b> · 2개 <b style="color:#9AF0B0">고급</b> · 3개 <b style="color:#7FC8FF">희귀</b> · 4개 <b style="color:#D8A8FF">영웅</b></li><li>첫 옵션은 언제나 <b class="pos">플러스</b> · 나머지는 35% 확률로 <b class="neg">마이너스</b></li><li>기본 능력은 떨어질 때마다 <b>−5% ~ +5%</b> 조금씩 달라요 · 강화 1번마다 기본 능력 <b>+10%</b> (최대 +20 = 3배)</li></ul></div>`;
          return h;
        }
        if (t === 'leg') {
          const T = TIER[9];
          let h = `<p class="rg-dexnote"><b style="color:#FFD23F">전설(기본)</b> — Lv.100 · 마지막 보스와 마지막 사냥터에서 아주 드물게 떨어져요 · 일반 장비보다 기본 능력 ×1.18</p><div class="rg-dexg">` + DEX_PART.map(([k]) => dexCard(k + '10', own, '', `--c:${T.color}`)).join('') + `</div>`;
          h += `<div class="rg-dexrule"><b>전설(기본) 옵션</b><ul><li>옵션은 언제나 <b>4개</b> · 값은 최대치까지 (100%)</li><li>첫 옵션은 언제나 <b class="pos">플러스</b> · 나머지는 35% 확률로 <b class="neg">마이너스</b></li><li>거래할 수 있어요</li></ul></div>`;
          return h;
        }
        if (t === 'sp') {
          const SP = Object.values(ITEMS).filter(B => B.special && B.slot && !B.base);
          let h = `<p class="rg-dexnote"><b style="color:#FF8A3D">전설(특별)</b> — 던전 마지막 보스만 떨어뜨려요 · 전설(기본)의 <b>1.2배</b> 기본 능력 + 강한 고정 옵션 · 거래 안 됨 (팔기만) · 세트로는 세지 않아요</p><div class="rg-dexg wide">`;
          h += SP.map(B => { const fx = Object.entries(B.fixOpt || {}).map(([q, v]) => `<li class="pos">① ${dexOpt(q, v)} <small>(고정)</small></li>`).join(''); const gd = (B.goodOpts || []).map(q => OPTS[q] ? OPTS[q].name : q).join(' · ');
            return dexCard(B.id, own, `<p class="ds">${B.desc || ''}</p><ul class="rg-opts">${fx}<li class="pos">② 좋은 옵션 1개 <b>최대치</b> <small>(${gd} 중)</small></li><li>③④ 무작위 옵션 2개 <small>(마이너스도 나올 수 있어요)</small></li></ul>`, '--c:#FF8A3D'); }).join('');
          return h + `</div>`;
        }
        if (t === 'set') {
          let h = `<p class="rg-dexnote"><b style="color:#3DE0D0">전설(세트)</b> — 던전 마지막 보스가 <b>30%</b> 확률로 6부위 중 하나 · 기본 능력은 전설(기본)과 같아요 · 같은 세트를 2·3·5개 끼면 ①②③ 효과가 켜져요 (세트마다 한 번만) · ④ 무작위 옵션 1개는 언제나 플러스 · 계급 대전·결투에서는 효과 절반 · 거래 안 됨</p>`;
          Object.values(D.SETS).forEach(SS => {
            const n = ((ST && ST.setN) || {})[SS.id] || 0, ids = Object.values(ITEMS).filter(B => B.set === SS.id && B.slot && !B.base).map(B => B.id);
            h += `<div class="rg-dexset" style="--sc:${SS.color}"><div class="top"><b>${SS.name} 세트</b><small>${SS.boss} · ${Math.round(SS.drop * 100)}% · 지금 낀 것 ${n}/5</small></div><ul class="rg-opts">${SS.fx.map((f, i) => `<li class="${n >= f.n ? 'pos' : 'off'}">${'①②③'[i]} ${f.n}개: ${f.txt}</li>`).join('')}<li class="pos">④ 무작위 옵션 1개 (언제나 플러스)</li></ul><div class="parts">${ids.map(id => `<span class="pt${own[id] ? ' own' : ''}" title="${ITEMS[id].name}"><img src="${P.itemImg(id)}" alt=""><small>${own[id] ? '✔ ' : ''}${ITEMS[id].name.replace(SS.name + ' ', '')}</small></span>`).join('')}</div></div>`;
          });
          return h;
        }
        // 옵션 목록
        const rows = Object.entries(OPTS).filter(([q, O]) => !O.special).map(([q, O]) => `<tr><td class="nm">${O.name}</td>${[0, 3, 6, 8, 9].map(ti => `<td>${r1(O.max * (0.25 + 0.75 * ti / 9))}%</td>`).join('')}</tr>`).join('');
        return `<p class="rg-dexnote">장비에 붙을 수 있는 옵션이에요. 단계가 높을수록 더 큰 값이 붙어요 (표의 값 = 그 단계에서 나올 수 있는 <b>가장 큰 값</b>, 실제로는 그 값의 20~100%).</p>
          <table class="rg-dext"><thead><tr><th>옵션</th><th>1단계<br><small>가죽</small></th><th>4단계<br><small>철</small></th><th>7단계<br><small>자수정</small></th><th>9단계<br><small>불꽃 용</small></th><th>전설</th></tr></thead><tbody>${rows}</tbody></table>
          <div class="rg-dexrule"><b>특별한 옵션</b><ul>${Object.values(OPTS).filter(O => O.special).map(O => `<li><b>${O.name}</b> — ${O.txt ? O.txt(2) : ''} <small>(진주성의 무한 갑옷에만)</small></li>`).join('')}<li>고정 옵션은 보통 최대치를 넘을 수 있어요 (광개토대왕의 반지: 모든 속성 방어 +15%)</li></ul></div>`;
      }
      function renderPanel() {
        const k = pane; let h = '';
        if (k === 'inv') {   // v41 가방 창: 왼쪽 = 내 캐릭터 + 장비 칸 5개 + 능력치 · 오른쪽 = 가방 40칸 + 고른 물건 자세히
          const f = tab.invF || 'all', sel = tab.invSel || null;
          h = head('가방 · 장비', `<span class="rg-gold">${fmtN(S.gold)} G</span> · 가방 <b>${S.inv.length}</b>/${bagMax()}칸${(S.bagUp || 0) < D.BAG.max ? ' · 약방에서 늘릴 수 있어요' : ''}`);
          const av = Hub.user ? Hub.user.avatar : AV.normalize({}), fig = avatarSprite(av, S.eq, S.hide, 0).toDataURL();
          const soft = c => /^#(F|E)[0-9A-F](F|E)[0-9A-F](F|E)[0-9A-F]$/i.test(c) ? '#8FD3FF' : c;   // v242 흰색에 가까운 테두리·빛 → 하늘색 (선생님 '하얀 부분이 많다')
          const tierStyle = it => it && it.slot ? (legKind(it) === 'set' ? '--c:#3DE0D0;--g:#7FF5E6' : legKind(it) === 'sp' ? '--c:#FF8A3D;--g:#FFB070' : `--c:${soft(D.TIER[it.tier].color)};--g:${soft(D.TIER[it.tier].gem)}`) : '--c:#5A64A0;--g:#8FD3FF';   // v252 세트 청록 · 특별 주황
          const slotBtn = sl => { const id = S.eq[sl], it = ITEMS[id]; return `<button type="button" class="rg-eqs${sel === 'eq:' + sl ? ' sel' : ''}${it && it.rare ? ' rare' : ''}${it ? '' : ' empty'}" data-pick="eq:${sl}" style="grid-area:${sl};${tierStyle(it)}">${it ? `<img src="${P.itemImg(id)}" alt="">` : `<img class="ph" src="${P.itemImg(Object.keys(ITEMS).find(q => ITEMS[q].slot === sl && !ITEMS[q].tier && !ITEMS[q].rare))}" alt="">`}<small>${D.SLOT_NAME[sl]}</small></button>`; };
          h += `<div class="rg-inv"><section class="rg-doll"><div class="rg-dollgrid">${['helmet', 'weapon', 'armor', 'ring', 'boots'].map(slotBtn).join('')}<div class="rg-fig"><img src="${fig}" alt="내 캐릭터"><span class="lv">Lv.${S.lv}</span></div></div>`;
          h += `<div class="rg-statgrid">${[['공격', ST.atk, '#FF8A8E'], ['마력', ST.mag, '#C8A8FF'], ['방어', ST.def, '#9AE6FF'], ['체력', ST.hp, '#FF7A7E'], ['마나', ST.mp, '#7FA0FF'], ['속도', '+' + ST.spd + '%', '#9AF0B0'], ['물리 방어', ST.pdef + '%', '#7FE0F0'], ['속성 방어', edefTxt(), '#7FE0F0'], ['치명', ST.crit + '%', '#FFD23F']].map(([a2, v, c2]) => `<div><span style="color:${c2}">${a2}</span><b>${v}</b></div>`).join('')}</div>`;
          h += `<label class="rg-check"><input type="checkbox" data-hide ${S.hide ? 'checked' : ''}> 장비 안보이기 <small style="color:#AEB7E0">(그림만 숨김)</small></label></section>`;
          const list = S.inv.filter(x => f === 'all' || (f === 'gear' ? !!ITEMS[x.id].slot : !ITEMS[x.id].slot));
          const cells = list.map(x => { const it = ITEMS[x.id], ok = !it.slot || (S.lv >= it.req && (S.reb || 0) >= (it.rebReq || 0)); const tsel = tab.trash && (tab.trashSel || []).includes(x.id); return `<button type="button" class="rg-cell${sel === x.id && !tab.trash ? ' sel' : ''}${tsel ? ' tsel' : ''}${it.rare ? ' rare' : ''}${ok ? '' : ' off'}" data-pick="${x.id}" style="${tierStyle(it)}" title="${it.name}${qTxt(it)}"><img src="${P.itemImg(x.id)}" alt="${it.name}">${x.n > 1 ? `<span class="n">${x.n}</span>` : ''}${it.en ? `<span class="en">+${it.en}</span>` : ''}${x.id === (S.tool || 'firework') && TOOL_K.includes(it.kind) ? '<span class="tb" title="B 칸에 들어 있어요">B</span>' : ''}${it.grade ? `<span class="gd" style="--gd:${GRADE[it.grade].color}"></span>` : ''}${ok ? '' : `<span class="lk">${S.lv >= it.req ? '환생' + it.rebReq : 'Lv.' + it.req}</span>`}${tsel ? '<span class="tck">✔</span>' : ''}</button>`; });
          const pad = f === 'all' ? bagMax() - list.length : (8 - list.length % 8) % 8 + (list.length ? 0 : 8);
          for (let i = 0; i < pad; i++) cells.push('<span class="rg-cell empty"></span>');
          h += `<section class="rg-bag"><div class="rg-tabs">${[['all', '전체'], ['gear', '장비'], ['use', '물약·물건']].map(([k2, n]) => `<button type="button" data-filt="${k2}" aria-pressed="${f === k2}">${n}</button>`).join('')}<button type="button" class="rg-trash${tab.trash ? ' on' : ''}" data-trash aria-pressed="${!!tab.trash}" title="쓰레기통: 누른 뒤 버릴 물건을 누르세요">🗑 ${tab.trash ? '버리기 켜짐 (끄기)' : '쓰레기통'}</button></div>${tab.trash ? (() => { const ts = (tab.trashSel || []).filter(q => count(q)); return `<div class="rg-trashtip">버릴 물건을 <b>여러 개</b> 눌러 고르세요 (다시 누르면 빼기 · 묶음은 통째로). 입고 있는 장비는 버릴 수 없어요.<div class="rg-trashbar"><span>고른 것 <b>${ts.length}</b>칸</span><button type="button" class="rg-mini" data-tsall>보이는 것 모두 고르기</button><button type="button" class="rg-mini ghost" data-tsnone ${ts.length ? '' : 'disabled'}>모두 빼기</button><button type="button" class="rg-mini warn" data-tsgo ${ts.length ? '' : 'disabled'}>🗑 고른 ${ts.length}칸 버리기</button></div></div>`; })() : ''}<div class="rg-grid${tab.trash ? ' trashing' : ''}">${cells.join('')}</div>`;
          // 고른 물건 자세히
          let it = null, id = null, worn = false;
          if (sel && sel.startsWith('eq:')) { id = S.eq[sel.slice(3)]; worn = true; } else if (sel && count(sel)) id = sel;
          it = ITEMS[id];
          if (it) {
            const cur = it.slot && !worn ? ITEMS[S.eq[it.slot]] : null, keys = ['atk', 'mag', 'def', 'hp', 'mp', 'spd'], nm = { atk: '공격', mag: '마력', def: '방어', hp: '체력', mp: '마나', spd: '속도%' };
            const cmp = it.slot ? keys.filter(q => (it.st || {})[q] || (cur && (cur.st || {})[q])).map(q => { const v = (it.st || {})[q] || 0, d = v - ((cur && cur.st && cur.st[q]) || 0); return `<span>${nm[q]} <b>${v}</b>${!worn && d ? ` <em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>` : ''}</span>`; }).join('') : '';
            const btn = worn ? `<button type="button" class="rg-mini ghost" data-unequip="${it.slot}">벗기</button>` : it.kind === 'meteor' ? '<span class="rg-mini on">대장간 강화에 써요</span>' : it.stack ? `<button type="button" class="rg-mini" data-use="${id}">쓰기</button>` + (TOOL_K.includes(it.kind) ? ((S.tool || 'firework') === id ? ' <span class="rg-mini on">B 칸에 있음</span>' : ` <button type="button" class="rg-mini ghost" data-tool="${id}">B 칸에 넣기</button>`) : '') : `<button type="button" class="rg-mini" data-equip="${id}" ${S.lv >= it.req && (S.reb || 0) >= (it.rebReq || 0) ? '' : 'disabled'}>${S.lv < it.req ? 'Lv.' + it.req + ' 필요' : (S.reb || 0) < (it.rebReq || 0) ? '환생 ' + it.rebReq + '번 필요' : (cur ? '바꿔 입기' : '입기')}</button>`;
            const LK = legKind(it) && D.LEG_KIND[legKind(it)];   // v252 전설(기본·특별·세트)
            h += `<div class="rg-detail">${itemIcon(id)}<div class="grow"><b class="nm${it.rare ? ' rare' : ''}"${LK ? ` style="color:${LK.color}"` : it.grade != null ? ` style="color:${GRADE[it.grade].color}"` : ''}>${it.name}${qTag(it)}${LK ? `<span class="rg-grade rg-lk-${legKind(it)}">${LK.name}</span>` : it.grade != null ? `<span class="rg-grade">${GRADE[it.grade].name}</span>` : ''}${worn ? ' <small>입는 중</small>' : ''}</b><span class="ds">${it.slot ? `${D.SLOT_NAME[it.slot]} · ${it.rare && !it.legend ? '정예 · ' : ''}Lv.${it.req} 이상${it.rebReq ? ` · 환생 ${it.rebReq}번 이상` : ''} · 강화 +${it.en || 0}/${ENH.max}${cur ? ' · 지금: ' + cur.name : ''}${it.noTrade ? ' · 거래 안 됨' : ''}` : it.desc + ' · 가진 수 ' + count(id)}</span>${it.slot ? `<span class="rg-itdesc">${itemBlurb(it)}</span>` : ''}${cmp ? `<div class="cmp">${cmp}</div>` : ''}${optList(it)}</div>${btn}</div>`;
          } else h += `<div class="rg-detail hint">칸을 누르면 자세히 보여요. 필요 없는 물건은 <b>🗑 쓰레기통</b>을 누른 뒤 고르면 버릴 수 있어요. 장비는 <b>입기</b>, 물약은 <b>쓰기</b>. 사냥터 몬스터가 장비를 떨어뜨려요 (보스는 꼭!)</div>`;
          h += '</section></div>';
          const tsq = tab.trashMulti ? (tab.trashSel || []).filter(q => count(q)) : null;   // v204 여러 개 버리기 경고
          if (tsq && tsq.length) { const tot = tsq.reduce((a, q) => a + (ITEMS[q].slot ? sellPrice(q) * count(q) : 0), 0), hi = tsq.filter(q => ITEMS[q].legend || ITEMS[q].rare || (ITEMS[q].grade || 0) >= 2 || (ITEMS[q].en || 0) >= 5);
            h += `<div class="rg-warnbg"><div class="rg-warn" role="alertdialog" aria-label="여러 아이템 버리기 경고"><b class="t">⚠ ${tsq.length}칸을 정말 버릴까요?</b><div class="rg-tslist">${tsq.map(q => { const it = ITEMS[q], gd = it.slot && it.grade != null ? GRADE[it.grade] : null; return `<span class="it${hi.includes(q) ? ' hi' : ''}">${itemIcon(q)}<em${gd ? ` style="color:${gd.color}"` : ''}>${it.name}${count(q) > 1 ? ' ×' + count(q) : ''}${it.en ? ' +' + it.en : ''}</em></span>`; }).join('')}</div>${hi.length ? `<p class="hi">⚠ 귀한 물건(정예·전설·높은 등급·+5 이상)이 <b>${hi.length}개</b> 들어 있어요!</p>` : ''}<p>버린 물건은 <b>사라지고 되돌릴 수 없어요.</b>${tot ? ` 약방에 팔면 모두 <b class="rg-price">${fmtN(tot)} G</b> 를 받을 수 있어요.` : ''}</p><div class="btns"><button type="button" class="rg-mini warn" data-tsdo>${tsq.length}칸 모두 버리기</button><button type="button" class="rg-mini" data-tsno>취소</button></div></div></div>`; }
          const tq = tab.trashAsk && count(tab.trashAsk) ? tab.trashAsk : null;   // v68 버리기 경고
          if (tq) { const it = ITEMS[tq], n = count(tq), gd = it.slot && it.grade != null ? GRADE[it.grade] : null;
            h += `<div class="rg-warnbg"><div class="rg-warn" role="alertdialog" aria-label="아이템 버리기 경고"><b class="t">⚠ 정말 버릴까요?</b>${itemIcon(tq)}<p class="nm"${gd ? ` style="color:${gd.color}"` : ''}>${it.name}${n > 1 ? ' ×' + n : ''}${gd ? `<span class="rg-grade">${gd.name}</span>` : ''}</p><p>버린 물건은 <b>사라지고 되돌릴 수 없어요.</b>${it.slot ? ` 약방에 팔면 <b class="rg-price">${fmtN(sellPrice(tq))} G</b> 를 받을 수 있어요.` : ''}</p><div class="btns"><button type="button" class="rg-mini warn" data-trashdo="${tq}:1">${n > 1 ? '1개 버리기' : '버리기'}</button>${n > 1 ? `<button type="button" class="rg-mini warn" data-trashdo="${tq}:${n}">${n}개 모두 버리기</button>` : ''}<button type="button" class="rg-mini" data-trashno>취소</button></div></div></div>`; }
        } else if (k === 'skill') {   // v146 금테 꾸미기: 위 두 판(기본 1~4 · 융합 QWER) + 아래 배운 마법 (원소 색 줄)
          h = head('마법', '기본 마법은 <b>1~4</b> 칸, 융합 마법은 <b>Q W E R</b> 칸에 넣어요. 같은 마법을 다른 칸에 넣으면 옮겨져요. 새 마법은 마을의 <b>도술 서원</b>에서 배워요.');
          const slotHtml = (id, key, empty, si) => { const sk = skill(id), v = dVal(si); return `<span class="rg-slot"><b>${key}</b>${v != null ? `<em class="mk-sv" style="color:${dCol(v)}">${dTxt(v)}</em>` : ''}${sk ? `<img class="rg-sk" src="${Fx.iconURL(sk)}" alt="" style="border-color:${MGR[mgG(id)].c};border-width:3px">${sk.name}` : `<i>${empty}</i>`}</span>`; };   // v361 등급 테두리 · 칸 숫자
          h += `<div class="rg-setbar"><span>마법 세팅</span>${[1, 2].map(n => `<button type="button" data-skset="${n}" aria-pressed="${(S.setNo || 1) === n}">${n}번 세팅</button>`).join('')}<small>지금 보는 세팅이 게임에 쓰여요 · 게임 중에는 <b>Y</b> 또는 아래 ⇄ 칸으로 바꿔요</small></div>`;   // v215
          h += `<div class="rg-skbar"><section class="rg-skset${tab.skf === 'b' ? ' on' : ''}" data-skf="b" role="button" tabindex="0" title="눌러서 기본 마법만 보기"><h4>⚡ 기본 마법<small>숫자 1~4</small><em>${tab.skf === 'b' ? '✔ 기본 마법만 보는 중' : '눌러서 기본 마법만 보기'}</em></h4><div class="rg-slots">${[0, 1, 2, 3].map(i => slotHtml(S.slots[i], i + 1, '비어 있음', i)).join('')}</div></section>`;
          h += `<section class="rg-skset fu${tab.skf === 'f' ? ' on' : ''}" data-skf="f" role="button" tabindex="0" title="눌러서 융합 마법만 보기"><h4>✦ 융합 마법<small>Q W E R</small><em>${tab.skf === 'f' ? '✔ 융합 마법만 보는 중' : '눌러서 융합 마법만 보기'}</em></h4><div class="rg-slots">${[0, 1, 2, 3].map(i => slotHtml(S.fslots[i], FKEY[i], '융합 마법', 4 + i)).join('')}</div></section></div>`;
          const skCol = sk => (ELEM[(sk.els || [])[0]] || {}).color || '#C9A24A';
          const skShow = byLv(S.skills.filter(id => { const sk = skill(id); return sk && (tab.skf === 'b' ? !sk.fusion : tab.skf === 'f' ? !!sk.fusion : true); }));   // v217 · v221 선생님 11/27: 배운 순서 → 레벨 높은 순서
          if (tab.skf) h += `<p class="rg-skfnote">${tab.skf === 'b' ? '⚡ 기본 마법' : '✦ 융합 마법'}만 보여요 (${skShow.length}개) · 위 판을 한 번 더 누르면 모두 보여요</p>`;
          h += `<ul class="rg-list">${skShow.length ? skShow.map(id => { const sk = skill(id); return `<li class="rg-row" style="--c:${skCol(sk)}"><img class="rg-sk" src="${Fx.iconURL(sk)}" alt="" style="border-color:${MGR[mgG(id)].c};border-width:3px"><span class="grow"><span class="nm">${sk.fusion ? '융합 · ' : ''}${sk.name}${gTag(id)} <small style="color:#C9D0F0">Lv.${sk.lv}</small></span><span class="ds">${describe(sk)}</span></span><span class="keys">${[0, 1, 2, 3].map(i => sk.fusion ? `<button type="button" class="rg-mini${S.fslots[i] === id ? ' on' : ' ghost'}" data-slot="f${i}|${id}">${FKEY[i]}</button>` : `<button type="button" class="rg-mini${S.slots[i] === id ? ' on' : ' ghost'}" data-slot="${i}|${id}">${i + 1}</button>`).join('')}</span></li>`; }).join('') : '<li class="rg-row">아직 배운 마법이 없어요. Lv.3이 되면 의주 도술 서원에서 파이어볼을 배울 수 있어요.</li>'}</ul>`;
        } else if (k === 'potion') {
          const ri = G.map.M.region, t = tab.potion || 'buy';
          h = head('약방', `<span class="rg-gold">${fmtN(S.gold)} G</span> · 이 마을은 ${ri + 1}단계 포션까지 팔아요`) + npcBox() + tabs('potion', [['buy', '사기'], ['sell', '팔기'], ['xchg', '💱 포인트 교환']]);   // v145 골드 ↔ 사이트 포인트
          if (t === 'xchg') h += xchgHtml();
          if (t === 'buy') { const bu = S.bagUp || 0, bc = D.BAG.cost(bu); h += `<div class="rg-bagup"><span class="ic">🎒</span><span class="grow"><b>가방 늘리기 +${D.BAG.step}칸</b><small>지금 ${bagMax()}칸 → ${bu < D.BAG.max ? bagMax() + D.BAG.step : bagMax()}칸 · 최대 ${D.BAG.base + D.BAG.step * D.BAG.max}칸 (${bu}/${D.BAG.max}번)</small></span>${bu >= D.BAG.max ? '<span class="rg-mini on">최대</span>' : `<button type="button" class="rg-mini" data-bagup ${S.gold >= bc ? '' : 'disabled'}>${fmtN(bc)} G</button>`}</div>`; }
          if (t === 'buy') h += `<ul class="rg-list">${D.POTIONS.filter(p => p.tier <= ri).map(p => `<li class="rg-row">${itemIcon(p.id)}<span class="grow"><span class="nm">${p.name} <small style="color:#AEB7E0">가진 수 ${count(p.id)}</small></span><span class="ds">${p.desc} · ${fmtN(p.price)} G</span></span><button type="button" class="rg-mini" data-buy="${p.id}:1" ${S.gold >= p.price ? '' : 'disabled'}>1개</button><button type="button" class="rg-mini" data-buy="${p.id}:10" ${S.gold >= p.price * 10 ? '' : 'disabled'}>10개</button></li>`).join('')}</ul>`;
          else if (t === 'sell') {   // v68 팔기: 장비는 등급·레벨·강화로 값이 정해짐. 희귀 이상·강화한 장비는 한 번 더 묻기
            const gear = S.inv.filter(x => ITEMS[x.id].slot).sort((a, b) => sellPrice(b.id) - sellPrice(a.id)), etc = S.inv.filter(x => !ITEMS[x.id].slot);
            const plain = gear.filter(x => !ITEMS[x.id].en && (ITEMS[x.id].grade || 0) === 0), plainSum = plain.reduce((t, x) => t + sellPrice(x.id) * x.n, 0);
            const ask = tab.sellAsk && count(tab.sellAsk) ? tab.sellAsk : null;
            const row = x => { const it = ITEMS[x.id], pr = sellPrice(x.id), gd = it.slot && it.grade != null ? GRADE[it.grade] : null, careful = it.slot && (it.en || (it.grade || 0) >= 2);
              return `<li class="rg-row${ask === x.id ? ' ask' : ''}">${itemIcon(x.id)}<span class="grow"><span class="nm"${gd ? ` style="color:${gd.color}"` : ''}>${it.name}${x.n > 1 ? ' ×' + x.n : ''}${qTag(it)}${gd ? `<span class="rg-grade">${gd.name}</span>` : ''}</span><span class="ds">${it.slot ? `${D.SLOT_NAME[it.slot]} · Lv.${it.req}${it.en ? ' · +' + it.en + ' 강화' : ''}${it.op && it.op.length ? ' · 옵션 ' + it.op.length + '개' : ''} · ` : ''}<b class="rg-price">${fmtN(pr)} G</b>${x.n > 1 ? ' (1개)' : ''}</span></span>${ask === x.id
                ? `<button type="button" class="rg-mini warn" data-sell="${x.id}:1">정말 팔기</button><button type="button" class="rg-mini ghost" data-sellno>취소</button>`
                : careful ? `<button type="button" class="rg-mini" data-sellask="${x.id}">팔기</button>` : `<button type="button" class="rg-mini" data-sell="${x.id}:1">${x.n > 1 ? '1개' : '팔기'}</button>${x.n > 1 ? `<button type="button" class="rg-mini ghost" data-sell="${x.id}:${x.n}">모두</button>` : ''}`}</li>`; };
            h += `<p class="sub">장비 값 = (10 + 착용 레벨 × 3) × 등급 (일반 ×1 · 고급 ×1.5 · 희귀 ×2.2 · 영웅 ×3.2 · 전설 ×5) + 강화에 쓴 골드의 30%. 포션·주문서는 산 값의 40%. 입고 있는 장비는 팔 수 없어요.</p>`;
            if (plain.length) h += `<div class="rg-sellall">${tab.sellAll ? `<b>강화 안 한 일반 장비 ${plain.length}개를 ${fmtN(plainSum)} G 에 모두 팔까요?</b><button type="button" class="rg-mini warn" data-sellall>모두 팔기</button><button type="button" class="rg-mini ghost" data-sellallno>취소</button>` : `<span>강화 안 한 <b>일반</b> 장비 ${plain.length}개 · ${fmtN(plainSum)} G</span><button type="button" class="rg-mini" data-sellallask>한꺼번에 팔기</button>`}</div>`;
            h += `<ul class="rg-list">${S.inv.length ? gear.concat(etc).map(row).join('') : '<li class="rg-row">팔 물건이 없어요. 사냥터 몬스터가 장비를 떨어뜨려요</li>'}</ul>`;
          }
        } else if (k === 'school') {
          const ri = G.map.M.region, t = tab.school || 'learn';
          h = head('도술 서원', `<span class="rg-gold">${fmtN(S.gold)} G</span> · 마법 배우기 · 두 원소 섞기`) + npcBox() + tabs('school', [['learn', '마법 배우기'], ['fuse', '마법 융합'], ['dice', '🎲 스킬 창 강화']]);
          if (t === 'dice') {
            const rolling = !!tab.mkRoll, fc = rolling ? [0, 1, 2, 3, 4, 5, 6, 7].map(() => 1 + Math.floor(Math.random() * 6)) : S.slotDice || [], slotIds = S.slots.concat(S.fslots), KEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R'];
            h += `<p class="sub">골드를 내고 <b style="color:#FFD23F">주사위 8개를 한 번에</b> 굴려요. 나온 눈만큼 <b>스킬 창(칸)</b>이 강화돼요 · 1·2·3·4·Q·W·E·R 순서 · 칸에 붙으니 마법을 바꿔 끼워도 숫자는 그 칸에 남아요 · 다시 굴리면 8칸 모두 새로 정해져요</p>`;
            h += `<div class="mk-dice"><div class="mk-row">${KEYS.map((k, i) => { const id = slotIds[i], sk = skill(id), v = rolling ? null : dVal(i); return `<div class="mk-cell${rolling ? ' roll' : ''}"><div class="mk-slot" style="border-color:${sk ? MGR[mgG(id)].c : '#3A4570'}">${sk ? `<img src="${Fx.iconURL(sk)}" alt="">` : ''}<b class="mk-key">${k}</b>${v != null ? `<b class="mk-val" style="color:${dCol(v)}">${dTxt(v)}</b>` : ''}</div>${fc[i] ? diceHtml(fc[i], 1) : '<span class="mk-die big empty">?</span>'}<small style="color:${v != null ? dCol(v) : '#FFF4D0'}">${rolling ? '🎲' : v != null ? (v ? `${v > 0 ? '+' : '−'}${Math.abs(v * 10)}%` : '그대로') : '아직 없음'}</small></div>`; }).join('')}</div>`;
            h += `<button type="button" class="mk-roll" data-mkroll ${S.gold >= DICE_PRICE && !rolling ? '' : 'disabled'}>🎲 ${rolling ? '굴러가는 중…' : (S.slotDice || []).some(f => f) ? '8개 다시 굴리기' : '8개 한 번에 굴리기'} · ${fmtN(DICE_PRICE)} G</button>`;
            h += `<div class="mk-tbl">${[1, 2, 3, 4, 5, 6].map(f => `<span>${diceHtml(f)}<b style="color:${dCol(f - 3)}">${dTxt(f - 3)}</b><small>${f - 3 ? (f > 3 ? '+' : '−') + Math.abs((f - 3) * 10) + '%' : '그대로'}</small></span>`).join('')}</div>`;
            h += `<p class="sub" style="margin-top:6px">피해·회복량·보호막이 함께 바뀌어요 (−2 = −20% · +3 = +30%) · 마법 등급과 더해져요 (노랑 +40% 에 +3 이면 +70%) · 세팅 1·2 모두 같은 칸 숫자 · 계급 대전·결투에서도 똑같이 적용</p></div>`;
          } else if (t === 'learn') {
            const list = Object.values(SKILLS).filter(s => s.village <= ri).sort((a, b) => b.lv - a.lv);   // v221 높은 레벨부터
            h += `${(() => { const R = tab.mgRes; if (!R || Date.now() - R.at > 8000) return ''; const sk = skill(R.id), nm = sk ? sk.name : ''; if (R.fail) return `<div class="mk-res fail"><b>💥 실패!</b><span>${R.first ? `'${nm}' ${sk && sk.fusion ? '융합' : '배우기'}에 실패했어요. 골드만 사라졌어요. 다시 해 보세요` : `'${nm}' 등급 다시 뽑기 실패 · 등급은 그대로 (${MGR[mgG(R.id)].n})`}</span></div>`; const G2 = MGR[R.g]; return `<div class="mk-res" style="--g:${G2.c}"><img class="rg-sk" src="${Fx.iconURL(sk)}" alt="" style="border-color:${G2.c};border-width:3px"><b>${R.first ? (sk && sk.fusion ? '융합 성공!' : '배움!') : '다시 뽑기!'}</b><span>'${nm}' <b class="mk-gtag" style="background:${G2.c}">${G2.n} +${R.g * (isHealK(sk) ? 5 : 10)}%</b>${R.old != null && !R.first ? (R.g > R.old ? ' ⬆ 올라갔어요' : R.g < R.old ? ' ⬇ 내려갔어요' : ' · 같은 등급') : ''}</span></div>`; })()}<div class="mk-rate"><b>등급 확률</b>${MGR.map(g => `<span style="background:${g.c}">${g.n} ${g.p}%<small>피해 +${MGR.indexOf(g) * 10}%</small></span>`).join('')}<span class="fail">실패 ${MG_FAIL}%</span><small style="flex-basis:100%;color:#FFF4D0">실패하면 골드만 사라져요 · 등급 확률은 성공했을 때 · 회복·보호막 마법은 한 등급에 +5% · 다시 뽑으면 낮게 나와도 새 등급으로 바뀌어요</small></div><p class="sub">이 마을까지의 마법을 배울 수 있어요. 배울 때 등급(테두리 색)이 정해지고, 배운 마법은 같은 값으로 등급을 다시 뽑을 수 있어요.</p><ul class="rg-list">${list.map(s => { const has = S.skills.includes(s.id), ok = S.lv >= s.lv, sk = skill(s.id); return `<li class="rg-row${ok || has ? '' : ' off'}" style="--c:${(ELEM[(sk.els || [])[0]] || {}).color || '#C9A24A'}"><img class="rg-sk" src="${Fx.iconURL(sk)}" alt=""${has ? ` style="border-color:${MGR[mgG(s.id)].c};border-width:3px"` : ''}><span class="grow"><span class="nm">${s.name}${has ? gTag(s.id) : ''} <small style="color:#AEB7E0">Lv.${s.lv} · ${fmtN(s.price)} G</small></span><span class="ds">${describe(sk)}</span></span>${has ? `<button type="button" class="rg-mini" data-mkre="${s.id}" ${S.gold >= s.price ? '' : 'disabled'}>등급 다시 뽑기 ${fmtN(s.price)} G</button>` : `<button type="button" class="rg-mini" data-learn="${s.id}" ${ok && S.gold >= s.price ? '' : 'disabled'}>${ok ? '배우기' : 'Lv.' + s.lv}</button>`}</li>`; }).join('')}</ul>`;
          } else {
            /* v271 선생님 12/1: 재료 두 개를 고르는 대신, 배운 마법으로 만들 수 있는 융합 마법을 모두 목록으로 (기본 마법 배우기처럼 눌러서 융합) */
            const base = S.skills.filter(id => SKILLS[id]), pk = (x, y) => [SKILLS[x].el, SKILLS[y].el].sort().join('+'), all = [];
            for (let i = 0; i < base.length; i++) for (let k = i + 1; k < base.length; k++) { const a = base[i], b = base[k]; if (SKILLS[a].el === SKILLS[b].el) continue; const r = skill(fuseId(a, b)); if (r) all.push({ a: SKILLS[a].lv >= SKILLS[b].lv ? a : b, b: SKILLS[a].lv >= SKILLS[b].lv ? b : a, r, pair: pk(a, b), has: S.skills.includes(r.id), price: fusePrice(a, b) }); }
            const ownNm = {}; S.skills.forEach(id => { if (String(id).startsWith('fu:')) { const r = skill(id); if (r) ownNm[r.name] = 1; } });   // 같은 이름(예: 섬광 돌진 Ⅴ)은 재료가 달라도 한 줄만 — 가장 센 것
            const best = {}; all.forEach(x => { x.has = x.has || !!ownNm[x.r.name]; const o = best[x.r.name]; if (!o || x.r.lv > o.r.lv || (x.r.lv === o.r.lv && (x.r.pow || 0) > (o.r.pow || 0))) best[x.r.name] = x; });
            all.length = 0; Object.values(best).forEach(x => all.push(x));
            all.forEach(x => { x.own = S.skills.includes(x.r.id) ? x.r.id : S.skills.find(id => String(id).startsWith('fu:') && (skill(id) || {}).name === x.r.name) || null; });   // v361 등급은 가진 마법 쪽
            all.sort((x, y) => (x.has - y.has) || (y.r.lv - x.r.lv) || ((y.r.pow || 0) - (x.r.pow || 0)) || String(x.r.name).localeCompare(String(y.r.name), 'ko'));
            const pairs = D.FUSION.map(f => [f[0], f[1]].sort().join('+')).filter(q => all.some(x => x.pair === q));
            if (tab.fpair && !pairs.includes(tab.fpair)) tab.fpair = '';
            const shown = all.filter(x => (tab.fown || !x.has) && (!tab.fpair || x.pair === tab.fpair)), nNew = all.filter(x => !x.has).length;
            const pairNm = q => q.split('+').map(e => `<b style="color:${ELEM[e].color}">${ELEM[e].name}</b>`).join('+');
            h += `${(() => { const R = tab.mgRes; if (!R || Date.now() - R.at > 8000) return ''; const sk = skill(R.id), nm = sk ? sk.name : ''; if (R.fail) return `<div class="mk-res fail"><b>💥 실패!</b><span>${R.first ? `'${nm}' ${sk && sk.fusion ? '융합' : '배우기'}에 실패했어요. 골드만 사라졌어요. 다시 해 보세요` : `'${nm}' 등급 다시 뽑기 실패 · 등급은 그대로 (${MGR[mgG(R.id)].n})`}</span></div>`; const G2 = MGR[R.g]; return `<div class="mk-res" style="--g:${G2.c}"><img class="rg-sk" src="${Fx.iconURL(sk)}" alt="" style="border-color:${G2.c};border-width:3px"><b>${R.first ? (sk && sk.fusion ? '융합 성공!' : '배움!') : '다시 뽑기!'}</b><span>'${nm}' <b class="mk-gtag" style="background:${G2.c}">${G2.n} +${R.g * (isHealK(sk) ? 5 : 10)}%</b>${R.old != null && !R.first ? (R.g > R.old ? ' ⬆ 올라갔어요' : R.g < R.old ? ' ⬇ 내려갔어요' : ' · 같은 등급') : ''}</span></div>`; })()}<div class="mk-rate"><b>등급 확률</b>${MGR.map(g => `<span style="background:${g.c}">${g.n} ${g.p}%<small>피해 +${MGR.indexOf(g) * 10}%</small></span>`).join('')}<span class="fail">실패 ${MG_FAIL}%</span><small style="flex-basis:100%;color:#FFF4D0">실패하면 골드만 사라져요 · 등급 확률은 성공했을 때 · 회복·보호막 마법은 한 등급에 +5% · 다시 뽑으면 낮게 나와도 새 등급으로 바뀌어요</small></div>`;
            h += `<p class="sub">배운 마법 중 <b>서로 다른 원소</b> 2개를 섞어 만들 수 있는 마법이에요. 재료 마법은 그대로 남아요. 새로 만들 수 있는 것 <b style="color:#FFD23F">${nNew}</b>개 · 높은 레벨부터</p>`;
            if (base.length < 2 || !all.length) h += '<div class="rg-fuse">서로 다른 원소의 마법을 2개 이상 배워야 융합할 수 있어요.</div>';
            else {
              h += `<div class="rg-fuchips"><button type="button" class="rg-mini${tab.fpair ? '' : ' on'}" data-fpair="">전체</button>${pairs.map(q => `<button type="button" class="rg-mini${tab.fpair === q ? ' on' : ''}" data-fpair="${q}">${pairNm(q)}</button>`).join('')}<button type="button" class="rg-mini${tab.fown ? ' on' : ''}" data-fown="1">${tab.fown ? '✔ 이미 있는 것도 보기' : '이미 있는 것도 보기'}</button></div>`;
              h += shown.length ? `<ul class="rg-list">${shown.map(x => `<li class="rg-row" style="--c:${(ELEM[(x.r.els || [])[0]] || {}).color || '#C9A24A'}"><img class="rg-sk" src="${Fx.iconURL(x.r)}" alt=""${x.own ? ` style="border-color:${MGR[mgG(x.own)].c};border-width:3px"` : ''}><span class="grow"><span class="nm">${x.r.name}${x.own ? gTag(x.own) : ''} <small style="color:#AEB7E0">Lv.${x.r.lv} · ${SKILLS[x.a].name} + ${SKILLS[x.b].name}</small></span><span class="ds">${describe(x.r)}</span></span>${x.has ? (() => { const o = x.own && skill(x.own), pr = o ? fusePrice(o.fusion[0], o.fusion[1]) : 0; return o ? `<button type="button" class="rg-mini" data-mkre="${x.own}" ${S.gold >= pr ? '' : 'disabled'}>다시 융합 ${fmtN(pr)} G</button>` : '<span class="rg-mini on">배움</span>'; })() : `<button type="button" class="rg-mini" data-fuse="${x.a}+${x.b}" ${S.gold >= x.price ? '' : 'disabled'}>융합 ${fmtN(x.price)} G</button>`}</li>`).join('')}</ul>` : `<div class="rg-fuse">${nNew ? '이 원소 짝으로 새로 만들 수 있는 마법이 없어요.' : '만들 수 있는 융합 마법을 모두 배웠어요! 다음 마을에서 새 마법을 배우면 더 생겨요.'}</div>`;
            }
            h += `<p class="sub">원소 짝 결과표</p><ul class="rg-list">${D.FUSION.map(f => `<li class="rg-row" style="padding:4px 8px"><span class="grow"><b style="color:${ELEM[f[0]].color}">${ELEM[f[0]].name}</b> + <b style="color:${ELEM[f[1]].color}">${ELEM[f[1]].name}</b> = ${f[2]} <small style="color:#AEB7E0">(${KIND_TXT[f[3]]})</small></span></li>`).join('')}</ul>`;
          }
        } else if (k === 'hell') {   // v69 저승차사: 이야기 + 관문·단계 고르기
          const best = S.hell || 0, t = tab.hell || 'gate';
          h = head('저승문 · 임진왜란 뒤 저승에서 생긴 일', `깬 단계 <b style="color:#FFD23F">${best ? hellTxt(best) : '없음'}</b> · 몬스터는 Lv.101부터 (내 레벨은 100 그대로라 점점 어려워요)`) + npcBox() + tabs('hell', [['gate', '관문 들어가기'], ['story', '이야기']]);
          if (t === 'story') h += `<div class="rg-story">${D.HELL.story.map(x => `<p>${x}</p>`).join('')}</div><p class="sub" style="margin:10px 0 6px">📖 관문 웹툰 다시 보기 (들어가 본 관문까지)</p><div class="rg-stages">${D.HELL.gates.map(g => `<button type="button" class="rg-stage" data-toongate="${g.no}" ${(S.hell || 0) >= (g.no - 1) * 5 || (S.toonSeen || []).includes(g.no) ? '' : 'disabled'}><b>${g.no}관문</b><span>${g.hell}</span></button>`).join('')}</div>`;
          else h += D.HELL.gates.map(g => { const base = (g.no - 1) * 5, HT = null;
            return `<div class="rg-gate"><b class="gt">제${g.no}관문 · ${g.hell} <small>${g.king} · ${g.day}</small></b> <span class="rg-el">속성 ${ELEM[g.el].name} · 약점 <b>${ELEM[D.HELL.weak[g.el]].name}</b> 마법 (×${D.HELL.weakMul})</span><p class="sub" style="margin:4px 0 8px">${g.about}</p><div class="rg-stages">${[1, 2, 3, 4, 5].map(st => { const n = base + st, open = n <= best + 1, done = n <= best, lv = 100 + base + st;
              return `<button type="button" class="rg-stage${done ? ' done' : ''}" data-hellgo="h${g.no}-${st}" ${open ? '' : 'disabled'}><b>${g.no}-${st}</b><span>${g.stageName[st - 1]}</span><small>${HT ? (st === 5 ? '대왕 Lv.' + dgLerp(HT.boss, (g.no - 1) / 9) : `Lv.${dgLerp(HT.mob, (g.no - 1) / 9)} · ${D.HELL.kills}마리${st >= 3 ? ` + ${st === 3 ? '옥졸' : '판관'} Lv.${dgLerp(HT.gen, (g.no - 1) / 9)}` : ''}`) : st === 5 ? '대왕 Lv.' + (lv + D.HELL.bossPlus) : `Lv.${lv} · ${D.HELL.kills}마리${st === 3 ? ` + 옥졸 Lv.${lv + D.HELL.midPlus}` : st === 4 ? ` + 판관 Lv.${lv + D.HELL.midPlus}` : ''}`}</small><i>${done ? '통과' : open ? '들어가기' : '잠김'}</i></button>`; }).join('')}</div></div>`; }).join('') + `<p class="sub">앞 단계를 깨야 다음 단계가 열려요 (1-1 → … → 10-5). 10관문 오도전륜대왕을 이기면 명부를 되찾아요! 저승에서 쓰러지면 그 단계는 처음부터 다시 해요.</p>`;
        } else if (k === 'dgtier') {   // v358 던전 단계 고르기 · 선생님 12/15 23:14: 왼쪽 보스 그림 · 오른쪽 Lv1~3 세로 · 앞 단계를 깨야 색이 들어옴(잠긴 단계 = 흰색)
          const A = paneArg || {}, dk = A.k, C = DGT.dg[dk] || {}, reb = S.reb || 0, cols = ['#FFD23F', '#5BC0FF', '#5FE08A'], clr = dgClr(dk);
          h = head(`${C.name || '던전'} · 단계 고르기`, `${DGT.guard.name} · 내 환생 <b style="color:#FFD23F">${reb}번</b> · 공략한 단계 <b style="color:#FFD23F">${clr ? 'Lv' + clr : '없음'}</b>`);
          h += `<div style="display:grid;grid-template-columns:minmax(120px,34%) 1fr;gap:10px;align-items:stretch"><div style="background:radial-gradient(circle at 50% 60%,#3A2F6E,#141A3E);border:2px solid #FFD23F;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:8px;min-height:170px"><img src="games/action/rpg/img/v79/${C.img}.png" alt="" style="max-width:100%;max-height:200px;object-fit:contain;image-rendering:pixelated"><b style="color:#FFD23F;margin-top:6px;text-align:center">${C.bossName || ''}</b></div><div style="display:grid;gap:8px">`;
          h += [1, 2, 3].map(t => { const need = dgNeed(dk, t), ok = dgOpen(dk, t), done = clr >= t, T = DGT.t[t];
            const rebOk = (S.reb || 0) >= need, clrOk = t === 1 || clr >= t - 1;   // 선생님 12/15 23:34: 조건 = 되면 초록 · 안 되면 빨강
            const drop = t === 1 ? (dk === 'hell' ? '전설 (기본·특별·세트) · Lv.100 부터 착용' : '환생 1회 전설 (기본·특별·세트) · 성능 100%·특별 120%') : `환생 ${T.wear}회 전설 (기본·특별·세트) · 성능 ${t === 2 ? '140%·특별 160%' : '180%·특별 200%'}`;
            return `<button type="button" data-dgt="${t}" ${ok ? '' : 'disabled'} style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;align-items:center;text-align:left;overflow:hidden;background:${ok ? cols[t - 1] : '#FFFFFF'};color:#1D2340;border:2px ${ok ? 'solid' : 'dashed'} #0A0E24;border-radius:10px;padding:8px 12px;cursor:${ok ? 'pointer' : 'default'};font:inherit;opacity:1"><b style="font-size:22px;grid-row:span 2">Lv${t}${done ? ' ✔' : ''}</b><span style="white-space:nowrap;font-size:clamp(10px,1.45vw,14px)"><b style="color:${rebOk ? '#0B7A34' : '#D0102C'};background:#FFFFFF;border-radius:6px;padding:0 4px">(${need ? `환생 ${need}회` : '환생 없이'})</b>${t > 1 ? `, <b style="color:${clrOk ? '#0B7A34' : '#D0102C'};background:#FFFFFF;border-radius:6px;padding:0 4px">(Lv${t - 1} 공략)</b>` : ''} · 경험치·골드 ×${T.rw}</span><small style="white-space:nowrap;font-size:clamp(9px,1.25vw,12px)">드랍 아이템: ${drop}</small></button>`; }).join('');
          h += '</div></div>';
        } else if (k === 'wmap') {   // v172 큰 지도 (선생님 11/20): 보통 = 마을·사냥터 한 줄 · 광개토대왕 던전 안 = 그 던전만 · 이순신 장군님 던전 안 = 그 던전만(보스·장수 칸은 이름 없이)
          h = wmapHtml();
        } else if (k === 'station') {   // v85 역참: 다른 마을로 한 번에 (레벨 제한 · 이용료)
          const here = villageNo(S.map);
          h = head('역참 · 마을 이동', `<span class="rg-gold">${fmtN(S.gold)} G</span> · 가는 마을의 <b style="color:#FFD23F">시작 레벨</b> 이상이면 갈 수 있어요 · 이용료 = 거리 × 마을 번호 × ${D.STATION.feeUnit} G`) + npcBox();
          h += `<ul class="rg-list">${D.REGIONS.map((r, i) => { const id = 'v' + (i + 1), need = D.LV_RANGE[i][0], fee = D.stationFee(here, i), lvOk = S.lv >= need, gOk = S.gold >= fee, cur = i === here;
            const why = cur ? '지금 있는 마을' : !lvOk ? `Lv.${need} 부터` : !gOk ? '골드 부족' : '';
            return `<li class="rg-row${cur ? ' sel' : ''}"><span class="grow"><span class="nm">${i + 1}. ${r.name}${r.castle ? ` <small style="color:#FFD23F">🏯 ${r.castle.name}</small>` : ''} <small style="color:#AEB7E0">Lv.${D.LV_RANGE[i][0]}~${D.LV_RANGE[i][1]}</small>${dgTags(i + 1)}</span><span class="ds">${cur ? '여기예요' : `이용료 <b style="color:#FFE45C">${fmtN(fee)} G</b> · 시작 레벨 <b style="color:${lvOk ? '#9AF0B0' : '#FF8A8E'}">Lv.${need}</b>`}</span></span><button type="button" class="rg-mini" data-stgo="${id}" ${why ? 'disabled' : ''}>${why || '출발'}</button></li>`; }).join('')}${godsDone() >= 4 ? (() => { const fee = D.STATION.sxFee || 3000, ok = S.gold >= fee;   // v157 사방신 넷을 이기면 보이는 칸
            return `<li class="rg-row" style="border-color:#FFD23F"><span class="grow"><span class="nm" style="color:#FFD23F">🐉 광개토대왕 던전 어귀 <small style="color:#AEB7E0">사방신 모두 방 바로 앞</small></span><span class="ds">이용료 <b style="color:#FFE45C">${fmtN(fee)} G</b> · 사방신 넷을 모두 이겨서 열렸어요</span></span><button type="button" class="rg-mini" data-stsx="1" ${ok ? '' : 'disabled'}>${ok ? '출발' : '골드 부족'}</button></li>`; })() : ''}</ul>`;
        } else if (k === 'forge') {   // v60 대장간: 장비 강화 · v209 +20 까지 · 목표 단계를 골라 한 번에 강화
          const mine = Object.keys(S.eq).map(sl => ({ id: S.eq[sl], worn: true })).concat(S.inv.filter(x => ITEMS[x.id] && ITEMS[x.id].slot).map(x => ({ id: x.id, worn: false })));
          const RUN = tab.fgRun;
          if (!RUN && !mine.some(x => x.id === tab.fgSel)) tab.fgSel = (mine.find(x => (ITEMS[x.id].en || 0) < ENH.max) || mine[0] || {}).id || null;
          h = head('대장간 · 장비 강화', `<span class="rg-gold">${fmtN(S.gold)} G</span> · +0 → +${ENH.max} · 1강마다 기본 능력치 +${Math.round(ENH.per * 100)}% · <b style="color:#FFD23F">+${ENH.safeTo} 까지는 실패하면 한 단계 내려가요 (자동으로 다시 두드려요)</b> · <b style="color:#FF8A8E">+${ENH.safeTo + 1} 부터는 실패하면 장비가 부서져요!</b>`) + npcBox();
          h += `<div class="rg-forge${RUN ? ' running' : ''}"><ul class="rg-list"><li class="rg-forgeh">🛡 내 장비 고르기</li>${mine.length ? mine.map(x => { const it = ITEMS[x.id], en = it.en || 0, full = en >= ENH.max; return `<li class="rg-row${tab.fgSel === x.id ? ' sel' : ''}">${itemIcon(x.id)}<span class="grow"><span class="nm" style="color:${GRADE[it.grade || 0].color}">${it.name}${qTag(it)}${x.worn ? ' <small style="color:#9AF0B0">입는 중</small>' : ''}</span><span class="ds">${full ? '최고 강화!' : `+${en}→+${en + 1} · 성공 ${Math.round(enhRate(en, !!tab.fgMet) * 10) / 10}%${tab.fgMet ? ' 🌠' : ''} · ${fmtN(ENH.cost(en))} G`}</span></span><button type="button" class="rg-mini${tab.fgSel === x.id ? ' on' : ' ghost'}" data-fgsel="${x.id}">고르기</button></li>`; }).join('') : '<li class="rg-row">강화할 장비가 없어요. 사냥터에서 장비를 얻어 오세요!</li>'}</ul>`;
          const id = tab.fgSel, it = ITEMS[id];
          h += '<section class="rg-anvil"><p class="rg-forgeh">🔨 모루 · 목표 단계를 누르고 한 번에 강화</p>';
          if (it && !RUN) {
            const en = it.en || 0, full = en >= ENH.max, B = ITEMS[it.base] || it;
            let T = Math.floor(+tab.fgTgt || 0); if (!(T > en && T <= ENH.max)) T = tab.fgTgt = Math.min(ENH.max, en + 1);
            const nm = { atk: '공격', mag: '마력', def: '방어', hp: '체력', mp: '마나', spd: '속도%' };
            const after = Object.keys(it.st).map(q => `<span>${nm[q]} <b>${it.st[q]}</b>${!full && q !== 'spd' ? ` <em class="up">→ ${gearSt(B, it.q, T)[q]}</em>` : ''}</span>`).join('');
            h += `<div class="big">${itemIcon(id)}<div class="grow"><b class="nm" style="font-size:17px;color:${GRADE[it.grade || 0].color}">${it.name}${qTag(it)}<span class="rg-grade">${GRADE[it.grade || 0].name}</span></b><div class="cmp" style="display:flex;flex-wrap:wrap;gap:2px 10px;font-size:13px">${after}${!full ? ` <small style="color:#FFE45C">(+${T} 이 되면)</small>` : ''}</div>${optList(it)}</div></div>`;
            const MET = !!tab.fgMet;   // v223 원석 쓰기
            h += `<div class="ladder${MET ? ' met' : ''}">${ENH.rate.map((r0, i) => { const r = Math.round(enhRate(i, MET) * 10) / 10, tg = i >= en ? 'button' : 'span'; return `<${tg}${tg === 'button' ? ` type="button" data-fgtgt="${i + 1}"` : ''} class="${i < en ? 'done' : i === en ? 'next' : ''}${i >= ENH.safeTo ? ' risk' : ''}${i >= en && i < T ? ' path' : ''}${i + 1 === T ? ' tgt' : ''}" title="+${i + 1} 성공 ${r}%${MET ? ` (원석 ${metNeed(i)}개)` : ''} · ${fmtN(ENH.cost(i))} G · 실패하면 ${i >= ENH.safeTo ? '부서짐' : '한 단계 내려감'}">+${i + 1}<br>${r}%</${tg}>`; }).join('')}</div>`;
            if (full) h += `<p class="sub" style="text-align:center;margin:8px 0">+${ENH.max} 최고 강화! 더는 강화할 수 없어요.</p>`;
            else {
              const sumAll = (() => { let t = 0; for (let i = en; i < T; i++) t += ENH.cost(i); return t; })(), risky = Math.max(0, T - Math.max(en, ENH.safeTo));
              let pAll = 1; for (let i = Math.max(en, ENH.safeTo); i < T; i++) pAll *= enhRate(i, MET) / 100;
              const metAll = (() => { let t = 0; for (let i = en; i < T; i++) t += metNeed(i); return t; })();
              const cost0 = ENH.cost(en);
              h += `<div class="rg-fgplan"><b>목표 +${T}</b> · ${T - en}단계 · 모두 한 번에 성공하면 <b>${fmtN(sumAll)} G</b>${MET ? ` + 🌠 원석 <b>${metAll}개</b> <small>(가진 원석 ${count('meteor')}개)</small>${count('meteor') < metAll ? ' <span class="danger2">원석이 모자라면 그 단계에서 멈춰요</span>' : ''}` : ''}${en < ENH.safeTo ? ' <small>(+' + ENH.safeTo + ' 까지는 실패하면 더 들어요)</small>' : ''}${risky ? `<br><span class="danger2">⚠ 부서질 수 있는 단계 ${risky}개 · +${T} 까지 부서지지 않을 확률 ${pAll * 100 >= 1 ? Math.round(pAll * 100) : (pAll * 100).toFixed(2)}%</span>` : '<br><span style="color:#9AF0B0">부서지지 않는 단계만 있어요</span>'}</div>`;
              if (tab.fgAsk === id) h += `<div class="warnbox">정말 <b>+${T}</b> 까지 강화할까요?${en < Math.min(T, ENH.safeTo) ? `<br>· +${Math.min(T, ENH.safeTo)} 까지는 한 번에 두드려요 (실패하면 한 단계 내려가고 자동으로 다시 · 골드가 모자라면 멈춤)` : ''}${risky ? `<br>· +${Math.max(en, ENH.safeTo) + 1} 부터는 한 단계씩 두드려요. 성공하면 다음 단계로, <span class="danger">실패하면 <b>${it.name}</b>이(가) 부서져서 영영 사라져요!</span>` : ''}</div><div class="two"><button type="button" class="go warn" data-fgdo="${id}">예, 두드려요!</button><button type="button" class="go" style="background:#2A325E;color:#FFFFFF" data-fgno>아니요</button></div>`;
              else h += `<button type="button" class="go" data-fgask="${id}" ${S.gold >= cost0 ? '' : 'disabled'}>${S.gold >= cost0 ? `${risky ? '⚠ 파괴 위험 ' : ''}+${T} 까지 강화하기` : `골드가 모자라요 (${fmtN(cost0)} G 필요)`}</button>`;
            }
          } else if (!RUN) h += '<p class="sub">왼쪽에서 강화할 장비를 골라요.</p>';
          if (!RUN) {   // v223 원석 쓰기 (원석은 마을 잡화상에서 삼)
            const mc = count('meteor');
            h += `<label class="rg-check rg-metuse"><input type="checkbox" data-fgmet ${tab.fgMet ? 'checked' : ''}> <img src="${P.itemImg('meteor')}" alt=""> <b>원석 쓰기</b> <small>가진 원석 <b>${mc}</b>개 · 성공 확률 ×1.5 · 한 번에 +1~5: 1개 · +6~10: 2개 · +11~15: 3개 · +16~20: 4개 · 원석은 마을 <b>잡화상</b>에서 사요</small></label>`;
          }
          if (RUN) h += enhRunHtml(RUN);
          h += '</section></div>';
        } else if (k === 'chief') {
          const vis = S.visited;
          h = head('이장 댁', '이 마을이 귀환 장소가 돼요. 가 본 마을·사냥터로 무료 이동 · 🐾 펫 뽑기') + npcBox() + tabs('chief', [['go', '🗺 이동'], ['pet', '🐾 펫 뽑기']]);
          if ((tab.chief || 'go') === 'pet') h += petShopHtml(); else {
          h += `<div class="rg-tabs"><button type="button" class="rg-mini" data-savenow>지금 저장</button><span class="rg-mini ghost" style="cursor:default">처치 ${fmtN(S.kills)} · 플레이 ${Math.floor(S.play / 60)}분</span></div>`;
          D.REGIONS.forEach((R, ri) => {
            const vid = 'v' + (ri + 1), fs = D.MAPS.filter(m => m.kind === 'field' && !m.hell && m.region === ri);
            if (!vis.includes(vid) && !fs.some(m => vis.includes(m.id))) return;
            h += `<div class="rg-region"><b>${ri + 1}. ${R.name} 지역</b><div class="rg-tabs">${vis.includes(vid) ? `<button type="button" class="rg-mini" data-go="${vid}">${R.name}</button>` : ''}${fs.map(m => vis.includes(m.id) ? `<button type="button" class="rg-mini ghost" data-go="${m.id}">${m.no}. ${m.name} (Lv.${m.rec})</button>` : '').join('')}</div></div>`;
          });
          h += '<p class="sub" style="margin-top:8px">※ 퀘스트는 준비 중이에요. 나중에 마지막 마을의 성에서 나눠 줄 예정이에요.</p>';
          }
        } else if (k === 'warp') {   // v223 마을 이동 주문서
          h = head('마을 이동 주문서', `가진 주문서 <b>${count('warp')}</b>장 · 가 본 마을 중 한 곳을 고르세요 (주문서 1장을 써요)`);
          h += '<div class="rg-tabs" style="flex-wrap:wrap;gap:8px">' + D.REGIONS.map((R, ri) => { const vid = 'v' + (ri + 1); if (!(S.visited || []).includes(vid)) return ''; const here = vid === S.map; return `<button type="button" class="rg-mini${here ? ' ghost' : ''}" data-warp="${vid}" ${here || !count('warp') ? 'disabled' : ''}>${ri + 1}. ${R.name}${here ? ' (여기)' : ''}</button>`; }).join('') + '</div>';
        } else if (k === 'shop') {   // v223 잡화상: 원석 · 귀환 주문서
          const MP = D.METEOR.price, sc = ITEMS.scroll;
          h = head('잡화상', `<span class="rg-gold">${fmtN(S.gold)} G</span> · 가방 <b>${S.inv.length}</b>/${bagMax()}칸`) + npcBox();
          const row = (id, n, sub) => { const it = ITEMS[id], cost = it.price * n; return `<li class="rg-row"><img class="rg-sk" src="${P.itemImg(id)}" alt=""><span class="grow"><span class="nm">${it.name}${n > 1 ? ' ×' + n : ''} <small style="color:#9AE6FF">가진 것 ${count(id)}개</small></span><span class="ds">${sub}</span></span><button type="button" class="rg-mini" data-buy="${id}:${n}" ${S.gold >= cost ? '' : 'disabled'}>${fmtN(cost)} G</button></li>`; };
          h += `<ul class="rg-list">${row('meteor', 1, `🌠 대장간에서 <b>원석 쓰기</b>를 켜고 강화하면 성공 확률 <b>×1.5</b> (최대 100%) · 한 번 두드릴 때 필요한 개수 <b>+1~5: 1개 · +6~10: 2개 · +11~15: 3개 · +16~20: 4개</b> · 성공해도 실패해도 쓰여요 · 거래 돼요`)}
            ${row('scroll', 1, sc.desc)}${row('scroll', 5, sc.desc)}${row('warp', 1, ITEMS.warp.desc)}${row('firework', 1, ITEMS.firework.desc)}${row('firework', 10, ITEMS.firework.desc)}</ul>`;
          h += `<p class="sub">가방에 든 원석은 위험한 사냥터(권장 Lv.101~)에서 쓰러지면 사라질 수 있어요. 창고에 맡기면 안전해요.</p>`;
        } else if (k === 'store') {   // v222 창고: 가방 ↔ 창고 (누르면 옮김 · 쌓이는 물건은 '한 개씩' 켜면 1개만)
          const one = !!tab.stOne, soft = c => /^#(F|E)[0-9A-F](F|E)[0-9A-F](F|E)[0-9A-F]$/i.test(c) ? '#8FD3FF' : c, tierStyle = it => it && it.slot ? (legKind(it) === 'set' ? '--c:#3DE0D0;--g:#7FF5E6' : legKind(it) === 'sp' ? '--c:#FF8A3D;--g:#FFB070' : `--c:${soft(D.TIER[it.tier].color)};--g:${soft(D.TIER[it.tier].gem)}`) : '--c:#5A64A0;--g:#8FD3FF';   // v252 세트 청록 · 특별 주황   // v242
          const cell = (x, k2) => { const it = ITEMS[x.id]; return `<button type="button" class="rg-cell${it.rare ? ' rare' : ''}" data-${k2}="${x.id}" style="${tierStyle(it)}" title="${it.name}${qTxt(it)}${x.n > 1 ? ' ×' + x.n : ''}"><img src="${P.itemImg(x.id)}" alt="${it.name}">${x.n > 1 ? `<span class="n">${x.n}</span>` : ''}${it.en ? `<span class="en">+${it.en}</span>` : ''}</button>`; };
          const grid = (arr, k2, max) => { const cs = arr.map(x => cell(x, k2)); for (let i = arr.length; i < max; i++) cs.push('<span class="rg-cell empty"></span>'); return `<div class="rg-grid rg-stgrid">${cs.join('')}</div>`; };
          h = head('창고', `모든 마을이 같은 창고예요 · 창고 <b>${S.store.length}</b>/${STORE_MAX}칸 · 가방 <b>${S.inv.length}</b>/${bagMax()}칸`);
          h += `<p class="sub">가방 물건을 누르면 <b>창고에 맡기고</b>, 창고 물건을 누르면 <b>가방으로 꺼내요</b>. 창고에 둔 물건은 쓰러져도 잃어버리지 않아요. 입고 있는 장비는 먼저 벗어야 맡길 수 있어요.</p>`;
          h += `<label class="rg-check"><input type="checkbox" data-stone ${one ? 'checked' : ''}> 물약·물건을 <b>한 개씩</b> 옮기기 <small style="color:#AEB7E0">(끄면 한 칸을 통째로)</small></label>`;
          h += `<section class="rg-store"><h4>🗝 창고 <small>${S.store.length}/${STORE_MAX}</small></h4>${grid(S.store, 'stget', Math.max(40, Math.ceil((S.store.length + 1) / 10) * 10))}</section>`;
          h += `<section class="rg-store"><h4>🎒 가방 <small>${S.inv.length}/${bagMax()}</small></h4>${grid(S.inv, 'stput', bagMax())}</section>`;
        } else if (k === 'ysnpc' || k === 'ysmural') {   // v172 이순신 장군님 던전 지킴이(이야기) · v174 빈 벽화 틀(퍼즐)
          h = ysPaneHtml(k === 'ysmural');
        } else if (k === 'sxnpc') {   // v150 사신의 땅 지킴이
          const n = godsDone();
          h = head(SX.npc.name, '광개토대왕 던전 어귀 · 혼자 들어온 곳 (다른 사람은 보이지 않아요)') + `<div class="rg-fuse" style="text-align:left;line-height:1.7">${SX.npc.lines.map(l => `<p style="margin:0 0 6px">${l}</p>`).join('')}</div>`;
          h += `<div class="rg-petrates">${SX.gods.map(g => `<div style="--c:${SX.fire[g]}" class="${S.sasin[g] ? '' : 'lock'}"><b>${SX.godName[g]}</b><span>${S.sasin[g] ? '🔥' : '·'}</span><small>${S.sasin[g] ? '불이 켜졌다' : '아직'}</small></div>`).join('')}<div style="--c:#FFD23F" class="${S.sasinAll ? '' : 'lock'}"><b>사방신 모두</b><span>${S.sasinAll ? '🔥' : n === 4 ? '열림' : '🔒'}</span><small>${S.sasinAll ? '광개토대왕의 방 열림' : `불 ${n}/4`}</small></div></div>`;
          {   // v176 광개토대왕을 먼저 이긴 10명 (서버 기록 · 날짜·시간)
            const esc2 = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]), K = G.kingTop, fmt = v => { const d = new Date(9e12 - v); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
            if (!K && !G.kingTopReq && Hub.extraTopN) { G.kingTopReq = 1; Hub.extraTopN(GAME, 'king', 10).then(r => { G.kingTop = r || []; G.kingTopReq = 0; if (pane === 'sxnpc') renderPanel(); }).catch(() => { G.kingTop = []; G.kingTopReq = 0; if (pane === 'sxnpc') renderPanel(); }); }
            h += recPairHtml('king', '#FFD23F', '', '광개토대왕을 가장 빨리 이긴 용사 10명', `<div class="rg-king10"><b class="tt">👑 광개토대왕을 먼저 이긴 용사 10명</b>${!K ? '<p class="sub">불러오는 중…</p>' : !K.length ? '<p class="sub">아직 아무도 광개토대왕을 이기지 못했어요. 첫 번째 용사가 되어 보세요!</p>' : `<ol>${K.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small>${fmt(r.value)}</small></li>`).join('')}</ol>`}</div>`, fmt, esc2);
          }
        } else if (k === 'pet') {   // v149 펫 창 (P)
          h = petPaneHtml();
        } else if (k === 'castle') {
          const C = (D.REGIONS[G.map.M.region] || {}).castle || {};   // v169 성마다 성지기 · 역사 이야기 (퀘스트는 부산진성 도원수)
          h = C.quest || !C.name ? (bsOpen() ? head('부산진성 · 도원수', '1592년 4월 14일, 임진왜란이 시작된 곳 · 부산왜성 잠입') + npcBox() + bsCastleHtml() : head('부산진성 · 도원수', '퀘스트는 아직 준비 중이에요. 다음 업데이트에서 이곳에서 퀘스트를 받을 수 있어요.') + npcBox()) + (C.info ? `<p class="sub" style="margin-top:8px">📜 ${C.info}</p>` : '')
            : head(`${C.name} · ${C.lord}`, `📜 ${C.info}`) + npcBox() + `<p class="sub" style="margin-top:8px">퀘스트는 마지막 마을 <b style="color:#FFD23F">부산진성</b>의 도원수에게서 받을 수 있어요.</p>`;
        } else if (k === 'set') {   // v351 설정
          h = head('⚙ 설정', '바꾸면 바로 적용돼요 · 이 기기(브라우저)에 저장돼요');
          const rg = (key, label, min, max, step) => `<label class="rg-setrow"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${SET[key]}" data-set="${key}"><b data-setv="${key}">${setTxt(key)}</b></label>`;
          const sel = (key, label, opts) => `<label class="rg-setrow sel"><span>${label}</span><select data-setsel="${key}">${opts.map(([v, t]) => `<option value="${v}"${SET[key] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
          const ck = (key, label, on) => `<label class="rg-check"><input type="checkbox" data-setck="${key}" ${on ? 'checked' : ''}> ${label}</label>`;
          h += '<div class="rg-set">'
            + `<section><h4>⚔ 전투</h4>${rg('hpAuto', '자동 체력 물약', 0, 100, 5)}${rg('mpAuto', '자동 마나 물약', 0, 100, 5)}<p class="tip">체력(마나)이 정한 % 아래로 떨어지면 가방의 포션을 1초에 한 번 저절로 마셔요 · 0% = 끔 · 대전 중엔 안 마셔요</p>${sel('dmgNum', '피해 숫자', [['all', '모두 보기'], ['hurt', '내가 받은 피해만'], ['off', '끄기']])}${ck('getTxt', '「획득: 물건」 글자 보기', SET.getTxt)}</section>`
            + `<section><h4>🖥 화면</h4>${rg('bri', '밝기', 50, 150, 5)}${rg('sat', '채도', 0, 200, 5)}${rg('con', '대비', 50, 150, 5)}${rg('txt', '창 글자 크기', 100, 140, 10)}${ck('shake', '화면 흔들림', SET.shake)}<p class="tip">채도 0% = 흑백 · 어두운 던전이 안 보이면 밝기를 올려 보세요</p></section>`
            + `<section><h4>✨ 효과·이름표</h4>${rg('fxK', '효과 양', 20, 100, 10)}${sel('peerFx', '다른 사람 마법', [['all', '모두 보기'], ['low', '마법진만'], ['off', '끄기']])}${sel('names', '이름표', [['all', '모두 보기'], ['me', '내 것만'], ['off', '끄기']])}${sel('cb', '색약 보정', [['off', '끄기'], ['p', '적록 색약 (1형)'], ['d', '적록 색약 (2형)'], ['t', '청황 색약']])}<p class="tip">컴퓨터가 느리면 「효과 양」을 줄여 보세요 · 색약 보정은 빨강·초록을 더 잘 구별되게 화면 색을 바꿔요</p></section>`
            + `<section><h4>🔊 소리·채팅</h4>${ck('bgm', '음악 켜기', !BGM.isMuted())}${ck('sfx', '효과음 켜기', !SND.muted)}${ck('chat', '채팅 창 보기', SET.chat)}${rg('bgmV', '음악 크기', 0, 100, 5)}${rg('sfxV', '효과음 크기', 0, 100, 5)}</section>`
            + `<section><h4>📱 휴대폰 조작</h4>${rg('btn', '버튼 크기', 80, 140, 5)}${ck('left', '왼손 모드 (버튼 왼쪽 · 조이스틱 오른쪽)', SET.left)}${ck('vib', '맞을 때 진동', SET.vib)}<p class="tip">진동은 안드로이드 휴대폰에서만 돼요 (아이폰 브라우저는 진동을 막아요)</p></section>`
            + `<section style="grid-column:1/-1"><h4>⌨ 컴퓨터 키 바꾸기</h4><div class="rg-keys">${KEYACT.map(([id, d, nm]) => { const u = SET.keys[id] || d; return `<button type="button" data-keypick="${id}" class="${G.keyPick === id ? 'pick' : u !== d ? 'chg' : ''}"><span>${nm}</span><kbd>${G.keyPick === id ? '키를 누르세요' : keyName(u)}</kbd></button>`; }).join('')}</div><p class="tip">버튼을 누른 뒤 원하는 키를 누르면 바뀌어요 (Esc = 취소) · 원래 키도 계속 쓸 수 있어요 · 이동은 방향키 그대로</p></section>`
            + '</div><p style="margin-top:10px"><button type="button" class="rg-mini" data-setreset>처음 설정으로 되돌리기</button></p>';
        } else if (k === 'video') {   // v248 이야기 영상 다시 보기
          h = head('🎬 영상', '지나간 이야기 영상을 다시 볼 수 있어요 · 이야기를 진행하면 새 영상이 열려요');
          const seen = S.vid || {};
          h += `<div class="rg-vidlist">${(D.MOVIES || []).filter(M => (!/^dr_/.test(M.id) || drOpen() || seen[M.id]) && (!/^bs_/.test(M.id) || bsOpen() || seen[M.id]) && (!/^tg_/.test(M.id) || seen[M.id])).map(M => {   /* v305 동래 영상은 동래성이 열린 사람만 */ const ok = M.always || seen[M.id]; return `<button type="button" ${ok ? `data-movie="${M.id}"` : 'class="lock" disabled'}><img src="games/action/rpg/vid/${M.thumb}?v=248" alt=""><span class="pl">${ok ? '▶' : '🔒'}</span><b>${ok ? M.name : '???'}</b><small>${ok ? M.sub : '이야기를 진행하면 열려요'}</small></button>`; }).join('')}</div>`;
          h += '<p class="sub" style="margin-top:10px">🔜 다음 장 영상은 이야기 업데이트와 함께 하나씩 늘어나요.</p>';
        } else if (k === 'rank') {   // v245 계급 대전
          const Q = G.rq, top = G.rkTop;
          h = head('⚔ 계급 대전', `이기면 점수를 얻고 지면 잃어요 · 점수가 쌓이면 승급! · 레벨 ${RK.minLv} 이상만 점수가 걸려요`);
          h += `<div class="rg-rkwin">${rankCard(true)}<section class="rg-rkmid">`;
          if (G.rkSql) h += '<div class="rg-fuse">계급 대전 준비가 아직 안 됐어요. (관리자: supabase/rpg_rank_v245.sql 실행 필요)</div>';
          else if (!net || !net.joined) h += '<div class="rg-fuse">서버에 들어가야 계급 대전을 할 수 있어요.</div><button type="button" class="btn btn-primary" data-rg2="servers">서버 고르기</button>';
          else if (Q) { const m = Math.floor(Q.t / 60), sec = Math.floor(Q.t % 60); h += `<div class="rg-rkfind"><b class="big">⚔ 대결자 찾는 중 ${rkSecTxt(Q.t)}</b><span>${Q.range < 0 ? '이제 아무나와 만나요' : `내 점수 ±${Q.range}점 안에서 찾는 중 (조금씩 넓어져요)`}</span><span>함께 찾는 사람 ${Math.max(0, Q.n - 1)}명</span><small>창을 닫아도 계속 찾아요 · 찾으면 바로 선수 소개 화면이 떠요</small><button type="button" class="rg-mini ghost" data-rkstop>그만 찾기</button></div>`; }
          else h += `<button type="button" class="rg-rkgo" data-rkgo>⚔ 대결자 찾기</button><ul class="rg-rkrule"><li>내 점수와 비슷한 사람을 모든 서버에서 찾아요 (시간이 지나면 범위가 넓어져요)</li><li>같은 점수끼리 이기면 <b>+20</b> · 지면 <b>−20</b> · 나보다 낮은 사람을 이기면 조금, 지면 많이</li><li>같은 상대와는 <b>하루 5판까지</b> (한국 시간 0시에 다시 5판)</li><li>체력·마나 가득 · <b>물약 2개까지</b> · 귀환·주문서 못 씀 · 도중에 나가면 패배</li><li>🛡 져도 아이템은 사라지지 않아요 (경험치도 그대로)</li><li>💀 해골 0 · ⭐ 동별 100 · 은별 250 · 금별 450 · 🏅 동메달 700 · 은메달 1000 · 금메달 1400 · 👑 왕관 = 금메달 중 1~3위</li></ul>`;
          h += `</section><section class="rg-rktop"><b class="tt">계급 순위 TOP 10</b>${!top ? '<p class="sub">불러오는 중…</p>' : !top.length ? '<p class="sub">아직 계급 대전 기록이 없어요</p>' : `<ol>${top.map((r, i) => { const tr = RK.of(r.pts, r.pts >= RK.crownMin ? i + 1 : 0), n = r.w + r.l; return `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><em>${i + 1}</em><img src="${rkSrc(tr)}" alt=""><b>${String(r.nick || '').replace(/[<>&"]/g, '')}</b><span>${fmtN(r.pts)}점</span><small>${n}전 ${r.w}승 · ${n ? Math.round(r.w / n * 100) : 0}%</small></li>`; }).join('')}</ol>`}</section></div>`;
        } else if (k === 'rkBoss') {   // v245 찾는 중 보스·장수 방 경고
          const a = paneArg;
          h = head('⚠ 대결자를 찾는 중이에요', '계급 대전 상대를 찾는 동안에도 게임은 계속할 수 있어요');
          h += `<div class="rg-rkwarn"><b>${a.name}</b>은(는) 보스·장수가 있는 곳이에요.<br>여기서 싸우는 도중에 대결자가 잡히면 <em>바로 결투장으로 옮겨지고</em>,<br><em>보스·장수의 체력(HP)이 처음으로 돌아가요 (초기화).</em><br>그래도 들어갈까요?</div>`
            + `<div class="rg-srvact"><button type="button" class="rg-mini" data-rkbgo>✅ 확인 (들어가기)</button><button type="button" class="rg-mini" data-rkbstop>⏹ 찾기 멈추고 들어가기</button><button type="button" class="rg-mini ghost" data-rkbno>들어가지 않기</button></div>`;   // v263 선생님 12/1: 'HP 초기화' 를 또렷하게
        } else if (k === 'party') {   // v372 파티 창 (메뉴 → 파티)
          h = ptPanelHtml();
        } else if (k === 'partyIn') {   // v372 파티 초대 받음
          const a = paneArg;
          h = `<h3>🎉 파티 초대가 왔어요</h3><div class="rg-fuse"><b style="color:#7CFFB2">${ptSafe(a.nick)}</b> (Lv.${+a.lv || 1}${a.reb ? ' · 환생 ' + a.reb : ''}) 님이 파티에 초대했어요.<br><small>2명 파티 · 경험치는 몬스터에게 준 피해만큼 · 같은 출구에 함께 서야 다음 지도로 넘어가요.${G.party ? '<br>⚠ 수락하면 지금 만든 내 파티는 없어져요.' : ''}</small></div><div class="rg-srvact"><button type="button" class="rg-mini" data-ptyes>🤝 수락</button><button type="button" class="rg-mini ghost" data-ptno>거절</button></div>`;
        } else if (k === 'partyApply') {   // v372 파티 찾기로 신청이 옴 (방장)
          const a = paneArg;
          h = `<h3>🔎 파티 신청이 왔어요</h3><div class="rg-fuse"><b style="color:#7CFFB2">${ptSafe(a.nick)}</b> (Lv.${+a.lv || 1}${a.reb ? ' · 환생 ' + a.reb : ''}) 님이 내 파티에 들어오고 싶어 해요.<br><small>지금 있는 곳: ${String(a.mn || '').replace(/[<>&"]/g, '')}</small></div><div class="rg-srvact"><button type="button" class="rg-mini" data-ptacc>✅ 받기</button><button type="button" class="rg-mini ghost" data-ptden>거절</button></div>`;
        } else if (k === 'tradeAsk') {
          const pp = paneArg.pp;
          h = head('거래 · 파티', '같은 지도에 있는 사람과 아이템·골드를 바꾸거나, 2명 파티를 맺을 수 있어요. (대전은 메뉴 → ⚔ 계급 대전)');
          h += `<div class="rg-fuse"><b style="color:#9AE6FF">${pp.nick}</b> (Lv.${pp.lv}) 님에게 거래나 파티를 신청할까요?</div><div class="rg-srvact"><button type="button" class="rg-mini" data-trreq="${pp.cid}">🤝 거래 신청</button><button type="button" class="rg-mini" data-ptinv="${pp.cid}">🎉 파티 맺기</button><button type="button" class="rg-mini ghost" data-x>취소</button></div>`;
        } else if (k === 'duelIn') {   // v143 결투 신청 받음
          const a = paneArg, ok = S.gold >= a.bet;
          h = `<h3>⚔ 결투 신청이 왔어요</h3><div class="rg-fuse"><b style="color:#9AE6FF">${a.nick}</b> (Lv.${a.lv}) 님이 결투를 신청했어요.<br>배팅: <b class="rg-gold">${fmtN(a.bet)} G</b>${a.bet ? ` (이기면 ${fmtN(a.bet * 2)} G · 지면 ${fmtN(a.bet)} G 잃음)` : ' (친선전)'}<br><small>수락하면 결투장으로 이동해서 3초 뒤에 시작해요. HP·MP 가득 · 물약 못 씀 · 끝나면 지금 자리로 돌아와요.</small></div><div class="rg-srvact"><button type="button" class="rg-mini duel" data-dyes="${a.cid}" ${ok ? '' : 'disabled'}>${ok ? '⚔ 수락' : '골드가 모자라요'}</button><button type="button" class="rg-mini ghost" data-dno="${a.cid}">거절</button></div>`;
        } else if (k === 'tradeIn') {
          h = `<h3>거래 신청이 왔어요</h3><div class="rg-fuse"><b style="color:#9AE6FF">${paneArg.nick}</b> 님이 거래를 하고 싶어 해요.</div><div class="rg-srvact"><button type="button" class="rg-mini" data-tryes="${paneArg.cid}">수락</button><button type="button" class="rg-mini ghost" data-trno="${paneArg.cid}">거절</button></div>`;
        } else if (k === 'trade') {
          const T = G.trade; if (!T) { h = head('거래', '거래가 끝났어요.'); panel.innerHTML = h; return; }
          const list = (o, mine) => { const ids = Object.keys(o.items).filter(id => o.items[id] > 0); return ids.length ? ids.map(id => `<${mine ? 'button type="button" data-trdel="' + id + '"' : 'span'} class="rg-cell${ITEMS[id].rare ? ' rare' : ''}" title="${ITEMS[id].name}${qTxt(ITEMS[id])}${mine ? ' (누르면 빼기)' : ''}"><img src="${P.itemImg(id)}" alt="${ITEMS[id].name}"><span class="n">${o.items[id]}</span></${mine ? 'button' : 'span'}>`).join('') : '<span class="rg-trempty">아직 없어요</span>'; };
          h = `<h3>${T.nick}님과 거래<button type="button" class="x" data-trcancel>거래 취소</button></h3>`;
          h += `<div class="rg-trade"><section class="rg-bag${T.myOk ? ' ok' : ''}"><b class="tt">내가 줄 것 ${T.myOk ? '<em>확인</em>' : ''}</b><div class="rg-trlist">${list(T.mine, true)}</div><label class="rg-trgold">골드 <input type="number" min="0" max="${S.gold}" value="${T.mine.gold}" data-trgold> <small>/ ${fmtN(S.gold)} G</small></label></section>`;
          h += `<section class="rg-bag${T.theirOk ? ' ok' : ''}"><b class="tt">${T.nick}님이 줄 것 ${T.theirOk ? '<em>확인</em>' : ''}</b><div class="rg-trlist">${list(T.theirs, false)}</div><div class="rg-trgold">골드 <b class="rg-gold">${fmtN(T.theirs.gold)} G</b></div></section></div>`;
          const bag = S.inv.filter(x => count(x.id) - (T.mine.items[x.id] || 0) > 0);
          h += `<p class="sub" style="margin-top:10px">내 가방 — 눌러서 올리기 (입고 있는 장비는 못 올려요)</p><div class="rg-grid">${bag.map(x => { const left = x.n - (T.mine.items[x.id] || 0), it = ITEMS[x.id]; return `<button type="button" class="rg-cell${it.rare ? ' rare' : ''}" data-tradd="${x.id}" title="${it.name}${qTxt(it)}"><img src="${P.itemImg(x.id)}" alt="${it.name}">${left > 1 ? `<span class="n">${left}</span>` : ''}</button>`; }).join('') || '<span class="rg-trempty">올릴 물건이 없어요</span>'}</div>`;
          const room = roomFor(T.theirs, T.mine);
          h += `<div class="rg-srvact" style="align-items:center"><button type="button" class="rg-mini${T.myOk ? ' on' : ''}" data-trok ${room && !T.pend ? '' : 'disabled'}>${T.myOk ? '확인함 (다시 누르면 풀기)' : '확인'}</button><span class="sub" style="margin:0">${!room ? `가방이 모자라요 (${bagMax()}칸) — 약방에서 가방을 늘리거나 물건을 정리해요` : T.myOk && T.theirOk ? '교환하는 중…' : T.myOk ? '상대가 확인하면 바뀌어요' : T.theirOk ? '상대는 확인했어요. 내용을 보고 확인을 눌러요' : '둘 다 확인을 누르면 바뀌어요'}</span></div>`;
        } else if (k === 'rebirth') {   // v131 환생 확인 창
          const n = S.reb || 0, max = D.REBIRTH.max, ok = S.rebReady && n < max, B = D.REBIRTH.bonus;
          h = head('♻ 환생', paneArg && paneArg.first ? '오도전륜대왕을 이기고 명부를 되찾았어요! 이제 환생할 수 있어요.' : `환생 ${n} / ${max}번 · 저승 마지막 관문(10-5)을 깰 때마다 한 번씩 환생할 수 있어요`);
          h += `<div class="rg-rebwin"><div class="rg-rebinfo"><b class="tt">환생하면</b><ul>
            <li>레벨이 <b>Lv.1</b>로 돌아가요 (경험치 0) · 의주에서 다시 시작해요</li>
            <li>스탯을 모두 돌려받고 <b class="g">추가 스탯 포인트 +${B}</b>개를 더 받아요 (환생 ${n + 1}번째 → 시작 포인트 <b class="g">${(n + 1) * B}</b>개)</li>
            <li><b class="g">마법 쿨타임</b>이 환생 1번마다 <b class="g">0.5%</b>씩 줄어요 (${n >= max ? `지금 <b class="g">−${fmP(rebCd(n))}%</b>` : `지금 −${fmP(rebCd(n))}% → 환생하면 <b class="g">−${fmP(rebCd(n + 1))}%</b>`} · 환생으로는 최대 −${D.REBIRTH.cdCap}%)</li>
            <li>입고 있는 장비 · 가방 물건 · 골드 · 저승 기록은 <b class="g">그대로</b> 가져가요</li>
          </ul></div>
          <div class="rg-rebwarn"><b class="tt">⚠ 꼭 읽어 주세요</b><ul>
            <li>입고 있는 장비는 계속 입고 있어요. 하지만 <b>한 번 벗으면</b> 그 장비의 착용 레벨(예: Lv.90)까지 다시 올라야 입을 수 있어요!</li>
            <li>배운 마법은 <b>모두 사라지고</b> 처음 기본 마법(마법 화살)만 남아요. 마법은 레벨을 올리며 도술 서원에서 다시 배워요.</li>
            <li>환생은 최대 <b>${max}번</b>까지, 저승 10-5를 깰 때마다 한 번씩 할 수 있어요 (지금 ${n}번).</li>
          </ul></div></div>`;
          h += `<div class="rg-srvact" style="justify-content:center;gap:10px">${ok ? '<button type="button" class="btn btn-primary" data-rebgo>♻ 환생하기</button>' : `<span class="sub">${n >= max ? '환생을 모두 마쳤어요.' : '저승 10-5 오도전륜대왕을 이기면 환생할 수 있어요.'}</span>`}<button type="button" class="rg-mini" data-x>${ok ? '나중에 할게요' : '닫기'}</button></div>`;
        } else if (k === 'stat') {   // v44 스탯 창: 왼쪽 캐릭터 · 오른쪽 힘·민첩·지혜·체력 올리기 · 아래 자세한 능력치
          const T = D.STAT, a = S.stat, PT = stats(true), used = T.keys.reduce((x, q) => x + a[q], 0), per = CFG.statPerLevel || 2;
          const av = Hub.user ? Hub.user.avatar : AV.normalize({}), fig = avatarSprite(av, S.eq, S.hide, 0).toDataURL(), ex = S.lv >= D.MAX_LV ? 100 : S.exp / D.F.need(S.lv) * 100;
          h = head('스탯', `레벨이 오를 때마다 포인트 ${per}개 · 원하는 스탯에 올려요 · 최대치 없음${petBonus(S) ? ` · 펫 올스탯 +${petBonus(S)}` : ''}`);
          h += `<div class="rg-statui"><div class="rg-statwin"><section class="rg-doll rg-statfig"><div class="rg-fig"><img src="${fig}" alt="내 캐릭터"><span class="lv">Lv.${S.lv}</span></div><b class="nm">${Hub.user ? Hub.user.nickname : '손님'}</b><div class="rg-xp"><i style="width:${ex.toFixed(1)}%"></i></div><small>경험치 ${ex.toFixed(1)}%</small>${rebBox()}${titleBox()}${godAcct() ? `<label class="rg-god"><input type="checkbox" data-god${S.godOff ? '' : ' checked'}> 🛡 무적 (파워복복 전용)</label>` : ''}</section>`;
          h += `<section class="rg-bag rg-alloc"><div class="rg-sp">남은 포인트 <b>${S.sp}</b></div>${T.keys.map(q => { const full = a[q] >= statMax(S), cap = T.defCap, pF = ST.pdef >= cap, eF = Object.values(ST.edefs).every(v => v >= cap), mx = q === 'dex' && ST.spd >= (T.spdMax || 100) ? '최대 도달' : q === 'res' && pF && eF ? '최대 도달' : q === 'res' && pF ? '물리 방어 최대' : q === 'res' && eF ? '속성 방어 최대' : '';   /* v187 선생님 11/23: 효과가 최대에 닿은 스탯 표시 (민첩 = 이동 속도 +100% · 저항 = 방어 75%) */ return `<div class="rg-st" style="--c:${T[q].color}"><div class="lab"><b>${T[q].name}</b><span>${a[q]}${petBonus(S) ? `<small class="mx"> +펫 ${petBonus(S)}</small>` : ''}</span>${mx ? `<em class="rg-stmax" title="더 올려도 효과가 늘지 않아요 (장비·옵션 포함)">${mx}</em>` : ''}</div><small>${T[q].desc}</small><div class="btns"><button type="button" class="rg-mini" data-addst="${q}:1" ${S.sp < 1 || full ? 'disabled' : ''}>+1</button><button type="button" class="rg-mini ghost" data-addst="${q}:5" ${S.sp < 1 || full ? 'disabled' : ''}>+5</button></div></div>`; }).join('')}<div class="rg-srvact"><button type="button" class="rg-mini ghost" data-streset ${used ? '' : 'disabled'}>포인트 다시 나누기 (무료)</button></div></section>${rankCard()}</div>`;   // v245 오른쪽 = 계급·전적
          const OK2 = { atk: 'atkP', mag: 'magP', hp: 'hpP', mp: 'mpP', spd: 'spdP', crit: 'crit', dmg: 'dmg', mpRegen: 'mpReg', pdef: 'pdef' };
          const fm = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR'), sg = v => (v < 0 ? '−' + fm(-v) : '+' + fm(v)), pt = (k2, unit) => { const b = PT.base[k2] || 0, sv = PT.sta[k2] || 0, g = PT.gear[k2] || 0, op = PT.opt[OK2[k2]] || 0; return [b ? `기본 ${fm(b)}${unit}` : '', sv ? `<em class="s">스탯 +${fm(sv)}${unit}</em>` : '', g ? `<em class="g">장비 +${fm(g)}${unit}</em>` : '', op ? `<em class="g">옵션 ${sg(op)}%</em>` : ''].filter(Boolean).join(' · ') || '—'; };
          const rows = [
            ['주는 피해', '+' + fm(ST.dmg || 0) + '%', '기본 공격·마법 모두', pt('dmg', '%'), '#FF8A8E'],
            ['공격력', ST.atk, '기본 공격 피해', pt('atk', ''), '#FF8A8E'],
            ['마력', ST.mag, '마법 피해 (마법 위력 × 마력)', pt('mag', ''), '#C8A8FF'],
            ['방어력', ST.def, `받는 피해 −${fm(ST.def * 0.5)}`, pt('def', ''), '#9AE6FF'],
            ['최대 체력', ST.hp, '', pt('hp', ''), '#FFB86B'],
            ['최대 마나', ST.mp, '', pt('mp', ''), '#7FA0FF'],
            ['마나 회복', fm(ST.mpRegen) + '%', `싸우지 않을 때 1초에 마나 ${fm(ST.mp * 0.02 * ST.mpRegen / 100)}`, pt('mpRegen', '%'), '#C8A8FF'],
            ['이동 속도', '+' + fm(ST.spd || 0) + '%', '', pt('spd', '%'), '#9AF0B0'],
            ['물리 방어', fm(ST.pdef) + '%', `몸통 박치기 피해 −${fm(ST.pdef)}% (최대 ${D.STAT.defCap}%)`, pt('pdef', '%'), '#7FE0F0'],
            ['치명타', fm(ST.crit) + '% · ×' + fm(ST.critD), '치명타 확률 · 치명타 피해 배수', pt('crit', '%'), '#FFD23F'],
            ['마법 쿨타임', '−' + fm((1 - cdK()) * 100) + '%', '마법 다시 쓰는 시간 (여러 개면 곱해서 줄어요)', [rebCd() ? `<em class="s">환생 −${fm(rebCd())}%</em>` : '', ST.swordOn ? `<em class="g">검 −${fm(D.STAT.sword.cdCut * 100)}%</em>` : '', ST.setCdCut ? `<em class="g">세트 −${fm(ST.setCdCut)}%</em>` : ''].filter(Boolean).join(' · ') || '—', '#5CF0E0'],   // v305
            ['골드 · 경험치', `+${fm(ST.goldP || 0)}% · +${fm(ST.expP || 0)}%`, '장비 옵션으로만 올라요', '', '#FFE45C']
          ];
          h += `<div class="rg-detailgrid">${rows.map(([n, v, d2, parts, c2]) => `<div style="--c:${c2}"><span style="color:${c2}">${n}</span><b>${v}</b>${d2 ? `<small>${d2}</small>` : ''}${parts ? `<small class="pt">${parts}</small>` : ''}</div>`).join('')}</div>`;
          h += `<p class="sub" style="margin:10px 0 0">속성 방어 — 몬스터마다 속성이 있어요(이름 앞 동그라미). 원거리 탄·보스 공격은 그 속성 피해 + 상태 효과(화상·느려짐·기절·저주 …), 속성 방어가 높을수록 피해도 효과도 줄어요 (저항 +${fm(PT.sta.edef || 0)}% 포함, 최대 ${D.STAT.defCap}%)</p><div class="rg-defgrid">${Object.keys(ELEM).map(e => `<div style="--c:${ELEM[e].color}"><span style="color:${ELEM[e].color}">${EL_IC[e] || ''} ${ELEM[e].name}</span><b>${fm(ST.edefs[e])}%</b></div>`).join('')}</div></div>`;
        } else if (k === 'chan') {   // v104 채널 이동
          const L = chList, M = MAPBY[S.map];
          h = head('채널 이동', `${M ? M.name : '이 지도'} · 한 채널에 ${net.opt.chCap || 5}명까지. 같은 채널에 있는 사람끼리만 서로 보여요.`);
          if (!net.joined) h += '<div class="rg-fuse">서버에 들어가야 채널을 고를 수 있어요.</div><button type="button" class="btn btn-primary" data-rg2="servers">서버 고르기</button>';
          else if (!L) h += '<p class="sub">채널 인원을 불러오는 중…</p>';
          else if (L.error) h += `<div class="rg-fuse">${L.error === 'sql' ? '채널 이동 준비가 아직 안 됐어요. (관리자: supabase/rpg_chan_v104.sql 실행 필요)' : '채널 인원을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'}</div>`;
          else {
            const cap = L.cap || 5;
            h += `<div class="rg-chs">${L.rows.map(r => { const n = r.players, cur = r.ch === net.chNo, full = n >= cap && !cur, pct = Math.round(n / cap * 100), col = n >= cap ? '#FF5A5F' : n >= cap - 1 ? '#FF9A3D' : n ? '#FFD23F' : '#3DDC84';
              return `<button type="button" class="rg-srv${cur ? ' cur' : ''}" data-ch="${r.ch}" ${full || cur ? 'disabled' : ''}><b>${r.ch}채널</b>${cur ? '<em class="me">지금</em>' : n === 0 ? '<em>빈 채널</em>' : ''}<span class="bar"><i style="width:${pct}%;background:${col}"></i></span><small>${n} / ${cap}명${full ? ' · 가득' : ''}</small></button>`; }).join('')}</div>`;
            h += `<p class="sub">지금 ${L.rows.filter(r => r.players > 0).length}개 채널에 사람이 있어요. 자리가 있는 채널을 누르면 바로 옮겨요. ${L.demo ? '(체험 모드)' : ''}</p>`;
          }
        } else if (k === 'guest') {   // v203 로그인 경고
          h = `<h3 style="color:#FFD23F">⚠ 로그인하지 않았어요!</h3><div class="rg-guestwarn"><p><b>로그인하지 않고 하면 캐릭터가 계정에 저장되지 않아요.</b></p><ul><li>레벨·아이템·환생이 <b>이 컴퓨터에만</b> 잠깐 남고, 다른 컴퓨터나 다음 시간에는 이어지지 않아요.</li><li>랭킹·Skillcom Fight 카드에도 올라가지 않아요.</li><li>로그인하면 <b>내 계정 캐릭터</b>가 그대로 불러와져요.</li></ul></div><div class="rg-srvact"><button type="button" class="rg-mini" data-login>🔑 로그인하기</button><button type="button" class="rg-mini ghost" data-x>잠깐 손님으로 해 보기</button></div>`;
        } else if (k === 'servers') {   // v42 서버 고르기
          const cap = net.opt.cap, L = srvList;
          h = head('서버 고르기', '같은 서버의 같은 지도에 있는 사람이 보여요. 아이템·마법·레벨은 <b>계정에 저장</b>돼서 어느 서버에서나 그대로 이어져요.');
          if (!Hub.user) h += `<div class="rg-fuse">로그인하면 다른 사람과 함께 모험할 수 있어요.</div><button type="button" class="btn btn-primary" data-x>확인</button>`;   // v203 선생님 11/24: '혼자 하기' 없앰
          else if (!L) h += '<p class="sub">서버 인원을 불러오는 중…</p>';
          else if (L.error) h += `<div class="rg-fuse">${L.error === 'sql' ? '온라인 서버 준비가 아직 안 됐어요. (관리자: supabase/rpg_online_v42.sql 실행 필요)' : '서버 인원을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'}</div><button type="button" class="btn btn-primary" data-x>닫기</button>`;
          else {
            const rows = L.rows, low = rows.reduce((a, r) => (r.players != null && r.players < cap && (a == null || r.players < a.players) ? r : a), null);
            h += `<div class="rg-srvs"${rows.length === 1 ? ' style="grid-template-columns:minmax(0,280px)"' : ''}>${rows.map(r => { const n = r.players, full = n != null && n >= cap, pct = n == null ? 0 : Math.round(n / cap * 100), cur = net.joined && net.server === r.server;
              const busy = n != null && !full && n >= cap * 5 / 6;   // v203 선생님 11/24: 인원 숫자는 안 보임 · 50명(60의 5/6)부터 주황 · 60명(가득) 빨강
              return `<button type="button" class="rg-srv${cur ? ' cur' : ''}${full ? ' full' : busy ? ' busy' : ''}" data-srv="${r.server}" ${full && !cur ? 'disabled' : ''}><b>${net.name(r.server)}</b>${low && low.server === r.server && !cur && !busy ? '<em>추천</em>' : ''}${cur ? '<em class="me">지금</em>' : ''}${full ? '<small>가득 찼어요</small>' : busy ? '<small>사람이 많아요</small>' : ''}</button>`; }).join('')}</div>`;
            h += `<div class="rg-srvact"><button type="button" class="rg-mini" data-srv="auto">${rows.length === 1 ? net.name(rows[0].server) + ' 들어가기' : '가장 한산한 서버로 들어가기'}</button></div>`;
            h += `<p class="sub">${rows.length === 1 ? `서버 하나에 모두 모여요 · 같은 지도에서는 ${net.opt.chCap || 5}명씩 채널로 나뉘어 서로 보여요.` : `한 서버에 ${cap}명까지 · 서버 ${rows.length}개.`} 몬스터와 떨어진 물건은 각자 따로예요. ${L.demo ? '(체험 모드: 같은 브라우저의 다른 탭끼리만 연결돼요)' : ''}</p>`;
          }
        } else if (k === 'dead') {
          h = `<h3>쓰러졌어요…</h3><p class="sub">경험치를 ${fmtN(paneArg.loss)} 잃었어요. (레벨은 그대로)<br>${paneArg.bs ? '🥷 부산왜성 잠입 실패! 바닷가(입구)에서 처음부터 다시 숨어들어요. 이긴 층 기록은 0/4 로 돌아가요.' : (() => { /* v318 던전에서 쓰러지면 실제로 가는 곳 이름으로 */ const M0 = G.map && G.map.M, to = M0 && M0.tg ? TG.entry : M0 && M0.sx ? SX.home : M0 && M0.ys ? YS.home : M0 && M0.jj ? JJ.home : S.home, T = MAPBY[to]; return to === S.home ? `마지막으로 들른 마을(${T.name})의 이장 댁 앞에서 다시 시작해요.` : `${T ? T.name : '마을'}에서 다시 시작해요.`; })()}</p><button type="button" class="btn btn-primary" data-revive>${paneArg.bs ? '부산포 바닷가에서 다시 시작' : '마을에서 다시 시작'}</button>`;
          // v145 증발한 장비 (부활 버튼 바로 아래 · 그림과 함께)
          const gone = paneArg.gone || [];
          if (!paneArg.risk) h += `<p class="rg-vanish-note">💚 사냥터 1~100 에서는 쓰러져도 장비가 사라지지 않아요.</p>`;
          else if (!gone.length) h += `<div class="rg-vanish"><b class="t">🔥 장비 증발 위험 지역 (권장 Lv.101 이상)</b><p class="ok">다행히 사라진 장비가 없어요! (장비마다 ${Math.round((CFG.deathVanish != null ? CFG.deathVanish : 0.02) * 100)}% 확률)</p></div>`;
          else h += `<div class="rg-vanish"><b class="t">🔥 쓰러지며 장비 ${gone.length}개가 증발했어요</b><ul class="rg-list">${gone.map(g => { const it = ITEMS[g.id] || { name: '장비' }, gd = it.grade != null ? GRADE[it.grade] : null; return `<li class="rg-row">${itemIcon(g.id)}<span class="grow"><span class="nm"${gd ? ` style="color:${gd.color}"` : ''}>${it.name}${gd ? `<span class="rg-grade">${gd.name}</span>` : ''}</span><small class="wh">${g.where}</small></span></li>`; }).join('')}</ul><p class="sub2">권장 Lv.101 이상 사냥터에서는 쓰러질 때마다 착용 장비 · 가방 속 장비가 하나하나 ${Math.round((CFG.deathVanish != null ? CFG.deathVanish : 0.02) * 100)}% 확률로 사라져요.</p></div>`;
        } else if (k === 'drChoice') {   // v302 목판 고르기
          h = head('남문 밖 목판', '고니시가 세운 목판에 이렇게 적혀 있다…') + drChoiceHtml();
        } else if (k === 'orb') {   // v301 구슬 창 (7칸)
          orbSync(false); h = head('🔮 일곱 구슬', '던전마다 하나씩 · 이미 깬 던전의 구슬은 바로 받아요') + orbHtml();
          {   // v304 동래성 랭킹: 먼저 깬 10명 · 고니시를 가장 빨리 이긴 10명 (관리자 시험은 기록 안 됨)
            const esc2 = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]), K = G.drTop, fmt = v => { const d = new Date(9e12 - v); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
            if (!K && !G.drTopReq && Hub.extraTopN) { G.drTopReq = 1; Hub.extraTopN(GAME, 'dr', 10).then(r => { G.drTop = r || []; G.drTopReq = 0; if (pane === 'orb') renderPanel(); }).catch(() => { G.drTop = []; G.drTopReq = 0; if (pane === 'orb') renderPanel(); }); }
            h += '<div style="margin-top:14px">' + recPairHtml('dr', '#FF8A8A', '', '고니시를 가장 빨리 이긴 용사 10명', `<div class="rg-king10" style="border-color:#FF8A8A"><b class="tt" style="color:#FF8A8A">🏯 동래성 던전을 먼저 깬 용사 10명</b>${!K ? '<p class="sub">불러오는 중…</p>' : !K.length ? '<p class="sub">아직 아무도 고니시를 이기지 못했어요. 첫 번째 용사가 되어 보세요!</p>' : `<ol>${K.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small>${fmt(r.value)}</small></li>`).join('')}</ol>`}</div>`, fmt, esc2) + '</div>';
            if (bsOpen()) {   // v317 부산왜성 랭킹 (관리자 시험은 기록 안 됨 · 공개 전에는 열린 사람만 봄)
              const KB = G.bsTop; if (!KB && !G.bsTopReq && Hub.extraTopN) { G.bsTopReq = 1; Hub.extraTopN(GAME, 'bs', 10).then(r => { G.bsTop = r || []; G.bsTopReq = 0; if (pane === 'orb') renderPanel(); }).catch(() => { G.bsTop = []; G.bsTopReq = 0; if (pane === 'orb') renderPanel(); }); }
              h += '<div style="margin-top:14px">' + recPairHtml('bs', '#E8C547', '', '히데요시를 가장 빨리 이긴 용사 10명', `<div class="rg-king10" style="border-color:#E8C547"><b class="tt" style="color:#E8C547">🥷 부산왜성 잠입을 먼저 깬 용사 10명</b>${!KB ? '<p class="sub">불러오는 중…</p>' : !KB.length ? '<p class="sub">아직 아무도 히데요시를 이기지 못했어요. 첫 번째 용사가 되어 보세요!</p>' : `<ol>${KB.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small>${fmt(r.value)}</small></li>`).join('')}</ol>`}</div>`, fmt, esc2) + '</div>';
            }
            if (S.tgEnd || (Hub.isAdmin && Hub.isAdmin())) {   // v328 시간의 틈 요괴왕 랭킹 (관리자 시험은 기록 안 됨 · 공개 전에는 이긴 사람·관리자만 봄)
              const KT = G.tgTop; if (!KT && !G.tgTopReq && Hub.extraTopN) { G.tgTopReq = 1; Hub.extraTopN(GAME, 'tg', 10).then(r => { G.tgTop = r || []; G.tgTopReq = 0; if (pane === 'orb') renderPanel(); }).catch(() => { G.tgTop = []; G.tgTopReq = 0; if (pane === 'orb') renderPanel(); }); }
              h += '<div style="margin-top:14px">' + recPairHtml('tg', '#3DDCC0', '', '요괴왕을 가장 빨리 이긴 용사 10명', `<div class="rg-king10" style="border-color:#3DDCC0"><b class="tt" style="color:#3DDCC0">⏳ 시간을 삼킨 요괴왕을 먼저 이긴 용사 10명</b>${!KT ? '<p class="sub">불러오는 중…</p>' : !KT.length ? '<p class="sub">아직 아무도 요괴왕을 이기지 못했어요. 첫 번째 용사가 되어 「최초로 시간을 되돌린 자」가 되어 보세요!</p>' : `<ol>${KT.map((r, i) => `<li${Hub.user && r.user_id === Hub.user.id ? ' class="me"' : ''}><span class="no">${i + 1}</span><b>${esc2(r.nickname)}</b><small>${fmt(r.value)}</small></li>`).join('')}</ol>`}</div>`, fmt, esc2) + '</div>';
            }
          }
        } else if (k === 'dex') {   // v264 선생님 12/1: 메뉴 → 장비 도감 (어떤 장비 · 기본 능력 · 옵션 · 전설 기본·특별·세트)
          h = head('📖 장비 도감', '게임에 있는 모든 장비와 기본 능력·옵션을 볼 수 있어요 · ✔ = 지금 가지고 있는 것') + tabs('dex', [['nor', '⚔ 일반 장비'], ['leg', '🌟 전설(기본)'], ['sp', '🔶 전설(특별)'], ['set', '💠 전설(세트)'], ['opt', '📜 옵션']]);
          h += dexHtml(tab.dex || 'nor');
        } else if (k === 'help') {
          // v213 선생님 11/25: 도움말 = '🧭 어디로 갈까?'(초보 길잡이, 처음 보이는 탭) + '🎮 조작·규칙'(예전 도움말)
          const ht = tab.help || 'go';
          h = head('도움말', '내 아바타로 떠나는 도트 RPG') + tabs('help', [['go', '🧭 어디로 갈까?'], ['rule', '🎮 조작·규칙']]);
          if (ht === 'go') h += guideHtml() + `<div style="text-align:center;margin-top:12px"><button type="button" class="btn btn-primary" data-x>모험 시작!</button></div>`;
          else {
          h += (imgOk('key') ? `<img src="${imgOk('key').src}" alt="" style="width:100%;border-radius:10px;border:2px solid #0A0E24;margin:4px 0 10px;display:block">` : '');
          h += `<ul class="ult-rules">
            <li><b>이동</b> 방향키 · <b>공격</b> Space·J · <b>기본 마법</b> 1~4 · <b>융합 마법</b> Q W E R · <b>포션</b> Z(체력) X(마나) · <b>귀환</b> V(가까운 마을, 2분마다) · <b>도구</b> B(폭죽 등 · 가방에서 도구를 두 번 빠르게 누르거나 'B 칸에 넣기'로 바꿈 · 휴대폰은 분홍 B 버튼) · <b>펫 특수 능력</b> T(영웅·전설 펫) · <b>마법 세팅 바꾸기</b> Y(1번↔2번, 스킬 창 K 에서 세팅) · <b>가방</b> I · <b>마법 창</b> K · <b>창 닫기</b> Esc</li>
            <li>휴대폰은 화면 왼쪽을 끌면 이동(조이스틱), 오른쪽 버튼으로 공격·마법·포션·귀환(🏠). 가로로 돌리면 더 커요.</li>
            <li>지도 <b>오른쪽 끝 → 다음 지도</b>, 왼쪽 끝 → 이전 지도. 마을 → 사냥터 10곳 → 다음 마을 … 마을 하나가 10레벨씩(의주 Lv.1~10 … 동래 Lv.71~80), 마지막 부산은 Lv.80~100.</li>
            <li>문으로 걸어 들어가면 <b>건물 안</b>이에요. 안에 있는 사람에게 가까이 가면 이야기해요: <b>약방</b> 아씨 · <b>도술 서원</b> 도사(마법 배우기·융합) · <b>이장 댁</b> 이장님(무료 이동·저장). 아래 가운데 문으로 나가요.</li>
            <li>처음부터 <b>마법 화살</b>(1번 키)을 쓸 수 있어요.</li>
            <li><b>스탯</b>: 레벨이 오를 때마다 포인트 2개 — 왼쪽 위 얼굴(또는 C)을 눌러 힘(피해 +2%)·민첩(이동 속도 +0.7%)·지혜(마나 회복 +4%)·체력(최대 체력 +2%)·<b>저항</b>(물리 방어 +0.5% · 속성 방어 +0.5%)에 올려요. 스탯 최대치는 없어요 (이동 속도는 최대 +100%까지).</li>
            <li><b>펫</b>: 이장 댁에서 이장이 팔아요 (한 번 뽑기 1만 G). 가진 펫 모두의 올스탯이 더해지고, 한 마리를 데리고 다녀요(바꾸면 <b>10분 뒤</b>에 다시 바꿀 수 있어요). <b>영웅·전설 펫</b>을 데리고 다니면 <b>T</b> 로 특수 능력 — 광개토대왕 <b>사방신의 수호</b>(5초 불·물·땅·번개 무시 · 3분) · 이순신 <b>필사즉생</b>(2초 무적 · 5분) · 청룡 번개 · 주작 불 · 백호 땅 · 현무 물 3초 무시(3분) · 거북선 0.5초 무적(5분). Skillcom Fight 에서도 T. 같은 펫이 또 나오면 펫 창(P)에서 강화 (+10까지).</li>
            <li><b>환생</b>: 저승 10-5 오도전륜대왕을 이길 때마다 한 번 (최대 ${D.REBIRTH.max}번) — Lv.1 로 돌아가고 스탯 포인트 +20 · <b>마법 쿨타임 환생 1번마다 −0.5%</b> (최대 −20%) · 장비·가방·골드는 그대로 · 마법은 기본 마법만 남아요.</li>
            <li><b>죽음의 위험</b>: 사냥터 1~100 에서는 쓰러져도 경험치만 조금 잃어요. 권장 <b>Lv.101 이상</b> 사냥터(저승 관문 등)에서 쓰러지면 착용 장비 · 가방 속 장비가 하나하나 <b>2%</b> 확률로 증발해요 (쓰러진 창에 사라진 장비가 나와요).</li>
            <li><b>포인트 교환</b>: 약방의 💱 포인트 교환 탭에서 골드 <b>100 G = 사이트 포인트 1 P</b> (양쪽 모두 · 하루 방향마다 100P 까지).</li>
            <li><b>거래</b>: 온라인 서버에서 같은 지도에 있는 사람을 누르거나 가까이 가서 F → 거래 신청. 둘 다 확인을 누르면 아이템·골드가 바뀌어요.</li>
            <li>직업은 없어요. 레벨이 오르면 도술 서원에서 새 마법을 배우고, 두 원소를 섞어 <b>융합 마법</b>을 만들어요.</li>
            <li><b>마법 등급</b>(v361): 배우거나 융합할 때 테두리 색이 정해져요 — 흰 55% · <b style="color:#9AF0B0">녹</b> 28% · <b style="color:#7FC8FF">파랑</b> 12% · <b style="color:#D8A8FF">보라</b> 4% · <b style="color:#FFD23F">노랑</b> 1% (실패 20%). 한 등급마다 피해 +10% (회복·보호막 +5%). 도술 서원 「🎲 스킬 창 강화」에서 주사위 8개를 굴리면 1~4·Q~R 칸마다 −2 ~ +3 (1당 10%).</li>
            <li><b>속성 상성</b>: 몬스터마다 속성이 있어요(이름 앞 동그라미). <b>약점 속성</b> 마법은 피해 ×1.3 (‘약점!’), 같은 속성은 ×0.7. 약점: 불←물, 물←번개, 번개←땅, 땅←바람, 바람←불, 빛←번개, 어둠←빛. 원소 효과: 불 화상 · 물 느려짐 · 바람 밀어내기 · 땅 큰 피해 · 번개 기절 · 빛 체력 흡수 · <b>어둠 저주(받는 피해 +20%)</b>. 몬스터의 속성 공격도 나에게 같은 종류의 효과를 줘요(속성 방어로 줄어요).</li>
            <li>장비는 몬스터가 떨어뜨려요(보스는 꼭). 장비마다 <b>옵션</b>이 무작위로 붙어요 (예: 공격력 +12% · 물리 방어 −6%). 같은 장비라도 옵션에 따라 성능이 크게 달라져요. 또 떨어질 때마다 <b>기본 능력치</b>도 −5% ~ +5% 로 조금씩 달라요 (이름 옆 <b style="color:#9AF0B0">기본 +3%</b> 표시). 옵션 수에 따라 일반·고급·희귀·영웅, Lv.100 <b>전설</b> 장비도 있어요. 장비마다 입을 수 있는 레벨이 달라요.</li>
            <li><b>역참</b>(마을마다, 오른쪽 아래)의 역참지기에게 가까이 가면 <b>다른 마을로 한 번에</b> 이동해요. 가는 마을의 시작 레벨 이상이어야 하고, 이용료 = 거리 × 마을 번호 × ${D.STATION.feeUnit} G (예: 의주 → 평양 40 G).</li>
            <li><b>대장간</b>(마을마다)의 대장장이에게 가까이 가면 <b>강화</b>: +0 → <b>+20</b>, 1강마다 기본 능력치 +10% (+20 = 3배). 골드는 100 G 에서 두 배씩(+10 시도 51,200 G · +20 시도 약 5,243만 G), 성공 확률은 +3 까지 100% → +10 50% → +20 10%. <b>목표 단계를 누르면 한 번에 강화</b>해요: +10 까지는 실패하면 한 단계 내려가고 자동으로 다시, <b>+11 부터는 실패하면 장비가 부서져요!</b></li>
            <li>입으면 아바타 위에 보이고, 가방의 <b>장비 안보이기</b>로 그림만 숨길 수 있어요.</li>
            <li>쓰러지면 경험치가 조금 줄고 마지막 마을에서 다시 시작해요. <b>귀환 주문서</b>로 언제든 마을로 돌아갈 수 있어요.</li>
          </ul><button type="button" class="btn btn-primary" data-x>모험 시작!</button>`;
          }
        }
        panel.classList.toggle('rg-deco', !!k);   // v146 금테 꾸미기 · v164 가방·스탯 창도 같은 금테 (모든 창 통일)
        panel.classList.toggle('rg-fit', k === 'skill' || k === 'castle' || k === 'wmap' || k === 'dgtier');   // v169 마법 창: 배운 마법이 적으면 창 높이를 내용에 맞춤 (아래 빈 공간 없앰)
        panel.innerHTML = h;
        if (k === 'inv' && tab.trashAsk) panel.scrollTop = 0;   // v68 버리기 경고가 보이게
        moreChk(); requestAnimationFrame(moreChk); setTimeout(moreChk, 350);
      }
      function moreChk() { if (!panel) return; const m = !panel.hidden && panel.scrollHeight - panel.clientHeight - panel.scrollTop > 10; panel.classList.toggle('rg-more', m); }   // v236 아래로 더 있으면 안내
      function equipNow(id) {
        const it = ITEMS[id]; if (it && it.slot && (S.reb || 0) < (it.rebReq || 0)) { say(`환생 ${it.rebReq}번부터 낄 수 있어요 (지금 환생 ${S.reb || 0}번)`, 2.6); return false; }   // v358 던전 Lv2·3 전설
        if (!it || !it.slot || S.lv < it.req || !takeItem(id)) return false;
        const old = S.eq[it.slot]; if (old) addItem(old, 1);
        S.eq[it.slot] = id; restat(); markDirty(true); if (net) net.retrack(); say(`${it.name} 착용!`, 1.4); return true;
      }
      // v60 강화: 골드를 내고 확률로 +1. 실패하면 장비가 부서짐 (입고 있던 것이면 벗겨지고 사라짐)
      /* v209 한 번 두드리기: 골드를 쓰고 결과를 바로 정함 (그림은 그 뒤에 보여 줌 → 새로고침해도 결과가 안 바뀜)
       *  돌려주는 값 { ok, down, broke, en(지금 단계), from(두드리기 전), cost } · 골드가 모자라면 { nogold } */
      // v223 원석: 이번 두드림(en → en+1)에 원석을 쓰면 확률 ×1.5 (최대 100%) · 필요한 개수 = D.METEOR.need(목표 단계)
      const metNeed = en => D.METEOR.need(en + 1), enhRate = (en, met) => Math.min(100, ENH.rate[en] * (met ? D.METEOR.k : 1));
      function enhOnce(id, met) {
        const it = ITEMS[id]; if (!it || !it.uid || !S.gear[it.uid]) return null;
        const en = it.en || 0; if (en >= ENH.max) return null;
        const cost = ENH.cost(en); if (S.gold < cost) return { nogold: true, en, cost };
        const worn = Object.keys(S.eq).find(sl => S.eq[sl] === id); if (!worn && !count(id)) return null;
        const mn = met ? metNeed(en) : 0; if (mn && count('meteor') < mn) return { nomet: true, en, cost, need: mn };
        S.gold -= cost; if (mn) takeItem('meteor', mn);
        const ok = Math.random() * 100 < enhRate(en, mn > 0), g = S.gear[it.uid]; let r;
        if (ok) { g.en = en + 1; regGear(it.uid, g); r = { ok: true, en: g.en, from: en, cost, name: ITEMS[id].name, met: mn }; }
        else if (en < ENH.safeTo) { g.en = Math.max(0, en - 1); regGear(it.uid, g); r = { ok: false, down: true, en: g.en, from: en, cost, name: ITEMS[id].name }; }   // v72 안전 구간(v310 부터 +10 까지)은 실패해도 한 단계 내려감
        else { if (worn) delete S.eq[worn]; else takeItem(id, 1); delete S.gear[it.uid]; r = { ok: false, broke: true, en, from: en, cost, name: it.name, tier: it.tier }; }
        restat(); if (worn && net) net.retrack();
        return r;
      }
      /* v209 선생님 11/25: 목표 단계까지 한 번에 강화
       *  ① +ENH.safeTo(v310: +10) 까지(안전 구간)는 그림 없이 한 번에 — 실패하면 한 단계 내려가고 자동으로 다시, 골드가 모자라면 멈춤
       *  ② 그다음(v310: +11) 부터(위험 구간)는 한 단계씩: '될 듯 말 듯' 그림(2.3초) → 성공/부서짐 그림 → 성공하면 다음 단계, 실패·골드 부족·[멈추기]면 끝 */
      const ENH_IMG = n => `games/action/rpg/img/${n}.jpg?v=209`;
      let enhT = 0;
      function enhPreload() { ['fx_enh_try', 'fx_enh_ok2', 'fx_enh_break2'].forEach(n => { const im = new Image(); im.src = ENH_IMG(n); }); }
      function enhShow() {   // v209 강화 화면 다시 그리기 + 휴대폰처럼 좁은 화면에서도 그림·버튼이 보이게 스크롤
        if (pane !== 'forge') return; renderPanel();
        const box = panel.querySelector('.rg-enhrun'); if (!box || !box.children.length) return;
        const last = box.lastElementChild, first = box.firstElementChild;
        const go = () => { try { last.scrollIntoView({ block: 'nearest' }); if (first.getBoundingClientRect().top < 0) first.scrollIntoView({ block: 'start' }); } catch (e) { /* noop */ } };
        go(); box.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', go, { once: true }); });   // 그림이 늦게 뜨면 한 번 더
      }
      function enhStart(id, target) {
        const it = ITEMS[id]; if (!it || tab.fgRun) return;
        target = clamp(Math.floor(target), (it.en || 0) + 1, ENH.max);
        const R = tab.fgRun = { id, target, name: it.name, from: it.en || 0, tries: 0, ok: 0, down: 0, gold: 0, stage: 'safe', stop: false, end: '', met: !!tab.fgMet, metUsed: 0 };   // v223 met = 원석 쓰기
        enhPreload();
        const safeTop = Math.min(target, ENH.safeTo); let guard = 0;
        while (ITEMS[id] && (ITEMS[id].en || 0) < safeTop && guard++ < 3000) {
          const mn = R.met ? metNeed(ITEMS[id].en || 0) : 0, r = enhOnce(id, R.met); if (!r) break; if (r.nogold) { R.end = 'gold'; break; } if (r.nomet) { R.end = 'met'; break; }
          R.tries++; R.gold += r.cost; R.metUsed += mn; if (r.ok) R.ok++; else R.down++;
        }
        if (R.tries) { R.safe = { tries: R.tries, ok: R.ok, down: R.down, gold: R.gold, en: ITEMS[id] ? ITEMS[id].en || 0 : 0 }; save(true); markDirty(true); float(G.px, G.py - 74, `+${R.safe.en} 까지 한 번에!`, '#FFE45C', true); Fx.levelUp(G.px, G.py); }
        const en = ITEMS[id] ? ITEMS[id].en || 0 : 0;
        if (R.end || en >= target) { R.stage = 'done'; R.final = en; enhShow(); return; }
        if (R.safe) { R.stage = 'safeShow'; enhShow(); clearTimeout(enhT); enhT = setTimeout(enhRisk, 1700); }
        else enhRisk();
      }
      function enhRisk() {
        const R = tab.fgRun; if (!R) return;
        const it = ITEMS[R.id];
        if (R.stop || !it || (it.en || 0) >= R.target || pane !== 'forge') { if (it && pane !== 'forge' && !R.stop && (it.en || 0) < R.target) R.end = 'closed'; R.stage = 'done'; R.final = it ? it.en || 0 : R.final; enhShow(); return; }   // 창을 닫았으면(다른 창·거래 포함) 위험 단계는 두드리지 않음
        const mn = R.met ? metNeed(it.en || 0) : 0, rate = enhRate(it.en || 0, R.met), r = enhOnce(R.id, R.met);
        if (!r) { R.stage = 'done'; R.final = it.en || 0; R.end = R.end || 'gone'; enhShow(); return; }
        if (r.nogold) { R.end = 'gold'; R.stage = 'done'; R.final = r.en; enhShow(); return; }
        if (r.nomet) { R.end = 'met'; R.stage = 'done'; R.final = r.en; enhShow(); return; }   // v223 원석이 모자람
        R.tries++; R.gold += r.cost; R.metUsed += mn; R.cur = Object.assign({ rate }, r); R.stage = 'try';
        save(true); markDirty(true);
        enhShow();
        clearTimeout(enhT);
        enhT = setTimeout(() => {
          if (tab.fgRun !== R) return;
          R.stage = 'res';
          if (r.ok) { R.ok++; R.final = r.en; float(G.px, G.py - 74, `강화 성공! +${r.en}`, '#FFE45C', true); Fx.levelUp(G.px, G.py); G.flash = 0.2; if (r.en >= 10) say(`+${r.en} 강화 성공! 대단해요!`, 3); }
          else { R.broke = true; R.final = -1; float(G.px, G.py - 74, '쨍그랑! 부서졌어요', '#FF8A8E', true); G.shake = Math.max(G.shake, 8); Fx.death(G.px, G.py - 40, { a: D.TIER[r.tier].color, b: D.TIER[r.tier].dark, c: D.TIER[r.tier].gem, d: '#FFFFFF' }, false); tab.fgSel = null; }
          enhShow();
          enhT = setTimeout(() => {
            if (tab.fgRun !== R) return;
            if (r.ok && !R.stop && r.en < R.target && pane === 'forge') enhRisk();
            else { if (r.ok && r.en < R.target && !R.stop && pane !== 'forge') R.end = 'closed'; R.stage = 'done'; enhShow(); }
          }, r.ok ? 1300 : 1900);
        }, 2300);
      }
      function enhRunHtml(R) {
        const im = n => `<img src="${ENH_IMG(n)}" alt="">`;
        const sumSafe = R.safe ? `<div class="rg-fgsafe">⚡ <b>+${R.safe.en}</b> 까지 한 번에! 시도 ${R.safe.tries}번 · 성공 ${R.safe.ok} · 실패 ${R.safe.down}${R.safe.down ? ' (한 단계씩 내려갔다가 다시)' : ''} · ${fmtN(R.safe.gold)} G</div>` : '';
        if (R.stage === 'safeShow') return `<div class="rg-enhrun ok">${im('fx_enh_ok2')}<b>+${R.safe.en} 까지 강화 완료!</b>${sumSafe}<small class="next">이제 +${R.safe.en + 1} 도전 — 실패하면 부서져요!</small></div>`;
        if (R.stage === 'try') { const c = R.cur; return `<div class="rg-enhrun try"><div class="pic">${im('fx_enh_try')}</div><b>+${c.from + 1} 도전 중…</b><small>성공 확률 ${c.rate}% · ${fmtN(c.cost)} G</small><div class="bar"><i></i></div>${R.stop ? '<small>이번 판이 끝나면 멈춰요</small>' : '<button type="button" class="rg-mini ghost" data-fgstop>멈추기 (이번 판 뒤)</button>'}</div>`; }
        if (R.stage === 'res') { const c = R.cur; return c.ok ? `<div class="rg-enhrun ok">${im('fx_enh_ok2')}<b>강화 성공! +${c.en}</b><small>${c.name}</small>${c.en < R.target && !R.stop ? `<small class="next">다음: +${c.en + 1} 도전 (성공 ${ENH.rate[c.en]}%)</small>` : ''}</div>` : `<div class="rg-enhrun bad">${im('fx_enh_break2')}<b>강화 실패… 부서졌어요</b><small>${c.name} (+${c.from})</small></div>`; }
        // 끝 (요약)
        const fin = R.broke ? `<b class="bad">부서졌어요… (+${R.cur ? R.cur.from : R.from} 에서 +${R.cur ? R.cur.from + 1 : ''} 도전)</b>` : `<b>${R.final >= R.target ? `목표 +${R.target} 달성!` : `+${R.final} 에서 멈췄어요`}</b>`;
        const why = R.broke ? '' : R.end === 'gold' ? '<small>골드가 모자라서 멈췄어요</small>' : R.end === 'met' ? '<small>원석이 모자라서 멈췄어요</small>' : R.end === 'closed' ? '<small>창을 닫아서 멈췄어요</small>' : R.end === 'gone' ? '<small>장비가 가방에 없어서 멈췄어요</small>' : R.stop && R.final < R.target ? '<small>[멈추기]로 멈췄어요</small>' : '';
        return `<div class="rg-enhrun ${R.broke ? 'bad' : 'ok'} done">${im(R.broke ? 'fx_enh_break2' : 'fx_enh_ok2')}${fin}<small>${R.name.replace(/^\+\d+ /, '')} · +${R.from} → ${R.broke ? '부서짐' : '+' + R.final}</small>${why}<div class="rg-fgsum">시도 ${R.tries}번 · 쓴 골드 <b>${fmtN(R.gold)} G</b> · 남은 골드 ${fmtN(S.gold)} G</div><button type="button" class="rg-mini x2" data-fgok>확인</button></div>`;
      }
      function enhance(id) { const it = ITEMS[id]; if (it) enhStart(id, (it.en || 0) + 1); }   // 예전 한 단계 강화 (다른 곳에서 부를 때)
      let srvList = null, srvTimer = 0;
      let chList = null;
      async function loadChans() { if (!net) return; const L = await net.channels(); chList = L; if (pane === 'chan') renderPanel(); }
      async function moveChan(no) {
        const r = await net.moveCh(no);
        if (r.ok) { say(`${no}채널로 옮겼어요`, 2.2); closePanel(); }
        else { say(r.reason === 'full' ? `${no}채널은 가득 찼어요 (${net.opt.chCap || 5}명)` : r.reason === 'sql' ? '채널 이동 준비가 아직 안 됐어요' : '채널을 옮기지 못했어요. 잠시 뒤 다시 해 주세요', 3); loadChans(); }
      }
      async function loadServers() {
        if (!Hub.user) return;
        const L = await net.list(); srvList = L; if (pane === 'servers') renderPanel();
      }
      async function joinServer(v) {
        if (!Hub.user) return;
        if (!srvList || srvList.error) await loadServers();
        const rows = (srvList && srvList.rows) || [], cap = net.opt.cap;
        let n = +v;
        if (v === 'auto') { const ok = rows.filter(r => r.players == null || r.players < cap).sort((a, b) => (a.players || 0) - (b.players || 0)); if (!ok.length) { say('모든 서버가 가득 찼어요. 잠시 뒤 다시 해 주세요', 3); return; } n = ok[0].server; }
        if (net.joined && net.server === n) { closePanel(); return; }
        say(`${net.name(n)}에 들어가는 중…`, 2); save(true);
        const r = await net.join(n, roomKey(), S.lv);
        if (r.ok) { say(`${net.name(n)}에 들어왔어요!${r.players ? ` (지금 ${r.players}명)` : ''}`, 2.6); closePanel(); ptResume(); }   // v372 새로고침 전 파티로 다시
        else { say(r.reason === 'full' ? `${net.name(n)}은 가득 찼어요 (${cap}명). 잠시 뒤 다시 해 주세요` : r.reason === 'sql' ? '온라인 서버 준비가 아직 안 됐어요' : r.reason === 'banned' ? '이 계정은 지금 온라인에 들어갈 수 없어요' : '서버에 들어가지 못했어요. 잠시 뒤 다시 해 주세요', 3.5); loadServers(); }
      }
      panel.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.xin) xchgCalc(t.dataset.xin); });   // v145 교환 숫자
      panel.addEventListener('input', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.set) return; const k = t.dataset.set; SET[k] = +t.value; const v = panel.querySelector(`[data-setv="${k}"]`); if (v) v.textContent = setTxt(k); setApply(); setSave(); });   // v351 설정 막대
      panel.addEventListener('change', e => {
        const t = e.target;
        if (t.matches('[data-trgold]')) { const T = G.trade; if (!T || tradeLocked()) { if (T) t.value = T.mine.gold; return; } T.mine.gold = clamp(Math.floor(+t.value || 0), 0, S.gold); sendOffer(); renderPanel(); return; }
        if (t.matches('[data-ptnoinv]')) { try { localStorage.setItem('gogogogo.rpg.pnoinv', t.checked ? '1' : '0'); } catch (e2) { /* noop */ } say(t.checked ? '이제 파티 초대를 받지 않아요' : '파티 초대를 다시 받아요', 2.4); return; }   // v372
        if (t.matches('[data-ptrec]')) { if (G.party) G.party.recruit = t.checked; ptFindSync(); return; }
        if (t.matches('[data-setsel]')) { SET[t.dataset.setsel] = t.value; setSave(); setApply(); return; }   // v351
        if (t.matches('[data-setck]')) { const k = t.dataset.setck; if (k === 'bgm') { if (t.checked === BGM.isMuted()) { BGM.toggleMute(); syncBgm(); } } else if (k === 'sfx') { if (t.checked === SND.muted) sfxToggle(); } else { SET[k] = t.checked; setSave(); setApply(); } return; }   // v351
        if (t.matches('[data-god]')) { S.godOff = !t.checked; markDirty(true); say(t.checked ? '무적을 켰어요 (피해를 받지 않아요)' : '무적을 껐어요 (밸런스 시험용)', 2.5); return; }   // v176
        if (t.matches('[data-title]')) { S.title = t.value; markDirty(true); if (net) net.retrack(); renderPanel(); return; }   // v176
        if (t.matches('[data-fgmet]')) { tab.fgMet = t.checked; tab.fgAsk = null; renderPanel(); return; }   // v223 원석 쓰기
        if (t.matches('[data-stone]')) { tab.stOne = t.checked; renderPanel(); return; }   // v222 창고 한 개씩
        if (t.matches('[data-rkoff]')) { S.rkOff = t.checked; markDirty(true); if (net) net.retrack(); renderPanel(); return; }   // v245 계급 표시 끄기
        if (t.matches('[data-hide]')) { S.hide = t.checked; markDirty(); if (net) net.retrack(); renderPanel(); }
        else if (t.matches('[data-fa]')) { tab.fa = t.value; if (tab.fb === t.value || (SKILLS[tab.fb] && SKILLS[tab.fb].el === SKILLS[t.value].el)) tab.fb = null; renderPanel(); }
        else if (t.matches('[data-fb]')) { tab.fb = t.value; renderPanel(); }
      });
      panel.addEventListener('click', e => {
        { const f = e.target.closest('[data-skf]'); if (f && pane === 'skill') { tab.skf = tab.skf === f.dataset.skf ? '' : f.dataset.skf; renderPanel(); return; } }   // v217 기본/융합 판을 누르면 아래 목록 거르기 (다시 누르면 전체)
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        const d = b.dataset;
        if ('x' in d) { closePanel(); return; }
        if (d.keypick) { G.keyPick = G.keyPick === d.keypick ? null : d.keypick; b.blur(); renderPanel(); return; }   // v351 키 바꾸기
        if ('setreset' in d) { Object.assign(SET, SETD, { keys: {} }); G.keyPick = null; setSave(); setApply(); renderPanel(); say('설정을 처음대로 되돌렸어요', 2); return; }   // v351
        if ('ptmake' in d) { if (ptCreate()) { say('🎉 파티를 만들었어요! 다른 사람을 눌러 \'파티 맺기\' 하거나 신청을 기다려요', 3.5); renderPanel(); } return; }   // v372 파티
        if ('ptleave' in d) { ptLeave(); renderPanel(); return; }
        if ('ptkick' in d) { ptKick(); return; }
        if (d.ptinv) { const pp = net && net.peers.get(d.ptinv); closePanel(); if (!pp) { say('상대가 이 지도에 없어요', 2); return; } ptInvite(pp); return; }
        if ('ptyes' in d || 'ptno' in d) { const a = paneArg; pane = null; panel.hidden = true; G.paused = false; if (!a) return; if ('ptno' in d) { net.trade({ k: 'pno', to: a.cid }); return; } if (G.map && !G.room && ptDgMap(G.map.M)) { net.trade({ k: 'pbusy', to: a.cid }); say('던전·저승 안에서는 파티를 맺을 수 없어요', 3); return; } if (G.party && G.party.mate) { net.trade({ k: 'pfull', to: a.cid }); return; } if (G.party) ptEnd(); net.trade({ k: 'pyes', to: a.cid }); ptJoin(a.pid, a.lead); return; }
        if ('ptacc' in d || 'ptden' in d) { const a = paneArg; pane = null; panel.hidden = true; G.paused = false; if (!a) return; if ('ptden' in d || !G.party || G.party.mate || !ptLead()) { net.fSend({ t: 'deny', to: a.cid, why: G.party && G.party.mate ? 'full' : 'no' }); return; } G.party.kicked = null; net.fSend({ t: 'accept', to: a.cid, pid: G.party.id, lead: G.party.lead }); return; }
        if (d.ptapply) { const L = (G.ptList || []).find(s => s.cid === d.ptapply); if (!L) return; G.ptApplied = L.cid; net.fSend({ t: 'apply', to: L.cid, nick: Hub.user ? Hub.user.nickname : '손님', lv: S.lv, reb: S.reb || 0, mn: ptMapName() }); say(`${ptSafe(L.nick)}님 파티에 신청했어요…`, 3); setTimeout(() => { if (G.ptApplied === L.cid) { G.ptApplied = null; if (pane === 'party') renderPanel(); } }, 20000); renderPanel(); return; }
        if ('bsgo' in d) { const why = bsBlock(BS.entry); if (why) { say(why, 3.5); return; } closePanel(); if (dgAsk(BS.entry, { from: BS.home }, true)) return; enter(BS.entry, { from: BS.home }); return; }
        if ('dgt' in d) { const A = paneArg || {}, t = +d.dgt, k = dgKeyOf(MAPBY[A.to]); if (!k || !dgOpen(k, t)) return; A.picked = true; if (A.fee) { if (S.gold < A.fee) { say('골드가 모자라요'); return; } S.gold -= A.fee; } if (+(S.dgSel || {})[k] !== t) dgResetProg(k); S.dgSel = S.dgSel || {}; S.dgSel[k] = t; markDirty(true); closePanel(); enter(A.to, A.how); say(`${DGT.dg[k].name} Lv${t} 에 들어왔어요`, 2.6); return; }   // v358   // v309 부산진성 도원수 → 부산왜성 잠입
        if ('drc' in d) { drChoose(d.drc); return; }   // v302 목판 고르기
        if ('movie' in d) { const id = d.movie; closePanel(); playMovie(id); return; }   // v248 영상 다시 보기
        if ('rkgo' in d) { rankStart(); return; }   // v245
        if ('rkstop' in d) { rankStop(); return; }
        if ('rkbgo' in d || 'rkbstop' in d) { const a = paneArg; pane = null; panel.hidden = true; G.paused = false; if ('rkbstop' in d) rankStop(); else G.rkPass = true; enter(a.id, a.side, a.quiet); return; }   // v245
        if ('rkbno' in d) { closePanel(); return; }
        if (d.dext != null) { tab.dexT = +d.dext; renderPanel(); return; }   // v264 도감 단계
        if (d.tab) { const [k, v] = d.tab.split(':'); tab[k] = v; if (k === 'potion' && v === 'xchg') xchgLoad(); renderPanel(); return; }
        if ('yss' in d) { ysSlide(+d.yss); renderPanel(); return; }   // v172 벽화 퍼즐
        if (d.stput || d.stget) { storeMove(d.stput ? 'put' : 'get', d.stput || d.stget); renderPanel(); return; }   // v222 창고
        if ('yspz' in d) { tab.ysPz = d.yspz === '1' && pane === 'ysmural' && ysHave() >= 9 && !S.ysMural ? { b: ysShuffle(), moves: 0 } : null; renderPanel(); return; }
        if ('petdraw' in d) { petDraw(); renderPanel(); return; }   // v149 펫
        if ('peton' in d) {   // v213 선생님 11/25: 펫은 바꾸면 10분 뒤에 다시 바꿀 수 있음 (특수 능력을 번갈아 쓰지 못하게)
          const left = petSwapLeft(); if (d.peton !== S.petOn && left > 0) { say(`펫은 바꾼 뒤 10분이 지나야 다시 바꿀 수 있어요 (${mmss(left)} 남음)`, 2.4); return; }
          if (d.peton !== S.petOn) S.petSwapAt = Date.now();
          S.petOn = d.peton; markDirty(true); petNet(); renderPanel(); return; }
        if ('skset' in d) { if (+d.skset !== (S.setNo || 1)) swapSet(true); return; }   // v215 스킬 창 세팅 탭 (기다림 없이)
        if ('petsel' in d) { tab.petSel = d.petsel; tab.petEnhRes = null; renderPanel(); return; }
        if ('petenh' in d) { petEnh(d.petenh); renderPanel(); return; }
        if ('petok' in d) { tab.petEnhRes = null; renderPanel(); return; }
        if ('petbox' in d) { tab.petBoxG = d.petbox === '' ? null : +d.petbox; tab.petBoxRes = null; renderPanel(); return; }   // v312 선택 상자
        if (d.petpick) { const [g, id] = d.petpick.split(':'); petBoxOpen(+g, id); renderPanel(); return; }
        if (d.xdir) { const inp = panel.querySelector('#rg-xn-' + d.xdir); xchgDo(d.xdir, inp ? inp.value : 0); return; }   // v145 골드 ↔ 포인트 (왼쪽 g2p · 오른쪽 p2g)
        if (d.xset) { const [xd2, q] = d.xset.split(':'), inp = panel.querySelector('#rg-xn-' + xd2); if (inp) { inp.value = q; xchgCalc(xd2); } return; }
        if ('trash' in d) { tab.trash = !tab.trash; tab.trashAsk = null; tab.trashSel = []; tab.trashMulti = false; renderPanel(); return; }
        // v204 선생님 11/24: 여러 개 골라 한 번에 버리기
        if ('tsall' in d) { const f = tab.invF || 'all'; tab.trashSel = S.inv.filter(x => f === 'all' || (f === 'gear' ? !!ITEMS[x.id].slot : !ITEMS[x.id].slot)).map(x => x.id); renderPanel(); return; }
        if ('tsnone' in d) { tab.trashSel = []; renderPanel(); return; }
        if ('tsgo' in d) { if ((tab.trashSel || []).some(q => count(q))) tab.trashMulti = true; renderPanel(); return; }
        if ('tsno' in d) { tab.trashMulti = false; renderPanel(); return; }
        if ('tsdo' in d) {
          if (G.trade) say('거래 중에는 버릴 수 없어요', 2);
          else { let k2 = 0; (tab.trashSel || []).forEach(q => { const n = count(q); if (n && takeItem(q, n)) k2++; if (!count(q) && tab.invSel === q) tab.invSel = null; }); if (k2) { markDirty(true); say(`${k2}칸을 버렸어요`, 2); } }
          tab.trashSel = []; tab.trashMulti = false; tab.trash = false; renderPanel(); return;
        }
        if ('trashno' in d) { tab.trashAsk = null; tab.trash = false; renderPanel(); return; }
        if (d.trashdo) {   // v68 쓰레기통: 경고에서 '버리기'를 눌렀을 때만 지움
          const cut = d.trashdo.lastIndexOf(':'), id = d.trashdo.slice(0, cut), n = +d.trashdo.slice(cut + 1);
          if (G.trade) { say('거래 중에는 버릴 수 없어요', 2); }
          else if (takeItem(id, n)) { const nm = ITEMS[id].name; markDirty(true); say(`${nm}${n > 1 ? ' ' + n + '개' : ''}를 버렸어요`, 2); if (!count(id) && tab.invSel === id) tab.invSel = null; }
          tab.trashAsk = null; tab.trash = false; renderPanel(); return;
        }
        if (d.pick && tab.trash && pane === 'inv') {
          if (d.pick.startsWith('eq:')) say('입고 있는 장비는 벗은 뒤에 버릴 수 있어요', 2.2); else if (count(d.pick)) { const ts = tab.trashSel || (tab.trashSel = []), i = ts.indexOf(d.pick); if (i >= 0) ts.splice(i, 1); else ts.push(d.pick); }   // v204 누르면 고르기/빼기
          renderPanel(); return;
        }
        if (d.pick && pane === 'inv' && !d.pick.startsWith('eq:')) {   // v241 선생님 11/30: 가방에서 도구(폭죽·귀환·마을 이동 주문서·물약)를 두 번 빠르게 누르면 B 칸에 넣기
          const it2 = ITEMS[d.pick], now2 = performance.now(), dbl = G.pickAt && G.pickAt.id === d.pick && now2 - G.pickAt.t < 450;
          G.pickAt = { id: d.pick, t: now2 };
          if (dbl && it2 && it2.stack && TOOL_K.includes(it2.kind)) { G.pickAt = null; tab.invSel = d.pick; if ((S.tool || 'firework') !== d.pick) { S.tool = d.pick; markDirty(); } say(`${it2.name}을(를) B 칸에 넣었어요 · B 를 누르면 바로 써요`); renderPanel(); return; }
        }
        if (d.pick) { tab.invSel = tab.invSel === d.pick && !d.pick.startsWith('eq:') && !ITEMS[d.pick].stack && S.lv >= ITEMS[d.pick].req ? (equipNow(d.pick), 'eq:' + ITEMS[d.pick].slot) : d.pick; renderPanel(); return; }   // 같은 장비를 한 번 더 누르면 입기
        if (d.filt) { tab.invF = d.filt; renderPanel(); return; }
        if (d.equip) { if (equipNow(d.equip)) tab.invSel = 'eq:' + ITEMS[d.equip].slot; }
        else if (d.unequip) {
          const id = S.eq[d.unequip]; if (!id) return; if (!addItem(id, 1)) return; delete S.eq[d.unequip]; restat(); markDirty(true); if (net) net.retrack(); tab.invSel = id;
        } else if (d.use) { useItem(d.use); if (!count(d.use)) tab.invSel = null; }
        else if (d.tool) { S.tool = d.tool; markDirty(); say(`${ITEMS[d.tool].name}을(를) B 칸에 넣었어요 · B 를 누르면 바로 써요`); }   // v229
        else if (d.slot) {
          // v53: 융합 마법 id 에 ':' 가 들어 있어(fu:a+b) 예전엔 칸에 안 들어갔음 → '|' 로 나눔
          const cut = d.slot.indexOf('|'), key = d.slot.slice(0, cut), id = d.slot.slice(cut + 1), fu = key[0] === 'f', n = +key.replace('f', '');
          const arr = fu ? 'fslots' : 'slots';
          if (fu !== String(id).startsWith('fu:')) return;
          if (S[arr][n] === id) S[arr][n] = null; else { S[arr] = S[arr].map(x => (x === id ? null : x)); S[arr][n] = id; }
          markDirty();
        } else if (d.buy) {
          const [id, n] = d.buy.split(':'), it = ITEMS[id], cost = it.price * +n; if (S.gold < cost) return;
          if (addItem(id, +n)) { S.gold -= cost; markDirty(true); }
        } else if ('bagup' in d) {   // v72 가방 늘리기
          const bu = S.bagUp || 0, bc = D.BAG.cost(bu); if (bu >= D.BAG.max || S.gold < bc) return;
          S.gold -= bc; S.bagUp = bu + 1; say(`가방이 ${bagMax()}칸이 됐어요!`, 2.4); markDirty(true);
        } else if (d.sellask) { tab.sellAsk = d.sellask; tab.sellAll = false; }
        else if ('sellno' in d) { tab.sellAsk = null; }
        else if ('sellallask' in d) { tab.sellAll = true; tab.sellAsk = null; }
        else if ('sellallno' in d) { tab.sellAll = false; }
        else if ('sellall' in d) {   // v68 강화 안 한 일반 장비 한꺼번에 팔기
          if (G.trade) { say('거래 중에는 팔 수 없어요', 2); return; }
          let got = 0, n = 0; S.inv.filter(x => ITEMS[x.id].slot && !ITEMS[x.id].en && (ITEMS[x.id].grade || 0) === 0).forEach(x => { const pr = sellPrice(x.id), k = x.n; if (takeItem(x.id, k)) { got += pr * k; n += k; } });
          tab.sellAll = false; if (n) { S.gold += got; markDirty(true); say(`장비 ${n}개를 팔아 ${fmtN(got)} G 받았어요`, 2.4); }
        } else if (d.sell) {
          if (G.trade) { say('거래 중에는 팔 수 없어요', 2); return; }
          const cut = d.sell.lastIndexOf(':'), id = d.sell.slice(0, cut), n = d.sell.slice(cut + 1), pr = sellPrice(id);   // 장비 id 'g:번호' 에도 ':' 가 있어 마지막 ':' 로 나눔
          if (pr > 0 && takeItem(id, +n)) { S.gold += pr * +n; markDirty(true); say(`${fmtN(pr * +n)} G 받았어요`, 1.6); } tab.sellAsk = null;
        } else if ('mkroll' in d) {   // v361 스킬 창 강화: 주사위 8개 한 번에 (결과는 바로 저장 · 굴러가는 모습은 보여 주기만)
          if (S.gold < DICE_PRICE || tab.mkRoll) return; S.gold -= DICE_PRICE; S.slotDice = [0, 1, 2, 3, 4, 5, 6, 7].map(() => 1 + Math.floor(Math.random() * 6)); markDirty(true);
          tab.mkRoll = 1; const t0 = performance.now(), spin = () => { if (pane !== 'school' || tab.school !== 'dice') { tab.mkRoll = 0; return; } const k = (performance.now() - t0) / 900; tab.mkRoll = k >= 1 ? 0 : 1 + Math.floor(k * 8); renderPanel(); sfxDice(k >= 1); if (k < 1) setTimeout(spin, 70); else say(`스킬 창 강화! ${S.slotDice.map((f, i) => ['1', '2', '3', '4', 'Q', 'W', 'E', 'R'][i] + ' ' + dTxt(f - 3)).join(' · ')}`, 3.4); };
          spin(); return;
        } else if (d.mkre) {   // v361 등급 다시 뽑기 (같은 값 · 실패하면 그대로 · 낮게 나와도 새 등급)
          const id = d.mkre, sk = skill(id); if (!sk || !S.skills.includes(id)) return;
          const price = sk.fusion ? fusePrice(sk.fusion[0], sk.fusion[1]) : SKILLS[id].price; if (S.gold < price) return;
          S.gold -= price; const g = mgRoll(), old = mgG(id); S.mgGrade = S.mgGrade || {};
          if (g >= 0) { if (g) S.mgGrade[id] = g; else delete S.mgGrade[id]; }
          mgShow({ id, g, old, fail: g < 0 }); markDirty(true);
        } else if (d.learn) {
          const s = SKILLS[d.learn]; if (S.lv < s.lv || S.gold < s.price || S.skills.includes(s.id)) return;
          S.gold -= s.price; const g = mgRoll();   // v361 배울 때 등급 · 실패 20%
          if (g < 0) { mgShow({ id: s.id, fail: true, first: true }); markDirty(true); }
          else { S.skills.push(s.id); S.mgGrade = S.mgGrade || {}; if (g) S.mgGrade[s.id] = g; else delete S.mgGrade[s.id]; const free = S.slots.indexOf(null); if (free >= 0) S.slots[free] = s.id;
            mgShow({ id: s.id, g, first: true }); say(`'${s.name}' 배움! (${MGR[g].n} 등급)${free >= 0 ? ` ${free + 1}번 키로 써 보세요` : ' 마법 창(K)에서 칸에 넣어요'}`, 3); markDirty(true); }
        } else if ('fpair' in d) { tab.fpair = d.fpair || ''; renderPanel(); return;   // v271 융합 목록 원소 짝 거르기
        } else if (d.fown) { tab.fown = !tab.fown; renderPanel(); return;   // v271 이미 있는 융합 마법도 보기
        } else if (d.fuse) {
          const [a, bb] = d.fuse.split('+'), id = fuseId(a, bb), price = fusePrice(a, bb);
          if (S.gold < price || S.skills.includes(id) || !skill(id)) return;
          S.gold -= price; const g = mgRoll();   // v361 융합할 때 등급 · 실패 20%
          if (g < 0) { mgShow({ id, fail: true, first: true }); markDirty(true); }
          else { S.skills.push(id); S.mgGrade = S.mgGrade || {}; if (g) S.mgGrade[id] = g; else delete S.mgGrade[id]; const free = S.fslots.indexOf(null); if (free >= 0) S.fslots[free] = id;
            mgShow({ id, g, first: true }); say(`융합 성공! '${skill(id).name}' (${MGR[g].n} 등급)${free >= 0 ? ` ${FKEY[free]} 키로 써 보세요` : ' 마법 창(K)에서 Q W E R 칸에 넣어요'}`, 3); markDirty(true); }
        } else if (d.stsx) { stationSx(); return;   // v157 광개토대왕 던전 어귀로
        } else if (d.stgo) { stationGo(d.stgo); return;   // v85 역참 출발
        } else if (d.toongate) { const g = D.HELL.gates[+d.toongate - 1]; if (!g) return; pane = null; panel.hidden = true; showToon(gateCuts(g), { title: `저승 제${g.no}관문 · ${g.hell}`, go: '닫기' }); return;   // v130 관문 웹툰 다시 보기
        } else if (d.hellgo) { const id = d.hellgo, M = MAPBY[id]; if (!M || S.lv < D.MAX_LV || (M.gate - 1) * 5 + M.stage > (S.hell || 0) + 1) return; if (M.gate === 10 && M.stage === 5) { openPanel('dgtier', { to: id, how: 'L', k: 'hell' }); return; } /* v358 저승 10-5 만 단계 */ pane = null; panel.hidden = true; G.paused = false; enter(id, 'L'); return; }   // v69 저승 단계 들어가기
        else if (d.warp) { const id = d.warp; if (!count('warp') || id === S.map || !(S.visited || []).includes(id)) return; takeItem('warp'); pane = null; panel.hidden = true; G.paused = false; enter(id, 'door'); markDirty(); return; }   // v223
        else if (d.go) { const id = d.go; pane = null; panel.hidden = true; G.paused = false; enter(id, MAPBY[id].kind === 'village' ? 'door' : 'L'); return; }
        else if (d.addst) { const [q, n0] = d.addst.split(':'), n = Math.min(+n0, S.sp, statMax(S) - (S.stat[q] || 0)); if (n > 0 && S.stat[q] != null) { S.stat[q] += n; S.sp -= n; const hr = S.hp / ST.hp; restat(); if (q === 'vit') S.hp = Math.round(ST.hp * hr); markDirty(true); } }
        else if ('streset' in d) { D.STAT.keys.forEach(q => { S.sp += S.stat[q]; S.stat[q] = 0; }); restat(); markDirty(true); say('스탯 포인트를 모두 돌려받았어요. 다시 나눠 주세요', 2.4); }
        else if (d.trreq) { const pp = net.peers.get(d.trreq); if (!pp) { say('상대가 이 지도에 없어요', 2); closePanel(); return; } G.trade = { with: pp.cid, nick: pp.nick, state: 'wait' }; net.trade({ k: 'req', to: pp.cid }); pane = null; panel.hidden = true; G.paused = false; say(`${pp.nick}님에게 거래 신청을 보냈어요…`, 3); setTimeout(() => { if (G.trade && G.trade.state === 'wait' && G.trade.with === pp.cid) { G.trade = null; say('대답이 없어서 거래 신청을 취소했어요', 2.6); } }, 20000); return; }
        else if (d.tryes) { const pp = net.peers.get(d.tryes); if (!pp) { closePanel(); return; } net.trade({ k: 'yes', to: pp.cid }); startTrade(pp.cid, pp.nick); return; }
        else if (d.trno) { net.trade({ k: 'no', to: d.trno }); pane = null; panel.hidden = true; G.paused = false; return; }
        else if (d.dreq) {   // v143 결투 신청 보내기
          const pp = net.peers.get(d.dreq); if (!pp) { say('상대가 이 지도에 없어요', 2); closePanel(); return; }
          const inp = panel.querySelector('[data-dbet]'), bet = clamp(Math.floor(+(inp && inp.value) || 0), 0, 1e9); tab.dbet = bet;
          if (bet > S.gold) { say('골드가 모자라요', 2); return; }
          pane = null; panel.hidden = true; G.paused = false; askDuel(pp, bet); return;
        }
        else if (d.dyes) {   // v143 결투 수락: 배팅금을 먼저 맡기고 상대의 출발 신호(dgo)를 기다림
          const a = paneArg, pp = net.peers.get(d.dyes); if (!pp || !a || S.gold < a.bet || duelBusy()) { closePanel(); return; }
          S.gold -= a.bet; G.dpend = { with: pp.cid, nick: pp.nick, bet: a.bet, t: 0 };
          net.trade({ k: 'dyes', to: pp.cid }); pane = null; panel.hidden = true; G.paused = false; say('결투를 수락했어요! 곧 결투장으로 이동해요…', 2.6); return;
        }
        else if (d.dno) { net.trade({ k: 'dno', to: d.dno }); pane = null; panel.hidden = true; G.paused = false; return; }
        else if ('trcancel' in d) { if (tradeLocked()) return; endTrade(true); say('거래를 취소했어요', 2); return; }
        else if (d.tradd) { const T = G.trade; if (!T || tradeLocked()) return; const id = d.tradd; if (ITEMS[id] && ITEMS[id].noTrade) { say('이 물건은 거래할 수 없어요 (팔기만 돼요)', 2.6); return; } if (count(id) - (T.mine.items[id] || 0) > 0 && Object.keys(T.mine.items).filter(q => T.mine.items[q] > 0).length < 12) { T.mine.items[id] = (T.mine.items[id] || 0) + 1; sendOffer(); } }
        else if (d.trdel) { const T = G.trade; if (!T || tradeLocked()) return; T.mine.items[d.trdel] = Math.max(0, (T.mine.items[d.trdel] || 0) - 1); sendOffer(); }
        else if ('trok' in d) { const T = G.trade; if (!T || tradeLocked()) return; T.myOk = !T.myOk; if (T.myOk) { net.trade({ k: 'ok', to: T.with, key: tradeKey() }); if (T.theirOk && Hub.clientId < T.with) { tradeCommit(); return; } } else net.trade({ k: 'unok', to: T.with }); }
        else if (d.fgsel) { if (tab.fgRun) return; tab.fgSel = d.fgsel; tab.fgAsk = null; tab.fgTgt = 0; }
        else if (d.fgtgt) { if (tab.fgRun) return; tab.fgTgt = +d.fgtgt; tab.fgAsk = null; }   // v209 목표 단계 고르기
        else if (d.fgask) { tab.fgAsk = d.fgask; enhPreload(); }
        else if ('fgno' in d) { tab.fgAsk = null; }
        else if ('fgstop' in d) { if (tab.fgRun) tab.fgRun.stop = true; }
        else if ('fgok' in d) { if (tab.fgRun && !['done'].includes(tab.fgRun.stage)) return; tab.fgRun = null; tab.fgTgt = 0; }
        else if (d.fgdo) { tab.fgAsk = null; const it = ITEMS[d.fgdo]; if (it) enhStart(d.fgdo, tab.fgTgt || (it.en || 0) + 1); return; }
        else if (d.srv) { joinServer(d.srv); return; }
        else if (d.ch) { moveChan(+d.ch); return; }
        else if ('rebgo' in d) { if (!confirm(`정말 환생할까요? Lv.1로 돌아가고 배운 마법이 모두 사라져요. (환생 ${(S.reb || 0) + 1}/${D.REBIRTH.max})`)) return; doRebirth(); return; }   // v131
        else if (d.rg2) { openPanel(d.rg2); return; }
        else if ('login' in d) { closePanel(); if (window.GoOpenAuth) window.GoOpenAuth('login'); return; }   // v203 로그인 경고 → 로그인 창
        else if ('solo' in d) { if (net.joined) { net.leave(); say('혼자 하기로 바꿨어요', 2); } closePanel(); return; }
        else if ('savenow' in d) { save(true).then(ok => say(ok || !Store.online() ? '저장했어요' : '이 기기에 저장했어요 (서버 저장은 준비 중)')); return; }
        else if ('revive' in d) { G.dead = false; pane = null; panel.hidden = true; G.paused = false; restat(); S.hp = ST.hp; S.mp = ST.mp; if (G.map && G.map.M.sx) enter(SX.home, { from: SX.entry }); else if (G.map && G.map.M.ys) enter(YS.home, { from: YS.entry }); else if (G.map && G.map.M.jj) enter(JJ.home, { from: JJ.entry }); else if (G.map && G.map.M.tg) { enter(TG.entry, tgStart()); say('장영실: "괜찮은가? 시간의 틈에서는 내가 자네를 붙잡아 두겠네. 다시 가세!"', 5); } else if (G.map && G.map.M.bs) { enter(BS.entry, { from: BS.home }); say('부산왜성에서 쓰러졌어요… 바닷가부터 다시 숨어들어요 (이긴 층 0/4)', 5); } else enter(S.home, 'door'); return; }   // v150 사신의 땅에서 쓰러지면 18번 사냥터
        renderPanel();
      });
      syncBgm(); syncSfx();
      $('#rgChBtn').addEventListener('click', e => { e.currentTarget.blur(); if (!S || G.dead) return; if (pane === 'chan') closePanel(); else openPanel('chan'); });   // v104
      { const rb = el.querySelector('#rgRotate button'); if (rb) rb.addEventListener('click', e => { e.currentTarget.blur(); toggleFull(); }); }   // v331 휴대폰 세로 안내 → 크게 보기
      el.querySelector('.rg-bar').addEventListener('click', e => {
        const b = e.target.closest('[data-rg]'); if (!b || !S) return; b.blur();
        const k = b.dataset.rg;
        if (k === 'save') { save(true).then(ok => say(ok || !Store.online() ? '저장했어요' : '이 기기에 저장했어요 (서버 저장은 준비 중)')); return; }
        if (k === 'full') { toggleFull(); return; }
        if (k === 'bgm') { BGM.toggleMute(); syncBgm(); return; }
        if (k === 'sfx') { sfxToggle(); return; }   // v275 효과음 끄기·켜기   // v73 학생 의견: BGM 끌 수 있게
        if (G.dead) return;
        if (pane === k) closePanel(); else openPanel(k);
      });

      /* ================= 입력 ================= */
      const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyJ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyZ', 'KeyX', 'KeyV', 'KeyB', 'KeyT', 'KeyY', 'KeyI', 'KeyK', 'KeyC', 'KeyP', 'KeyF', 'KeyM', 'KeyG', 'Enter', 'Escape']);
      function onKey(e) {
        if (!S || !G.map) return;
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (document.querySelector('#authModal:not([hidden])')) return;
        const r = canvas.getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight - 60) return;   // 게임판이 화면에 없으면 무시
        if (!GAME_KEYS.has(e.code)) return;
        const tgShN = /^Digit[1-7]$/.test(e.code) && e.shiftKey && G.map.M && ((G.map.M.tg === 'boss' && !G.room) || awOk()) ? +e.code.slice(5) : 0;   // v328 Shift+1~7 = 요괴왕 방 구슬 단축키
        if (!tgShN && /^Digit[5-7]$/.test(e.code)) return;   // 5~7 은 Shift 와 함께 요괴왕 방에서만
        const down = e.type === 'keydown';
        if (toon) { e.preventDefault(); if (down && !e.repeat) { if (e.code === 'Escape') toonClose(); else if (e.code === 'Space' || e.code === 'Enter') { if (toon.i < toon.cuts.length) toonNext(); else toonClose(); } } return; }   // v130 웹툰 보는 중
        if (down && e.code === 'Escape') { e.preventDefault(); if (pane) closePanel(); else if (fsNow() || (cabEl() && cabEl().classList.contains('rg-max'))) toggleFull(); return; }   // v157 창이 열려 있으면 창만 닫고, 없을 때만 작게 보기 (전체 화면에서 Esc 는 kbLock 으로 게임이 받음)
        if (down && e.code === 'KeyM') { e.preventDefault(); if (G.dead || G.room) return; if (pane === 'wmap') closePanel(); else if (!pane || ['inv', 'skill', 'stat', 'pet', 'help'].includes(pane)) openPanel('wmap'); return; }   // v172 큰 지도
        if (down && (e.code === 'KeyI' || e.code === 'KeyK' || e.code === 'KeyC' || e.code === 'KeyP')) { e.preventDefault(); const k = e.code === 'KeyI' ? 'inv' : e.code === 'KeyK' ? 'skill' : e.code === 'KeyP' ? 'pet' : 'stat'; if (G.dead) return; if (pane === k) closePanel(); else if (!pane || pane === 'inv' || pane === 'skill' || pane === 'stat' || pane === 'pet' || pane === 'help') openPanel(k); return; }
        if (pane) { if (tag !== 'button') e.preventDefault(); return; }
        if (tag === 'button' && (e.code === 'Space' || e.code === 'Enter')) return;
        e.preventDefault();
        G.keys[e.code] = down;
        if (!down || e.repeat) return;
        if (tgShN) { if (G.map.M.tg === 'boss') tgKingOrb(tgShN); else awUse(tgShN); }
        else if (e.code.startsWith('Digit')) cast(+e.code.slice(5) - 1);
        else if (e.code === 'KeyQ' || e.code === 'KeyW' || e.code === 'KeyE' || e.code === 'KeyR') cast(4 + 'QWER'.indexOf(e.code[3]));
        else if (e.code === 'KeyZ') usePotion('hp');
        else if (e.code === 'KeyX') usePotion('mp');
        else if (e.code === 'KeyV') doRecall();   // v125 귀환
        else if (e.code === 'KeyB') useTool();   // v229 B 도구
        else if (e.code === 'KeyT') usePetSp();   // v213 전설 펫 특수 능력
        else if (e.code === 'KeyY') swapSet();
        else if (e.code === 'KeyG') tgOrbUse();   // v324 시간의 틈 구슬   // v215 마법 세팅 바꾸기
        else if (e.code === 'KeyF' || e.code === 'Enter') {
          if (net && net.peers.size) { let pp = null, bd = 70; net.peers.forEach(q => { const dd = Math.hypot(G.px - q.x, G.py - q.y); if (dd < bd) { bd = dd; pp = q; } }); if (pp) { askTrade(pp); return; } }
          if (G.room) { const n = (G.npcs || []).find(q => Math.hypot(G.px - q.talk.x, G.py - q.talk.y) < q.talk.r * 1.4); if (n) talk(n); return; }
          const nv = (G.npcs || []).find(q => Math.hypot(G.px - q.x, G.py - q.y) < 70); if (nv && nv.key === 'dgguard') { talk(nv); return; } /* v372 F·Enter 로도 던전 지킴이 단계 창 */ if (nv) { nv.say = pick(nv.def.lines); nv.sayT = 3.2; return; }
          const tx = Math.floor(G.px / TS); const b = G.map.doors.find(x => Math.abs(x.door.x - tx) <= 1 && Math.abs((x.door.y + 1) * TS - G.py) < 48); if (b) { G.onDoor = b; enterRoom(b); }
        }
      }
      // v351 키 바꾸기: 바꾼 키를 원래 키로 옮겨서 onKey 에 넘김 · 키를 고르는 중이면 그 키를 저장
      const onKeyM = e => {
        if (G.keyPick && e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); const id = G.keyPick; G.keyPick = null; if (e.code !== 'Escape') { const d = (KEYACT.find(a => a[0] === id) || [])[1]; Object.keys(SET.keys).forEach(k2 => { if (SET.keys[k2] === e.code) delete SET.keys[k2]; }); if (e.code === d) delete SET.keys[id]; else SET.keys[id] = e.code; setSave(); say(`${(KEYACT.find(a => a[0] === id) || [])[2]} = ${keyName(e.code)}`, 2); } if (pane === 'set') renderPanel(); return; }
        const m = keyMapNow(), to = m[e.code]; if (!to) { onKey(e); return; }
        onKey({ type: e.type, code: to, key: e.key, shiftKey: e.shiftKey, repeat: e.repeat, target: e.target, preventDefault: () => e.preventDefault(), stopPropagation: () => e.stopPropagation() });
      };
      document.addEventListener('keydown', onKeyM); document.addEventListener('keyup', onKeyM);
      const blurKeys = () => { G.keys = {}; G.btnDown = {}; if (G.joy) G.joy.on = false; };
      window.addEventListener('blur', blurKeys);

      // 터치 (캔버스 좌표로 바꿔서)
      const pts = {};
      const toC = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
      const btnAt = p => Object.keys(TB).find(k => Math.hypot(p.x - TB[k].x, p.y - TB[k].y) < TB[k].r + 10);
      canvas.addEventListener('pointerdown', e => {
        if (!S || pane) return;
        if (e.pointerType === 'touch' || e.pointerType === 'pen') G.touch = true;
        { const q0 = toC(e); if (!G.dead && menuClick(q0)) { e.preventDefault(); return; } }
        { const q = toC(e), bs = G.tgBtns; const hb = bs && !G.dead && bs.find(b => Math.hypot(q.x - b.x, q.y - b.y) < b.r); if (hb) { e.preventDefault(); if (hb.n === 'fuse') tgFuse(); else tgKingOrb(hb.n); return; } }   // v327 요괴왕 방 구슬 7칸
        { const q = toC(e), ab = G.awBtns; const hb = ab && !G.dead && ab.find(b => Math.hypot(q.x - b.x, q.y - b.y) < b.r); if (hb) { e.preventDefault(); awUse(hb.n); return; } }   // v328 구슬 각성
        { const q = toC(e), tb = G.tgBtn; if (tb && !G.dead && Math.hypot(q.x - tb.x, q.y - tb.y) < tb.r) { e.preventDefault(); tgOrbUse(); return; } }   // v324 구슬 버튼
        { const q = toC(e), fb = G.ffBtn; if (fb && G.duel && q.x >= fb.x && q.x <= fb.x + fb.w && q.y >= fb.y && q.y <= fb.y + fb.h) { e.preventDefault(); rankForfeit(); return; } }   // v357 경기 포기하기
        { const q = toC(e), db = G.drBtn; if (db && !G.dead && q.x >= db.x && q.x <= db.x + db.w && q.y >= db.y && q.y <= db.y + db.h) { e.preventDefault(); drTileUse(); return; } }   // v301 기왓장 버튼   // v173 메뉴 탭
        { const q = toC(e), mb = G.miniBox; if (mb && !G.room && !G.dead && q.x >= mb.x && q.x <= mb.x + mb.w && q.y >= mb.y && q.y <= mb.y + mb.h + 18) { e.preventDefault(); openPanel('wmap'); return; } }   // v172 작은 지도 누르기 → 큰 지도
        { const q = toC(e), b = G.ptDownBtn; if (b && G.ptDown && q.x >= b.x && q.x <= b.x + b.w && q.y >= b.y && q.y <= b.y + b.h) { e.preventDefault(); dieNow(); return; } }   // v372 부활 장소로 가기
        { const q = toC(e), pb = G.ptBox; if (pb && G.party && q.x >= pb.x && q.x <= pb.x + pb.w && q.y >= pb.y && q.y <= pb.y + pb.h) { e.preventDefault(); openPanel('party'); return; } }   // v372 파티 창
        { const q = toC(e); if (q.x < 92 && q.y < 96 && !G.dead) { e.preventDefault(); openPanel('stat'); return; }   // v43 왼쪽 위 얼굴 → 스탯 창
          if (!(G.touch && btnAt(q))) { const pp = peerAt(q); if (pp) { e.preventDefault(); askTrade(pp); return; } } }   // v44 다른 사람 누르기 → 거래
        { const q = toC(e), wb = G.setBox; if (!G.touch && wb && !G.room && q.x >= wb.x && q.x <= wb.x + wb.s && q.y >= wb.y && q.y <= wb.y + wb.s) { e.preventDefault(); swapSet(); return; } }   // v215
        { const q = toC(e), sb = G.petSpBox; if (!G.touch && sb && !G.room && q.x >= sb.x && q.x <= sb.x + sb.s && q.y >= sb.y && q.y <= sb.y + sb.s) { e.preventDefault(); usePetSp(); return; } }   // v213 특수 능력 칸 누르기
        { const q = toC(e), tb = G.toolBox; if (!G.touch && tb && !G.room && q.x >= tb.x && q.x <= tb.x + tb.s && q.y >= tb.y && q.y <= tb.y + tb.s) { e.preventDefault(); useTool(); return; } }   // v229 B 도구 칸 누르기
        { const q = toC(e), rb = G.recallBox; if (!G.touch && rb && !G.room && q.x >= rb.x && q.x <= rb.x + rb.s && q.y >= rb.y && q.y <= rb.y + rb.s) { e.preventDefault(); doRecall(); return; } }   // v125 귀환 칸 누르기
        if (!G.touch) { screenEl.focus({ preventScroll: true }); return; }
        e.preventDefault(); canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        const p = toC(e), b = btnAt(p);
        if (b) { pts[e.pointerId] = { btn: b }; G.btnDown[b] = true; if (b === 'sp') usePetSp(); else if (b === 'ss') swapSet(); else if (b === 'tl') useTool(); else if (b[0] === 's') cast(+b[1]); else if (b[0] === 'f') cast(4 + +b[1]); else if (b === 'hp' || b === 'mp') usePotion(b); else if (b === 'rc') doRecall(); return;   /* v215 sp·ss 를 먼저 (전에는 's' 로 시작해서 마법 칸으로 잘못 감) */ }
        if (SET.left ? p.x > W * 0.45 : p.x < W * 0.55) { pts[e.pointerId] = { joy: true }; G.joy = { on: true, cx: p.x, cy: p.y, vx: 0, vy: 0 }; }
      }, { passive: false });
      canvas.addEventListener('pointermove', e => {
        const s = pts[e.pointerId]; if (!s || !s.joy || !G.joy) return; e.preventDefault();
        const p = toC(e), dx = p.x - G.joy.cx, dy = p.y - G.joy.cy, l = Math.hypot(dx, dy), k = Math.min(1, l / 50);
        G.joy.vx = l ? dx / l * k : 0; G.joy.vy = l ? dy / l * k : 0;
      }, { passive: false });
      const up = e => { const s = pts[e.pointerId]; if (!s) return; if (s.btn) G.btnDown[s.btn] = false; if (s.joy && G.joy) G.joy.on = false; delete pts[e.pointerId]; };
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      const onHide = () => { if (document.hidden && S) save(true); };
      document.addEventListener('visibilitychange', onHide);
      const onUnload = () => { if (S) save(false); };
      window.addEventListener('pagehide', onUnload);

      // 휴대폰 가로(낮은 화면): 게임판 위쪽을 화면 맨 위에 맞춤 / 그 밖: 게임판과 아래 버튼이 한 화면에 보이게
      // v43 크게 보기: 게임판만 화면 가득 (가능하면 브라우저 전체 화면 + 가로 고정, 안 되면 페이지 위에 가득)
      const cabEl = () => el.querySelector('.cabinet');
      const fsNow = () => document.fullscreenElement || document.webkitFullscreenElement;
      function toggleFull() {
        const cab = cabEl(); if (!cab) return;
        if (fsNow() || cab.classList.contains('rg-max')) {
          if (fsNow()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* noop */ } }
          cab.classList.remove('rg-max'); fitFullSoon(); setTimeout(onResize, 200); return;
        }
        const req = cab.requestFullscreen || cab.webkitRequestFullscreen;
        const fallback = () => { cab.classList.add('rg-max'); fitFullSoon(); setTimeout(onResize, 100); };
        if (!req) { fallback(); return; }
        try {
          const pr = req.call(cab, { navigationUI: 'hide' });
          if (pr && pr.then) pr.then(() => { kbLock(true); try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* noop */ } setTimeout(onResize, 200); }, fallback);
        } catch (e) { fallback(); }
        try { screenEl.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }
      // v157 전체 화면에서 Esc 를 브라우저가 가로채서 바로 작게 되던 것 → Keyboard Lock(크롬·엣지·웨일)으로 Esc 를 게임이 받음. 그래도 Esc 를 길게 누르면 브라우저가 전체 화면을 끔
      function kbLock(on) { try { const k = navigator.keyboard; if (!k) return; if (on) { if (k.lock) k.lock(['Escape']).catch(() => {}); } else if (k.unlock) k.unlock(); } catch (e) { /* noop */ } }
      /* v297 선생님 12/7 (휴대폰 크게 보기에서 위·아래 끝이 잘림): 화면 크기를 CSS(100vh) 대신 실제로 보이는 크기(visualViewport)로 재고 6% 작게 · 노치·둥근 모서리 피함 */
      function fitFull() {
        const cab = cabEl(); if (!cab || !screenEl) return;
        const on = !!(fsNow() || cab.classList.contains('rg-max'));
        if (!on) { screenEl.style.width = ''; cab.style.padding = ''; return; }
        const vv = window.visualViewport, vw = Math.min(innerWidth, vv ? vv.width : innerWidth), vh = Math.min(innerHeight, vv ? vv.height : innerHeight);
        const k = (matchMedia('(pointer: coarse)').matches ? 0.94 : 1);
        screenEl.style.width = Math.floor(Math.min(vw, vh * 16 / 9) * k) + 'px';
        cab.style.padding = 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
      }
      const fitFullSoon = () => { fitFull(); setTimeout(fitFull, 250); setTimeout(fitFull, 700); };
      window.addEventListener('resize', fitFullSoon); if (window.visualViewport) visualViewport.addEventListener('resize', fitFullSoon);
      const onFs = () => { fitFullSoon(); if (!fsNow()) kbLock(false); setTimeout(onResize, 150); const b = el.querySelector('.rg-bar [data-rg="full"] span'); if (b) b.textContent = fsNow() ? '작게 보기' : '크게 보기'; };   // v331 메뉴 그림 아이콘은 그대로 두고 글자만
      document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
      $('#rgFull').addEventListener('click', e => { e.stopPropagation(); toggleFull(); });
      function fitScreen() {
        const cab = el.querySelector('.cabinet'); if (!cab || !cab.isConnected) return;
        if (innerHeight < 520) {
          const top = document.querySelector('.top'), pos = top ? getComputedStyle(top).position : '';
          const th = top && (pos === 'sticky' || pos === 'fixed') ? top.getBoundingClientRect().bottom : 0;
          window.scrollTo(0, Math.max(0, scrollY + cab.getBoundingClientRect().top - th - 2));
        } else if (window.GoStudy && GoStudy.fitView) GoStudy.fitView(cab, el.querySelector('.rg-bar'));
      }
      const onOrient = () => setTimeout(fitScreen, 250);
      window.addEventListener('orientationchange', onOrient);

      /* ================= v134 메이커 공식 맵 불러오기 ================= */
      async function loadCustom() {
        if (!Hub.mapAll || !registerCustom) return;
        try { const rows = await Promise.race([Hub.mapAll(), new Promise(r => setTimeout(() => r(null), 5000))]); if (rows) registerCustom(rows, Hub.isAdmin && Hub.isAdmin()); }
        catch (e) { console.warn('[rpg] 메이커 지도 불러오기 실패', e.message); }
        { const ob = $('#rgOrbBtn'); if (ob) ob.hidden = !drOpen(); if (S) orbSync(); }   // v301 구슬 창 (동래성이 열린 사람만)
      }

      /* ================= v248 시작 화면 (반복 영상 · 제목 · START) + 이야기 영상 ================= */
      const TSC = { ready: false, go: false, wantGo: false, pct: 0, t0: performance.now() };
      TSC.gate = new Promise(res => { TSC.open = res; });
      const ttEl = $('#rgTitle'), ttVid = $('#rgTitleVid'), ttBtn = $('#rgStart'), ttBar = $('#rgStartBar'), ttPct = $('#rgStartPct'), ttSnd = $('#rgTitleSnd');
      function ttProgress() {
        if (TSC.go || !alive) return;
        const li = loadImages.total ? loadImages.done / loadImages.total : 0, el2 = Math.min(1, (performance.now() - TSC.t0) / 6000);   // 6초가 지나면 어차피 시작 (loadImages 6초 제한)
        TSC.pct = TSC.ready ? 100 : Math.min(99, Math.round(Math.max(li * 92, el2 * 90)));
        if (ttBar) ttBar.style.width = TSC.pct + '%';
        if (ttPct) ttPct.textContent = TSC.ready ? '준비 완료! START 를 눌러 주세요' : TSC.wantGo ? `곧 시작해요… ${TSC.pct}%` : `그림 준비 중 ${TSC.pct}%`;
        if (ttBtn) ttBtn.classList.toggle('wait', !TSC.ready);
        setTimeout(ttProgress, 150);
      }
      function ttStart() {   // START (누르면 준비가 끝났을 때 바로 · 아직이면 끝나는 순간)
        if (TSC.go) return;
        TSC.wantGo = true;
        if (!TSC.ready) { if (ttBtn) ttBtn.textContent = 'WAIT…'; ttProgress(); return; }
        TSC.go = true; if (ttVid) { ttVid.muted = true; }
        if (ttEl) { ttEl.classList.add('out'); setTimeout(() => { ttEl.hidden = true; try { ttVid.pause(); ttVid.removeAttribute('src'); ttVid.load(); } catch (e) { /* noop */ } }, 550); }
        BGM.play(); try { screenEl.focus({ preventScroll: true }); } catch (e) { /* noop */ }
        TSC.open();
      }
      if (ttBtn) ttBtn.addEventListener('click', e => { e.stopPropagation(); ttStart(); });
      if (ttSnd) ttSnd.addEventListener('click', e => { e.stopPropagation(); if (!ttVid) return; ttVid.muted = !ttVid.muted; ttSnd.textContent = ttVid.muted ? '🔇' : '🔊'; ttSnd.setAttribute('aria-label', ttVid.muted ? '소리 켜기' : '소리 끄기'); if (!ttVid.muted) ttVid.play().catch(() => {}); });
      if (ttEl) ttEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ttStart(); } });
      const ttKey = e => { if (!TSC.go && !ttEl.hidden && (e.key === 'Enter' || e.code === 'Space') && !(e.target && /input|textarea/i.test(e.target.tagName))) { e.preventDefault(); ttStart(); } };
      window.addEventListener('keydown', ttKey);
      if (ttVid) ttVid.play().catch(() => {});
      ttProgress();
      [0, 200, 800].forEach(ms => setTimeout(() => { if (!TSC.go && window.GoUpdates) GoUpdates.hide(); }, ms));   // v248 업데이트 띠는 시작 화면을 가리지 않게 → 게임이 시작되면 보여 줌
      /* 이야기 영상: id(D.MOVIES) 재생 · 끝나거나 건너뛰면 S.vid[id] = 1 (메뉴 '영상' 에서 다시 보기) */
      const mvEl = $('#rgMovie'), mvVid = $('#rgMovieVid'), mvSkip = $('#rgMovieSkip'), mvCap = $('#rgMovieCap'), mvSub = $('#rgMovieSub');
      function playMovie(id, opt) {
        opt = opt || {};
        return new Promise(res => {
          const M = (D.MOVIES || []).find(m => m.id === id); if (!M || !mvEl || !mvVid) { res(); return; }
          if (opt.once && S.vid && S.vid[id]) { res(); return; }   // v273 선생님 12/2: 던전·보스 영상은 처음 한 번만 (다시 보기는 '영상' 메뉴에서)
          const bgmWas = BGM.wanted; BGM.pause();
          mvEl.hidden = false; mvCap.textContent = opt.cap === false ? '' : M.name;
          mvSkip.textContent = M.loop ? '닫기 ✕' : opt.first ? '건너뛰기 ▶▶' : '닫기 ✕';
          mvVid.loop = !!M.loop; mvVid.muted = false; mvVid.src = 'games/action/rpg/vid/' + M.src + '?v=248';
          mvVid.play().catch(() => { mvVid.muted = true; mvVid.play().catch(() => {}); });
          let subI = -2; const subs = M.subs || [];   // v267 자막: 지금 시간에 맞는 한 줄만
          const subTick = () => { if (!mvSub) return; const t = mvVid.currentTime, i = subs.findIndex(x => t >= x.a && t < x.b); if (i === subI) return; subI = i; const x = subs[i];
            if (!x) { mvSub.hidden = true; mvSub.innerHTML = ''; return; }
            mvSub.style.setProperty('--sc', x.col || '#FFD23F'); const nk = Hub.user ? Hub.user.nickname : '나', T = v => String(v || '').replace(/\{nick\}/g, nk); mvSub.innerHTML = (x.who ? `<span class="who">${T(x.who)}${x.role ? `<small>${x.role}</small>` : ''}</span>` : '') + `<p>${T(x.text)}</p>`; mvSub.hidden = false; mvSub.style.animation = 'none'; void mvSub.offsetWidth; mvSub.style.animation = ''; };   // v270 {nick} = 내 닉네임
          mvVid.ontimeupdate = subs.length ? subTick : null;
          let done = false;
          const fin = () => {
            if (done) return; done = true;
            mvVid.onended = null; mvVid.ontimeupdate = null; if (mvSub) { mvSub.hidden = true; mvSub.innerHTML = ''; } mvSkip.onclick = null; window.removeEventListener('keydown', onK, true);
            try { mvVid.pause(); mvVid.removeAttribute('src'); mvVid.load(); } catch (e) { /* noop */ }
            mvEl.hidden = true;
            if (S) { S.vid = S.vid || {}; if (!S.vid[id]) { S.vid[id] = 1; markDirty(true); } }
            if (bgmWas) BGM.play();
            try { screenEl.focus({ preventScroll: true }); } catch (e) { /* noop */ }
            res();
          };
          const onK = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin(); } };
          window.addEventListener('keydown', onK, true);
          mvVid.onended = fin; mvSkip.onclick = e => { e.stopPropagation(); fin(); };
        });
      }
      G.movieOn = () => mvEl && !mvEl.hidden;

      /* ================= 시작 ================= */
      (async () => {
        loadingText = '그림 불러오는 중…';
        G.loadUid = (Hub.user && Hub.user.id) || null;   // v203 어느 계정으로 불러왔는지 (중간에 바뀌면 저장 안 함 · 다시 불러옴)
        const [s] = await Promise.all([loadCustom().then(() => Store.load()), loadImages(6000)]); if (!alive) return; loadingText = '';   // v134 메이커 공식 맵을 먼저 등록 (저장된 자리가 특별 지역일 수 있음)
        S = s; restat(); if (!S.hp) S.hp = ST.hp; if (!S.mp) S.mp = ST.mp;
        TSC.ready = true; if (ttBtn) ttBtn.textContent = 'START';   // v248 시작 화면: 준비 끝 → START 를 기다림 (이미 눌렀으면 바로)
        if (TSC.wantGo) ttStart();
        await TSC.gate; if (!alive) return;
        if (!S.vid || !S.vid.prologue) await playMovie('prologue', { first: true });   // v248 처음 한 번 프롤로그 (이미 하던 학생도 업데이트 뒤 한 번 · 건너뛰기 가능)
        if (!alive) return;
        if (window.GoUpdates) setTimeout(() => { if (alive) GoUpdates.show('rpg'); }, 600);   // v248
        G.touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
        if (S.tgBack && MAPBY[TG.home]) { S.tgBack = 0; const p = castleFront(TG.home); S.map = TG.home; S.x = p ? p.x : 0; S.y = p ? p.y : 0; markDirty(true); }   // v325 요괴왕을 이긴 뒤 다시 접속 = 부산진성 앞
        enter(S.map, S.x ? 'pos' : 'L');
        if (MAPBY[S.map].kind === 'field' && S.x) { /* 그 자리에서 이어서 */ }
        G.paused = false; G.playMark = S.play;
        orbSync();   // v301 이미 깬 던전 구슬 바로 받기 (동래성이 열린 사람만)
        makeNet();
        fitScreen();
        if (S.statReset) { delete S.statReset; markDirty(true); setTimeout(() => say(`스탯이 힘·민첩·지혜·체력 4가지로 바뀌었어요! 포인트 ${S.sp}개를 다시 나눠 주세요 (왼쪽 위 얼굴)`, 5), 900); }
        else if (G.touch && innerHeight < 520 && !fsNow()) setTimeout(() => say('오른쪽 위 [ ] 버튼을 누르면 화면이 크게 보여요', 3.5), 1200);
        if (!Hub.user) openPanel('guest');   // v203 선생님 11/24: 손님이면 꼭 경고 (로그인하고 플레이) — 도움말보다 먼저
        else if (!S.help) openPanel('help');
        else { G.srvAsked = true; openPanel('servers'); }
        loadRank();
        if (Hub.extraTop) Hub.extraTop(GAME, 'ys').then(t => { G.ysFirst = t ? t.user_id : ''; if (net) net.retrack(); }).catch(() => {});
        if (Hub.extraTop) Hub.extraTop(GAME, 'jj').then(t => { G.jjFirst = t ? t.user_id : ''; if (net) net.retrack(); }).catch(() => {});   // v232 '최초로 진주성 던전을 토벌한 자' (관리자 기록은 빼고 서버 1위)   // v182 '처음으로 이순신과 함께한 자'
        if (Hub.extraTop) Hub.extraTop(GAME, 'tg').then(t => { G.tgFirst = t ? t.user_id : ''; if (net) net.retrack(); }).catch(() => {});   // v328 '최초로 시간을 되돌린 자'
        if (Hub.extraTop) Hub.extraTop(GAME, 'king').then(t => { G.kingFirst = t ? t.user_id : ''; if (net) net.retrack(); if (pane === 'stat') renderPanel(); }).catch(() => {});   // v176 '최초로 광개토대왕을 죽인 자' 타이틀 (서버 기록 1위)
        if (Hub.user) Hub.myBest(GAME).then(b => { if ((b || 0) < rankScore()) submitRank(); }).catch(() => {});
        window.__rpg = { party: { create: () => ptCreate(), invite: pp => ptInvite(pp), leave: () => ptLeave(), kick: () => ptKick(), P: () => G.party, joinSrv: v => joinServer(v) }, mgRoll: () => mgRoll(), mgMul: (id, slot) => mgMul(id, slot, skill(id)), enter: (id, h) => enter(id, h || 'L'), openPanel: (k, a) => openPanel(k, a), dgAsk: (to, how) => dgAsk(to, how, true), MAPBY: () => MAPBY, dgTier: () => dgTier(), gdoom: (m, dt) => gdoomTick(m, dt), orbs: () => ORBS.map(o => [o.n, o.has()]), tgOrbs: () => tgOrbs(), SET, setApply: () => setApply(), petRoll: () => petRoll(), plockOk: k => plockOk(k), sfx: { SND, sfxHit, sfxCast, sfxBoom, sfxDice, sfxToggle, sndChain }, hitMon: (m, b, e) => hitMon(m, b, e), playMovie: (id, o) => playMovie(id, o), jjKill: m => jjKill(m), uiDmg: p => uiDmg(p), equipNow: id => equipNow(id), makeSetGear: sk => makeSetGear(sk), imugiDrop: () => imugiDrop(), gyTan: () => gyTan(), ysKill: m => ysKill(m), hellKingDrop: () => hellKingDrop(), sageMul: sk => sageMul(sk), cdK: () => cdK(), killMon: m => killMon(m), windSpd: () => windSpd(), addItem: (id, n) => addItem(id, n || 1), sasinKill: m => sasinKill(m), useItem: id => useItem(id), doRecall: () => doRecall(), die: () => die(), count: id => count(id), rankStart: () => rankStart(), rankForfeit: () => rankForfeit(), onDuel: (m, p) => onDuel(m, p), duelTick: dt => duelTick(dt), rankStop: () => rankStop(), rankLoad: () => { G.rkReq = false; return rankLoad(); }, duelLose: w => duelLose(w), restat: () => restat(), mDist: (m, x, y) => mDist(m, x, y), maskCells: m => maskCells(m), mkMon: (def, lv, b) => makeMon(def, lv, b), D, cam: () => cam, usePetSp: () => usePetSp(), petSp: () => petSp(), petSpLeft: id => petSpLeft(id), pane: () => pane, bsk: (m, k) => newSkill(m, k, Math.atan2(G.py - 24 - (m.y - m.spr.h / 2), G.px - m.x)), sxBlock: t => sxBlock(t), godsDone: () => godsDone(), roomKey: () => roomKey(), kingSwordOn: () => kingSwordOn(), petDraw, petEnh, petRates, petRoll, petSoulize: () => petSoulize(S), petBoxOpen, fixSave, petBonus: () => petBonus(S), stats: () => stats(), hitMon: (m, b, e, o) => hitMon(m, b, e, o), hitPlayer: (a, b, c2, d) => hitPlayer(a, b, c2, d), pStatus: (a, b, c2) => pStatus(a, b, c2), stationGo, rig, rigKind, rollOpts, optCount, step: dt => update(dt), drawNow: () => draw(performance.now()), usePotion, basicAttack, net: () => net, S: () => S, G: () => G, ST: () => ST, enter, enterRoom, leaveRoom, cast, gainExp, save, openPanel, closePanel, skill, addItem, renderPanel: () => renderPanel(), killMon, hitPlayer, enhance, cleanOffer, restat, pane: () => pane, sellPrice, enhStart, enhOnce, tab: () => tab, gearSt: (b, q, en) => gearSt(ITEMS[b], q, en), validGear, mkGear: (b, en, op, q) => { const u = newUid(); S.gear[u] = { b, en: en || 0, op: op || [] }; if (q) S.gear[u].q = q; const id = regGear(u, S.gear[u]); addItem(id, 1); return id; } };   // 점검(테스트)용
      })();
      raf = requestAnimationFrame(loop);
      // v248 BGM 은 시작 화면에서 START 를 누를 때 (ttStart)

      /* ---------- v53 댓글·피드백 + 서버 채팅 (같은 서버 사람끼리만) ---------- */
      const SOC = window.GoSocial, sui = { toast: A.toast, esc: A.esc, openAuth: A.openAuth, ago: A.ago || (x => x), avCanvas: A.avCanvas || (() => '') };
      const offComments = SOC ? SOC.mountComments(GAME, sui) : () => {};
      let chatSrv = -1, offChat = () => {};
      function chatSync() {
        const box = $('#rgChatBox'); if (!box || !SOC) return;
        const srv = net && net.joined ? net.server : 0; if (srv === chatSrv) return;
        chatSrv = srv; offChat(); offChat = () => {};
        if (!srv) {
          box.innerHTML = `<div class="panel chat-panel"><h3>서버 채팅</h3><p class="chat-note" style="margin:6px 0 10px">서버에 들어가면 <b>같은 서버</b>에 있는 사람끼리 채팅할 수 있어요.</p>${Hub.user ? '<button type="button" class="btn btn-sm btn-block" data-rg="servers">서버 고르기</button>' : '<button type="button" class="btn btn-sm btn-block" data-auth="login">로그인하고 서버 들어가기</button>'}</div>`;
          return;
        }
        box.innerHTML = SOC.chatHTML();
        const h3 = box.querySelector('h3'); if (h3 && h3.firstChild) h3.firstChild.textContent = net.name(srv) + ' 채팅 ';
        offChat = SOC.mountChat('rpg-s' + srv, sui);
      }
      chatSync(); const chatT = setInterval(chatSync, 1200);
      { const f = $('#rgPtForm'); if (f) f.addEventListener('submit', e => { e.preventDefault(); const i = f.querySelector('input'); ptChatSend(i.value); i.value = ''; }); }   // v372 파티 대화
      $('#rgChatBox').addEventListener('click', e => { if (e.target.closest('[data-rg="servers"]') && S) openPanel('servers'); });

      // v203 로그인 상태가 바뀌면(늦게 로그인됨·로그인·로그아웃) 그 계정 캐릭터로 다시 불러옴 — 손님 캐릭터가 계정 저장을 덮지 않게
      const guestEl = $('#rgGuest'); const showGuest = () => { if (guestEl) guestEl.hidden = !!Hub.user; }; showGuest();
      if (guestEl) guestEl.addEventListener('click', () => { if (window.GoOpenAuth) window.GoOpenAuth('login'); });
      const offUser = Hub.onChange ? Hub.onChange(u => { showGuest(); const id = (u && u.id) || null; if (alive && S && id !== G.loadUid) { say('계정이 바뀌어 캐릭터를 다시 불러와요…', 4); setTimeout(() => { if (alive) location.reload(); }, 1200); } }) : null;
      return () => {
        if (offUser) offUser();
        alive = false; cancelAnimationFrame(raf); clearInterval(srvTimer); clearInterval(chatT); offChat(); offComments();
        if (S) save(true);
        if (net) net.leave();
        document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey);
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onOrient);
        window.removeEventListener('resize', fitFullSoon); if (window.visualViewport) visualViewport.removeEventListener('resize', fitFullSoon); document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs); if (fsNow()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* noop */ } } window.removeEventListener('blur', blurKeys); window.removeEventListener('pagehide', onUnload);
        BGM.stop();
      };
    }
  };
})();

/* ---------- 게임 카드 · 첫 화면 소개 그림 (v48) — 예전에는 없어서 검은 칸으로 보였음 ----------
 *  해 질 녘 조선 마을: 노을 하늘 · 먼 산 · 이장 댁(기와) · 약방(초가) · 흙길 · 왜군 몬스터 · 글자
 *  건물 그림(img/bld_*.png)은 처음엔 없을 수 있어 도형으로 그리고, 그림이 오면 'gogo:img' 로 다시 그림 */
(function () {
  'use strict';
  const IM = {};
  function im(n) {
    let i = IM[n]; if (!i) { i = IM[n] = new Image(); i.decoding = 'async'; i.src = 'games/action/rpg/img/' + n + '.png?v=48'; i.onload = () => { try { window.dispatchEvent(new Event('gogo:img')); } catch (e) { /* noop */ } }; }
    return i.complete && i.naturalWidth ? i : null;
  }
  window.GoGames = window.GoGames || {};
  window.GoGames.rpg = {
    id: 'rpg',
    thumb(ctx, w, h) {
      // v84 카드 그림 = 선생님이 주신 그림(img/thumb.jpg). 받기 전에는 아래 도트 그림, 받으면 다시 그림
      const T = window.GoRPGThumb || (window.GoRPGThumb = Object.assign(new Image(), { src: 'games/action/rpg/img/thumb.jpg?v=84' }));
      if (T.complete && T.naturalWidth) { ctx.imageSmoothingEnabled = true; ctx.drawImage(T, 0, 0, w, h); return; }
      T.addEventListener('load', () => { try { this.thumb(ctx, w, h); } catch (e) { /* noop */ } }, { once: true });
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, '#2E2850'); sky.addColorStop(0.55, '#B8583E'); sky.addColorStop(1, '#F2A65A'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFE0A0'; ctx.beginPath(); ctx.arc(w * 0.78, h * 0.42, 13, 0, Math.PI * 2); ctx.fill();   // 해
      ctx.fillStyle = '#4A3550'; ctx.beginPath(); ctx.moveTo(0, h * 0.58); [[0.12, 0.38], [0.26, 0.5], [0.42, 0.34], [0.58, 0.5], [0.72, 0.4], [0.88, 0.52], [1, 0.44]].forEach(([x, y]) => ctx.lineTo(w * x, h * y)); ctx.lineTo(w, h * 0.62); ctx.lineTo(0, h * 0.62); ctx.fill();   // 먼 산
      ctx.fillStyle = '#5E9A4E'; ctx.fillRect(0, h * 0.6, w, h * 0.4); ctx.fillStyle = '#6DB85C'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 37) % w, h * 0.62 + ((i * 53) % Math.round(h * 0.36)), 3, 2);   // 풀밭
      ctx.fillStyle = '#C9A46A'; ctx.beginPath(); ctx.moveTo(w * 0.42, h); ctx.lineTo(w * 0.52, h * 0.62); ctx.lineTo(w * 0.6, h * 0.62); ctx.lineTo(w * 0.7, h); ctx.fill();   // 흙길
      const hall = im('bld_chief'), hut = im('bld_potion');
      if (hut) ctx.drawImage(hut, w * 0.6, h * 0.36, 82, 82 * hut.naturalHeight / hut.naturalWidth);
      else { ctx.fillStyle = '#D9B25A'; ctx.beginPath(); ctx.ellipse(w * 0.77, h * 0.55, 34, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#C8B89A'; ctx.fillRect(w * 0.66, h * 0.55, 52, 20); }
      if (hall) ctx.drawImage(hall, w * 0.02, h * 0.3, 104, 104 * hall.naturalHeight / hall.naturalWidth);
      else { ctx.fillStyle = '#3A3E48'; ctx.beginPath(); ctx.moveTo(w * 0.02, h * 0.5); ctx.lineTo(w * 0.1, h * 0.36); ctx.lineTo(w * 0.36, h * 0.36); ctx.lineTo(w * 0.44, h * 0.5); ctx.fill(); ctx.fillStyle = '#E8DCC0'; ctx.fillRect(w * 0.06, h * 0.5, w * 0.34, 24); }
      // 왜군 졸병 (도트, 삿갓 + 창) 둘
      const px = (x, y, c, ww, hh) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), ww || 3, hh || 3); };
      [[w * 0.5, h * 0.72], [w * 0.62, h * 0.8]].forEach(([x, y]) => { px(x - 6, y, '#5A5A62', 15, 3); px(x - 3, y - 3, '#5A5A62', 9, 3); px(x - 2, y + 3, '#F0C8A0', 7, 5); px(x - 3, y + 8, '#8A3A2A', 9, 9); px(x - 2, y + 17, '#4A2A20', 3, 5); px(x + 2, y + 17, '#4A2A20', 3, 5); px(x + 8, y - 8, '#7A5A3A', 2, 26); px(x + 7, y - 11, '#E8E8F0', 4, 4); });
      // 내 마법 (빛 구슬)
      const g = ctx.createRadialGradient(w * 0.36, h * 0.8, 1, w * 0.36, h * 0.8, 16); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.4, '#FFE45C'); g.addColorStop(1, 'rgba(255,228,92,0)'); ctx.fillStyle = g; ctx.fillRect(w * 0.36 - 16, h * 0.8 - 16, 32, 32);
      ctx.font = '19px "Jua", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1D2340'; ctx.strokeText('임진왜란 마법 모험', w / 2, h * 0.2); ctx.fillStyle = '#FFE45C'; ctx.fillText('임진왜란 마법 모험', w / 2, h * 0.2);
    }
  };
})();
