/* =========================================================
 * skillcom RPG — 살아가는 세상 8단계: 오일장 · 계절 살림 · 주막 소문과 사건 · 잔치와 아이들 · 물가 · 작은 부탁과 마을 친분
 *  선생님 2026-12-29 「1,2,3 넣어보자」 「4,5,6도 넣자」
 *  townsfolk.js 다음, guildui.js 앞에서 부를 것 (화면은 guildui.js 가 engine 을 만들어 씀: al)
 *
 *  서버에 적는 것 없음. 날짜와 마을 번호로 정해지는 우연(life.js hash)이라 누구에게나 같은 장날·같은 소문이 나옴
 *  장날   : 마을마다 닷새에 한 번(1·6일, 2·7일 …), 낮에만. 바로 이웃한 마을과는 날이 겹치지 않게 나눔
 *  계절   : 봄 모내기 · 여름 김매기 · 가을 추수 · 겨울 김장. 비가 오래 안 오면 가뭄, 잦으면 장마
 *  물가   : level = 계절·가뭄·장마가 채집물 값에 곱하는 수. 살 때와 팔 때 똑같이 곱함 (다르게 하면 사고팔기만으로 골드가 불어남)
 *           물약 재료는 1보다 내려가지 않게 할 것 (craft.js 의 64% 규칙)
 *  소문   : 마을마다 게임 하루에 하나. 그 사냥터에 정말 나타남. 해결하면 마을 친분 +EV
 *  저장   : S.tw (계정이 같이 씀) { f 마을 친분, e 해결한 소문, q 들어준 부탁, b 장에서 산 것, p 들른 잔치, m 맡은 전갈 } · [날, 목록] 꼴은 날이 바뀌면 비움
 * ========================================================= */
(function () {
  'use strict';
  const D = window.GoRPGData, KR = D.KOREA, VS = KR.VIL, ITEMS = D.ITEMS, VL = window.GoRPGVillage, MK = window.GoRPGMarket, FO = window.GoRPGFolk, LF = window.GoRPGLife, TF = window.GoRPGTownsfolk, CR = window.GoRPGCraft, BY = VL.BY, hash = LF.hash, H = 3600e3;
  const CFG = { CROWD: { small: 2, mid: 2, big: 1.6, cap: 1.35 }, FEE: 0.92, DRY: 1, WET: 9, DAYS: 5, EV: 10, EVPAY: 4, FAV: 6, GIFT: 5, MSG: 3, MAX: 100, PAY: 1.6, FAIR: 1.5, POT: 0.85, KEY: 'gogogogo.rpg.prices', MEMO: 24 };
  const RANK = [[0, '낯선 사이', 0, '#9AE6FF'], [20, '아는 사이', 0.03, '#7CF0A0'], [50, '정든 이웃', 0.06, '#FFD23F'], [80, '한 식구', 0.1, '#FFB0D8']], rankOf = n => RANK.reduce((a, r) => (n >= r[0] ? r : a), RANK[0]);
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  const today = t => FO.dayNo(t == null ? Date.now() : t), vn = V => VL.VN[V.id] || 0, zone = V => (LF.ZONE[V.id] == null ? 1 : LF.ZONE[V.id]), dom = d => ((d % 30) + 30) % 30 + 1, season = d => Math.floor((((d % 360) + 360) % 360) / 90), size = V => TF.sizeOf(V);

  /* ---------- 오일장 ---------- */
  let OFF = null;
  function offs() {   // 바로 이웃한 마을과 겹치지 않는 날 가운데 가장 드문 날
    if (OFF) return OFF; OFF = {}; const R = VL.roads(), c = [0, 0, 0, 0, 0];
    VS.forEach((V, i) => { const used = Object.keys(R[V.id] || {}).map(k => OFF[k]), L = [0, 1, 2, 3, 4], F = L.filter(o => !used.includes(o)), P = F.length ? F : L, h = o => c[o] + hash(i, 700 + o) * 6; const o = P.slice().sort((a, b) => h(a) - h(b))[0]; OFF[V.id] = o; c[o]++; }); return OFF;
  }
  const fairOn = (V, d) => dom(d) % 5 === offs()[V.id] % 5, fairDays = V => { const o = offs()[V.id] || 5; return `${o}일과 ${o + 5}일`; }, isDay = t => !LF.night(t == null ? Date.now() : t);
  const fairNow = V => !!V && V.kind === 'village' && isDay() && fairOn(V, today()), fairIn = (V, d) => { for (let i = 0; i < 5; i++) if (fairOn(V, d + i)) return i; return 0; };
  const crowd = (V, n) => (fairNow(V) ? Math.round(n * CFG.CROWD[size(V)]) : n);

  /* ---------- 가뭄과 장마: 지난 닷새(열다섯 때) 동안 비나 눈이 온 때 ---------- */
  const CM = {};
  function climate(z, d) { const k = z + '|' + d; if (CM[k] != null) return CM[k]; let n = 0; for (let i = d * 3 - CFG.DAYS * 3; i < d * 3; i++) if ('rhs'.includes(LF.wx(z, i))) n++; return (CM[k] = n <= CFG.DRY ? 'dry' : n >= CFG.WET && season(d) !== 3 ? 'wet' : ''); }

  /* ---------- 물가: 계절·가뭄·장마 ---------- */
  const POT = new Set(); for (let i = 1; i <= 9; i++) ['hp', 'mp'].forEach(p => (CR.potion(p + i) || []).forEach(x => POT.add(x[0])));
  const SEA = { mugwort: [1, 1, 1, 1.15], herbs: [1, 1, 1, 1.12], lotus: [1.08, 1, 1, 1.15], bamboo: [1, 1.08, 1.1, 1.15], tea: [1, 1, 1.05, 1.12], mush: [1.1, 1, 0.88, 1.12], honey: [1.08, 0.95, 0.9, 1.1], seaweed: [0.92, 1, 1.05, 1.1], cotton: [1.08, 1.05, 0.85, 1.18], salt: [1, 1.08, 1.12, 1.18], hide: [0.95, 0.9, 1.05, 1.18], cloth: [1, 0.95, 1.05, 1.12], wood: [0.95, 0.95, 1.08, 1.18], ice: [1, 1.25, 1.05, 0.82] };
  const DRY = ['mugwort', 'herbs', 'lotus', 'bamboo', 'tea', 'mush', 'honey', 'cotton'], WET = ['salt', 'seaweed', 'conch', 'wood', 'cloth'];
  function level(V, k, d) { if (!V || V.kind !== 'village') return 1; d = d == null ? today() : d; const c = climate(zone(V), d); let r = (SEA[k] || [1, 1, 1, 1])[season(d)]; if (c === 'dry' && DRY.includes(k)) r *= 1.2; if (c === 'wet' && WET.includes(k)) r *= 1.15; if (POT.has(k)) r = Math.max(1, r); if (d === today()) r *= window.GoRPGMood.foodK(V, k); return Math.round(r * 100) / 100; }   // foodK = 곡식이 모자란 마을은 먹을 것이 비쌈 (mood.js)
  const fee = (V, k) => (fairNow(V) && !POT.has(k) ? CFG.FEE : 1);   // 장날에는 사는 값이 조금 쌈 (물약 재료는 그대로)
  MK.setLevel(level, fee);
  const gatherK = M => { if (!M || M.region === 6 || M.region === 7 || M.hell) return 1; const w = LF.wxNow(LF.zoneOf(M)); return { c: 1.1, o: 1, f: 1, r: 0.9, h: 0.75, s: 0.8 }[w] || 1; };
  const GT = { c: '맑은 날이라 채집물이 10% 더 나와요', r: '비가 와서 채집물이 10% 덜 나와요', h: '큰비 때문에 채집물이 25% 덜 나와요', s: '눈이 쌓여 채집물이 20% 덜 나와요' };

  /* ---------- 소문과 사건: 그 마을에서 이웃 마을로 가는 길의 사냥터 하나 ---------- */
  const KIND = [['tiger', 0.3], ['thief', 0.27], ['swarm', 0.23], ['lost', 0.2]];
  const EV = {
    tiger: { n: '호랑이', c: '#FF9F45', say: f => `${f}에 집채만 한 호랑이가 나왔대요. 나무꾼들이 산에 들지 못하고 있어요.`, go: f => `${f}에 호랑이가 어슬렁거려요. 조심하세요!`, end: '호랑이를 물리쳤어요' },
    thief: { n: '산적', c: '#FF7A7A', say: f => `${f}에 산적이 자리를 잡고 길 가는 사람을 턴대요.`, go: f => `${f}의 산적들이 앞을 막아섰어요!`, end: '산적을 모두 물리쳤어요' },
    swarm: { n: '요괴 떼', c: '#C78BFF', say: f => `밤마다 ${f} 쪽에서 요괴 떼가 우는 소리가 들린대요.`, go: f => `${f}에 요괴 떼가 몰려 있어요!`, end: '요괴 떼를 흩어 놓았어요' },
    lost: { n: '길 잃은 사람', c: '#7CF0A0', say: f => `약초 캐러 ${f}에 간 어른이 아직 돌아오지 않았대요.`, go: f => `${f} 어딘가에서 도와 달라는 소리가 들려요`, end: '길 잃은 어른을 구했어요' }
  };
  const FLD = {}, okF = M => !!(M && M.kind === 'field' && !M.boss && !M.ship && M.mon), fields = V => { if (FLD[V.id]) return FLD[V.id]; let L = [...new Set([].concat(...Object.values(VL.roads()[V.id] || {})))].filter(f => okF(BY[f])); if (!L.length) L = window.GoRPGRegion.local(V).map(M => M.id || M).filter(f => okF(BY[f])); return (FLD[V.id] = L); };   // 막다른 마을은 둘레 사냥터
  function rumor(V, d) { const L = fields(V); if (!L.length) return null; const i = vn(V); let r = hash(d, i * 5 + 1500), k = 'lost'; for (const [a, p] of KIND) { if (r < p) { k = a; break; } r -= p; } return { v: V.id, d, k, f: L[Math.floor(hash(d, i * 5 + 1501) * L.length)] }; }
  let RD = { d: -1 }; const rumorsAt = (f, d) => { if (RD.d !== d) { RD = { d, m: {} }; VS.forEach(V => { const r = rumor(V, d); if (r) (RD.m[r.f] = RD.m[r.f] || []).push(r); }); } return RD.m[f] || []; };

  /* ---------- 마을의 잔치: 혼례 · 돌잔치 · 성년식 · 은퇴 잔치 (life.js 의 일생과 같은 날) ---------- */
  function feasts(V, d) {
    const i = vn(V), o = [], nat = FO.natOf(V), nm = (w, k) => { const L = LF.NM[nat][w]; return L[Math.floor(hash(d, i * 11 + 1600 + k) * L.length)]; };
    if (hash(d, i * 3 + 500) < 1 / LF.CFG.WED) o.push({ k: 'w', t: '혼례', a: nm(0, 1), b: nm(1, 2), s: `${jo(nm(0, 1), '과', '와')} ${nm(1, 2)}의 혼례날이에요` });
    if (hash(d, i * 3 + 501) < 1 / LF.CFG.BABY) o.push({ k: 'b', t: '아기 잔치', a: nm(1, 3), s: '아기가 태어나 온 마을이 기뻐해요' });
    LF.seats(V).forEach(([j]) => { const a = d + LF.off(i, j), c = ((a % LF.LEN) + LF.LEN) % LF.LEN, g = Math.floor(a / LF.LEN); if (c === LF.CFG.LEARN * 360) { const p = LF.person(i, j, g + 1).name; o.push({ k: 'l', t: '성년식', a: p, s: `${p}의 성년식이에요. 오늘부터 ${LF.jobName(V, j)} 견습이 돼요` }); } else if (c === 0) { const p = LF.person(i, j, g - 1).name; o.push({ k: 'e', t: '은퇴 잔치', a: p, s: `40년 동안 일한 ${LF.jobName(V, j)} ${p}의 은퇴 잔치예요` }); } });
    return o;
  }

  /* ---------- 시세 장부: 가 본 마을에서 본 값 (이 기기에만, 채집물마다 비싼 곳 셋) ---------- */
  const book = { get() { try { return JSON.parse(localStorage.getItem(CFG.KEY)) || {}; } catch (e) { return {}; } },
    note(V) { const b = book.get(), now = Date.now(); VL.KEYS.forEach(k => { const L = (b[k] || []).filter(x => x[0] !== V.id && now - x[2] < CFG.MEMO * H && BY[x[0]]); L.push([V.id, Math.round(MK.rate(V, k) * 100), now]); b[k] = L.sort((x, y) => y[1] - x[1]).slice(0, 3); }); try { localStorage.setItem(CFG.KEY, JSON.stringify(b)); } catch (e) { /* noop */ } },
    best(k, not) { const now = Date.now(); return (book.get()[k] || []).find(x => x[0] !== not && now - x[2] < CFG.MEMO * H) || null; } };

  /* ---------- 가을 논은 누렇게, 겨울 논은 그루터기만 (korvil.js 가 바닥을 그릴 때 한 번) ---------- */
  function paddy(x, f, TS) {
    const s = season(today()); if (!s) return; const X0 = f.x * TS + 4, Y0 = f.y * TS + 4, W = f.w * TS - 8, Hh = f.h * TS - 8; x.save(); x.beginPath(); x.rect(X0, Y0, W, Hh); x.clip();
    x.fillStyle = s === 1 ? 'rgba(58,140,52,.42)' : s === 2 ? 'rgba(214,160,40,.62)' : 'rgba(150,112,62,.62)'; x.fillRect(X0, Y0, W, Hh);
    for (let b = Y0 + 9, r = 0; b < Y0 + Hh; b += s === 3 ? 13 : 9, r++) for (let a = X0 + 5 + (r % 2) * 4; a < X0 + W - 2; a += 9) { const h = s === 3 ? 3 : 7 + hash(Math.round(a), r) * 4, l = (hash(r, Math.round(a)) - 0.5) * 4; x.strokeStyle = s === 1 ? (r % 2 ? '#4FA83C' : '#6CC24A') : s === 2 ? (r % 2 ? '#E8B83A' : '#F5D368') : '#C9A15A'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a - 2, b); x.lineTo(a - 2 + l, b - h); x.moveTo(a + 1, b); x.lineTo(a + 2 + l, b - h * 0.8); x.stroke(); if (s === 2) { x.fillStyle = '#FFE08A'; x.fillRect(a + l - 3, b - h - 1, 2, 3); } }
    x.restore();
  }

  /* ---------- 작은 부탁 ---------- */
  const tier = V => Math.min(8, KR.tier(V)), recOf = V => { const L = fields(V).map(f => BY[f].rec || 1); return L.length ? Math.min(...L) : 1 + tier(V) * 11; }, wageLv = n => Math.max(40, Math.round(D.F.monGold(n) * D.F.payK * 6)), wage = V => wageLv(recOf(V)), prize = r => wageLv(BY[r.f].rec || 1) * CFG.EVPAY;
  const WHY = [[['mugwort', 'herbs', 'tea', 'ginseng', 'petal'], ['어머니께 약을 달여 드리려고요.', '아이가 열이 나서 급해요.']], [['mush', 'bamboo', 'lotus', 'seaweed', 'conch', 'honey', 'salt'], ['손님이 온다는데 찬거리가 없지 뭐예요.', '저녁 국에 넣을 거리가 똑 떨어졌어요.']], [['cotton', 'cloth', 'hide', 'web', 'feather', 'fox'], ['아이 옷을 새로 지어 입히려고요.', '해진 이불을 손봐야 하는데 거리가 없네요.']], [['wood', 'vine', 'resin', 'bamboo'], ['지붕이 새서 손을 봐야 해요.', '외양간 문짝이 떨어졌지 뭐예요.']], [['stone', 'iron', 'copper', 'silver', 'sulfur', 'crystal'], ['무너진 담과 부뚜막을 손봐야 해요.', '대장간에 맡길 거리가 모자라대요.']], [[], ['꼭 필요한데 구할 길이 없어요.', '이웃에게 물어도 아무도 없대요.']]];
  function favors(V, d) {
    const i = vn(V), nat = FO.natOf(V), A = TF.ART[nat].filter(a => a[2] !== 'kid'), n = size(V) === 'small' ? 2 : 3, out = [], nb = Object.keys(VL.roads()[V.id] || {}), used = {};
    const pool = [...new Set(MK.reps(V).concat(...nb.map(v => MK.reps(BY[v])), VL.BASIC))].filter(k => VL.PRICE[k] <= 50);
    for (let q = 0; q < n; q++) {
      const h = k => hash(d * 3 + q, i * 17 + 1700 + k), a = A[Math.floor(h(1) * A.length)], L = LF.NM[nat][a[1]], who = { img: a[0], name: `${TF.ROLE[a[2]].tail === 2 ? '' : L[Math.floor(h(2) * L.length)]}` || '탁발 스님' }; let r = h(3), o = null;
      if (r < 0.2 && nb.length && !out.some(x => x.t === 'msg')) { const to = nb[Math.floor(h(4) * nb.length)]; o = { t: 'msg', to, g: wage(V) * 2, say: `${BY[to].name}에 사는 동생에게 안부를 전해 주시겠어요?` }; }
      else if (r < 0.4 && !out.some(x => x.t === 'pot')) { const id = 'hp' + (tier(V) + 1); if (ITEMS[id]) o = { t: 'pot', id, n: 2, g: Math.round(ITEMS[id].price * 2 * 1.3), say: '산에서 다친 사람이 있는데 약방까지 갈 기운이 없대요.' }; }
      if (!o) { let k = pool[Math.floor(h(5) * pool.length)]; for (let z = 0; used[k] && z < pool.length; z++) k = pool[(pool.indexOf(k) + 1) % pool.length]; used[k] = 1; const p = VL.PRICE[k], m = Math.min(8, Math.max(3, Math.round(100 / p))), W = WHY.find(w => w[0].includes(k)) || WHY[WHY.length - 1]; o = { t: 'mat', id: 'm_' + k, n: m, g: Math.round(m * p * level(V, k, d) * CFG.PAY + wage(V)), say: W[1][Math.floor(h(6) * W[1].length)] }; }
      out.push(Object.assign(o, who, { q }));
    } return out;
  }
  /* ---------- 떠돌이 장사꾼의 물건 ---------- */
  function goods(V, d) {
    const i = vn(V), R = MK.reps(V), L = VL.KEYS.filter(k => !R.includes(k) && !VL.BASIC.includes(k) && VL.PRICE[k] >= 18 && !['soul', 'clay', 'paper', 'core', 'foxbead'].includes(k)), out = []; for (let q = 0; q < 3; q++) { const k = L.splice(Math.floor(hash(d, i * 13 + 1800 + q) * L.length), 1)[0], p = VL.PRICE[k], n = p > 60 ? 1 : 5; out.push({ i: q, id: 'm_' + k, n, g: Math.ceil(p * CFG.FAIR * Math.max(1, level(V, k, d))) * n, max: 4, s: `다른 고장에서 온 귀한 물건` }); }
    const t = tier(V) + 1; ['hp', 'mp'].forEach((p, q) => { if (ITEMS[p + t]) out.push({ i: 3 + q, id: p + t, n: 10, g: Math.round(ITEMS[p + t].price * 10 * CFG.POT), max: 1, s: '묶음으로 사면 15% 싸요' }); });
    out.push({ i: 5, id: 'warp', n: 1, g: Math.round(ITEMS.warp.price * 0.8), max: 1, s: '장날에만 20% 싸요' }, { i: 6, id: 'firework', n: 5, g: Math.round(ITEMS.firework.price * 5 * 0.7), max: 1, s: '장날에만 30% 싸요' }); return out;
  }

  /* =========================== 화면 =========================== */
  const SEN = [['모내기', '모내기', '모내기', '기장 심기'], ['김매기', '김매기', '김매기', '김매기'], ['추수', '벼 베기', '추수', '수수 베기'], ['김장', '채소 절임', '배추 절임', '배추 절임']];
  const FARM = [
    [['허리 한번 펴고, 자, 줄 맞춰 모를 심읍시다!', '모가 뿌리를 잘 내려야 가을에 배부르지.', '두레가 모이니 논 한 배미가 금방이구려.'], ['피를 뽑고 나면 벼가 한결 시원해 보이지.', '땡볕에는 쉬엄쉬엄해야 하네.', '새참 올 때가 되었는데 말이야.'], ['누런 들판만 봐도 배가 부르오.', '베고 묶고 털고, 오늘은 쉴 틈이 없구려.', '첫 낟알은 조상님께 올려야지.'], []],
    ['가뭄이라 논바닥이 갈라지네. 비가 와야 할 텐데.', '물꼬를 두고 이웃끼리 다툴까 걱정이오.'], ['비가 그치질 않아 물꼬를 터 주느라 바쁘오.', '장마에 뿌리가 썩을까 걱정이구려.'], ['비 맞으며 일하면 시원하기는 하지!', '이 비가 단비라오.']];
  const FIMG = [['tf_kr2', 'tf_kr18', 'tf_kr6', 'tf_kr2'], ['tf_jp2', 'tf_jp0', 'tf_jp2', 'tf_jp22'], ['tf_cn2', 'tf_cn18', 'tf_cn2', 'tf_cn18'], ['tf_cn2', 'tf_cn18', 'tf_cn2', 'tf_cn18']], INN = ['tf_kr14', 'tf_jp14', 'tf_cn14', 'npc_ju3'], INNN = ['주막 주모', '찻집 주인', '객잔 주인', '젖차 집 주인'], MOM = ['tf_kr12', 'tf_jp12', 'tf_cn12', 'tf_cn12'], BOY = [['tf_kr4', 'tf_kr15'], ['tf_jp4', 'tf_jp15'], ['tf_cn4', 'tf_cn15'], ['npc_ju1', 'tf_cn15']], GIRL = [['tf_kr3', 'tf_kr16'], ['tf_jp3', 'tf_jp16'], ['tf_cn3', 'tf_cn16'], ['tf_cn3', 'tf_cn16']], YOUNG = [['tf_kr13', 'tf_kr23'], ['tf_jp7', 'tf_jp23'], ['tf_cn7', 'tf_cn23'], ['tf_cn7', 'tf_cn23']];
  const PEDL = [['jo_porter', 60], ['tf_jp5', 64], ['tf_cn11', 64], ['npc_ju2', 64]], STALL = [['n_kr_stall', ['떡과 엿을 파는 좌판', '옹기 좌판', '포목 좌판']], ['jp_stall', ['생선 좌판', '떡과 과자 좌판', '도자기 좌판']], ['cn_stall', ['만두 좌판', '과일 좌판', '비단 좌판']], ['cn_stall', ['젖차와 떡 좌판', '모피 좌판', '산나물 좌판']]];
  const CRY = ['싸게 드려요, 구경하고 가세요!', '오늘이 아니면 닷새 뒤에나 와요!', '덤도 넉넉히 드립니다!'];

  function engine(X, U) {   // U = guildui.js 가 넘겨주는 것 { row, nm, vName, jo, F, bar, okField }
    const { G } = X, S = () => X.S(), { row, vName, F, bar } = U; let view = 'r', run = null, ding = 0;
    const tw = () => { const s = S(); if (!s.tw || typeof s.tw !== 'object') s.tw = {}; if (!s.tw.f || typeof s.tw.f !== 'object') s.tw.f = {}; return s.tw; };
    const daily = (k, v) => { const t = tw(), d = today(); if (!Array.isArray(t[k]) || t[k][0] !== d) t[k] = [d, v]; return t[k][1]; }, done = (k, id) => daily(k, []).includes(id), mark = (k, id) => { const L = daily(k, []); if (!L.includes(id)) L.push(id); };
    const fond = v => tw().f[v] || 0, off = V => (V && V.kind === 'village' ? rankOf(fond(V.id))[2] : 0), itemN = id => X.count(id), nmOf = id => ITEMS[id].name, fName = f => (BY[f] || {}).name || '길목', fx = (t, c) => X.float(G.px, G.py - 80, t, c || '#FFE45C', true);
    function addFond(v, n) { const a = rankOf(fond(v)); tw().f[v] = Math.max(window.GoRPGStanding.CFG.LOW, Math.min(CFG.MAX, fond(v) + n)); const b = rankOf(fond(v)); if (b[2] > a[2]) G.title = { t: 0, text: `${vName(v)} 사람들과 ${jo(b[1], '이', '가')} 되었어요`, sub: `이 마을의 포션, 장비, 강화가 ${Math.round(b[2] * 100)}% 싸져요` }; X.dirty(); }
    const left = () => { const m = Math.max(1, Math.ceil((FO.T0 + (today() + 1) * 6 * H - Date.now()) / 6e4)); return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
    const hungry = V => { const s = MK.state(V); return !!(s && s.s && s.s.hun >= 1); }, party = V => (hungry(V) ? [] : feasts(V, today()));

    /* ---------- 마을에 서는 사람들 (자리는 villageui.js place 가 잡음) ---------- */
    function kids(V) {   // 자리를 맡은 일꾼의 아이: 아기 → 아이 → 견습 → 어른이 되면 자리를 물려받음
      const i = vn(V), d = today(), n = FO.natOf(V), out = [];
      LF.seats(V).forEach(([j]) => {
        const a = d + LF.off(i, j), g = Math.floor(a / LF.LEN), y = Math.floor((((a % LF.LEN) + LF.LEN) % LF.LEN) / 360), age = y - 20, pa = LF.person(i, j, g).name, ch = LF.person(i, j, g + 1), girl = LF.NM[n][1].includes(ch.name) ? 1 : 0, jb = LF.jobName(V, j); if (age < 0) return;
        if (age < 3) out.push({ name: `아기 ${jo(ch.name, '을', '를')} 업은 어머니`, img: MOM[n], h: 64, color: '#FFC0E8', lines: [`우리 ${jo(ch.name, '은', '는')} 이제 ${age + 1}살이에요.`, `부모를 닮아 크면 ${jo(jb, '이', '가')} 되려나 봐요.`, '걸음마를 막 시작했답니다.'] });
        else if (age < 16) out.push({ name: `${jb}의 아이 ${ch.name} (${age}세)`, img: (girl ? GIRL : BOY)[n][i % 2], h: 40 + Math.round(age * 1.2), color: '#FFE45C', lines: [`${jb} ${jo(pa, '이', '가')} 우리 부모님이에요!`, age < 9 ? '술래잡기하실래요?' : `저도 열여섯이 되면 ${jb} 일을 배울 거예요.`, `저는 ${age}살이에요. 작년보다 키가 컸어요!`] });
        else out.push({ name: `${jb} 견습 ${ch.name} (${age}세)`, img: YOUNG[n][girl], h: 62, color: '#9CFFD8', lines: [`${pa} 어른께 일을 배우고 있어요.`, `${20 - age > 0 ? `${20 - age}년 뒤에는` : '곧'} 제가 이 일을 물려받아요.`, '손에 익으려면 아직 멀었대요.'] });
      }); return out.sort((a, b) => (hash(d, i + a.name.length) < 0.5 ? -1 : 1)).slice(0, V.small ? 1 : 2);
    }
    function defs(V) {
      const n = FO.natOf(V), d = today(), out = [], sz = size(V), night = !isDay(), fair = fairNow(V), L = [];
      const r = rumor(V, d); out.push({ key: 'inn', name: INNN[n], img: INN[n], h: 66, color: '#FFB36B', lines: ['어서 오세요!'], nearSay: fair ? '장날이라 손님이 많네요. 쉬었다 가세요!' : r && !done('e', V.id) ? (r.k === 'lost' ? '걱정되는 소문이 있어요. 들어 보실래요?' : `${EV[r.k].n} 소문 들으셨어요?`) : '목 좀 축이고 가세요!' });
      if (!night) {
        favors(V, d).forEach(q => { if (!done('q', V.id + q.q)) out.push({ key: 'favor', fav: q.q, name: q.name, img: q.img, h: 64, color: '#9CFFD8', lines: [q.say], nearSay: '부탁이 하나 있는데요' }); });
        if (fair) { out.push({ key: 'fair', name: ['떠돌이 장돌뱅이', '떠돌이 행상', '떠돌이 장사꾼', '모피 장사꾼'][n], img: PEDL[n][0], h: PEDL[n][1], color: '#FFD23F', lines: ['구경하고 가시오!'], nearSay: '먼 고장의 귀한 물건이 있소!', mkt: 'man' }, { name: '장터 깃발', img: 'prop_flags', h: 92, color: '#FFD23F', still: true, mkt: 'flag', lines: [`${V.name} 장은 ${fairDays(V)}에 선다오`] }); STALL[n][1].slice(0, sz === 'small' ? 1 : sz === 'mid' ? 2 : 3).forEach((nm, i) => out.push({ name: nm, img: STALL[n][0], h: 92, color: '#FFE45C', still: true, mkt: 'stall', lines: CRY.slice(i).concat(CRY.slice(0, i)), nearSay: CRY[i] })); }
        party(V).slice(0, 1).forEach(p => { out.push({ key: 'party', name: p.t, img: 'prop_jars', h: 58, color: '#FFB0D8', still: true, lines: [p.s], nearSay: `${p.t}${jo(p.t, '이에요', '예요').slice(p.t.length)}. 들렀다 가세요!` }); if (p.k === 'w') out.push({ name: `신랑 ${p.a}`, img: ['tf_kr5', 'tf_jp21', 'tf_cn5', 'tf_cn7'][n], h: 66, color: '#8FE3FF', lines: ['오늘이 제 혼례날입니다!', '잘 살겠습니다. 와 주셔서 고맙습니다.'] }, { name: `신부 ${p.b}`, img: ['tf_kr23', 'tf_jp23', 'tf_cn23', 'tf_cn23'][n], h: 64, color: '#FFB0D8', lines: ['떨려서 어젯밤에 한숨도 못 잤어요.', '국수 한 그릇 드시고 가세요.'] }); out.push({ name: '잔치 풍물꾼', img: ['tf_kr19', 'tf_jp19', 'tf_cn19', 'npc_ju4'][n], h: 64, color: '#FFD23F', lines: ['경사로세, 경사로세!', '오늘 같은 날은 흥이 절로 나지!'] }); });
        out.push(...kids(V));
        if (season(d) === 3 && !hungry(V)) out.push({ name: ['김장독', '절임 항아리', '절임 항아리', '절임 항아리'][n], img: 'kr_jars', h: 52, color: '#FFB36B', still: true, lines: ['배추와 무가 그득하다'] }, { name: `${SEN[3][n]}하는 이웃`, img: ['tf_kr6', 'tf_jp22', 'tf_cn18', 'npc_ju3'][n], h: 64, color: '#FFB36B', lines: ['겨울을 나려면 이만큼은 담가야지요.', '소금 값이 올라서 걱정이에요.', '한 쪽 맛보고 가세요!'] });
        if (climate(zone(V), d) === 'dry') L.push(['비를 비는 어른', ['tf_kr8', 'tf_jp8', 'tf_cn8', 'npc_ju4'][n], ['하늘도 무심하시지. 비가 닷새째 안 오는구려.', '물이 귀하니 아껴 쓰게나.']]);
        L.forEach(([a, b, c]) => out.push({ name: a, img: b, h: 64, color: '#FFE0A0', lines: c }));
      }
      const m = tw().m; if (m && m.to === V.id && BY[m.from]) out.unshift({ key: 'favor', fav: -1, name: `${vName(m.from)} 사람의 동생`, img: YOUNG[n][1], h: 64, color: '#7CF0A0', lines: ['저를 찾으셨어요?'], nearSay: '혹시 소식을 가져오셨나요?' });
      return out;
    }
    /* 장터: 좌판·깃발·장사꾼을 넓은 빈터 한 곳에 나란히 (빈터가 없으면 place 가 세운 자리 그대로) */
    const BUY = [['값을 조금만 깎아 줘요!', '이 고등어 물이 좋네.', '장날만 기다렸다니까요.'], ['덤으로 하나만 더 주시오!', '사람이 많아 발 디딜 틈이 없구먼.'], ['국밥 한 그릇 먹고 갈까?', '아이 신을 한 켤레 사야 하는데.'], ['구경만 해도 배가 부르네요.', '저쪽 좌판이 더 싸던데요?']];
    function market(map, V) {
      const L = G.npcs.filter(n => n.def.mkt), st = L.filter(n => n.def.mkt === 'stall'); if (!st.length) return; const TS = X.TS, w = map.w, h = map.h, g = new Uint8Array(w * h), I = new Int32Array((w + 1) * (h + 1)), blk = (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x++) g[y * w + x] = 1; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 2 || y < 4 || x > w - 3 || y > h - 3 || X.solid(map, (x + 0.5) * TS, (y + 0.5) * TS)) g[y * w + x] = 1;
      (map.objs || []).forEach(o => { if (o.img && !o.flat) blk(o.x / TS, o.y / TS, (o.x + o.img.width) / TS - 1, (o.y + o.img.height) / TS - 1); }); (map.fields || []).forEach(f => blk(f.x, f.y, f.x + f.w - 1, f.y + f.h - 1)); (map.doors || []).forEach(b => blk(b.door.x - 2, b.door.y - 1, b.door.x + 2, b.door.y + 3));
      [map.startL, map.startR].filter(Boolean).forEach(p => blk(p.x / TS - 3, p.y / TS - 3, p.x / TS + 3, p.y / TS + 3)); G.npcs.forEach(n => { if (!n.def.mkt && !n.walker) blk(n.x / TS - 2, n.y / TS - 4, n.x / TS + 1, n.y / TS + 1); });
      const W = map.cityWall; if (W && W.inner) { blk(W.x0, W.y0 - 1, W.x1, W.y0 + 7); W.gates.forEach(q => { const c = (q.cut[0] + q.cut[1]) / 2, v = q.side === 'u' || q.side === 'd', x = v ? c : q.side === 'l' ? W.x0 : W.x1, y = v ? (q.side === 'u' ? W.y0 : W.y1) : c; if (v) blk(x - 4, y - 10, x + 4, y + 14); else blk(x - 10, y - 5, x + 10, y + 5); }); }   // 성벽과 성문 앞길에는 좌판을 두지 않음
      for (let y = 0; y < h; y++) for (let x = 0, q = 0; x < w; x++) { q += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + q; } const sum = (x, y, a, b) => I[(y + b) * (w + 1) + x + a] - I[y * (w + 1) + x + a] - I[(y + b) * (w + 1) + x] + I[y * (w + 1) + x];
      const c = G.npcs.find(n => n.key === 'shop' || n.shopNpc) || { x: w * TS / 2, y: h * TS / 2 }, cx = c.x / TS, cy = c.y / TS; let at = null; const N = st.length; for (const [gap, b, m] of [[4, 5, N], [3.4, 5, N], [3.2, 4, N], [3.4, 4, 2], [3.2, 3, 2], [3.2, 4, 1], [3, 3, 1]]) { if (m > N) continue; const a = Math.ceil(m * gap + (b > 4 ? 4 : 3)); let top = 1e9; for (let y = 0; y + b <= h; y++) for (let x = 0; x + a <= w; x++) { if (sum(x, y, a, b)) continue; const d = Math.hypot(x + a / 2 - cx, y + b / 2 - cy); if (d < top) { top = d; at = { x, y, a, b, gap, m }; } } if (at) break; }
      if (!at) return; const B = at.y + at.b; st.splice(at.m).forEach(n => { G.npcs = G.npcs.filter(q => q !== n); }); const x0 = (at.x + (at.b > 4 ? 3 : 2.6)) * TS, by = (B - 2.4) * TS, put = (n, x, y) => Object.assign(n, { x, y, hx: x, hy: y }); st.forEach((n, i) => put(n, x0 + (i + 0.5) * at.gap * TS, by)); L.filter(n => n.def.mkt === 'flag').forEach(n => put(n, (at.x + 1.6) * TS, by)); L.filter(n => n.def.mkt === 'man').forEach(n => { put(n, (at.x + 1.6) * TS, (B - 0.6) * TS); n.face = 1; });
      const n0 = FO.natOf(V), A = TF.ART[n0].filter(a => a[2] !== 'monk'), k = V.small ? 2 : st.length + 2; for (let i = 0; i < k; i++) { const a = A[Math.floor(hash(vn(V) * 7 + i, today() + 1900) * A.length)], x = x0 + (i + 0.4) * (st.length * at.gap * TS) / k, y = (B - 1.1 + (i % 2) * 0.6) * TS; G.npcs.push({ key: 'mk' + i, season: true, def: { name: '', img: a[0], h: a[2] === 'kid' ? 48 : 62, color: '#FFE45C', lines: i % 2 ? [''] : BUY[i / 2 % BUY.length] }, worker: true, x, y, hx: x, hy: y, face: i % 2 ? -1 : 1, ph: i, wt: 1 + i * 0.6, vx: 0, vy: 0, walker: true, range: 22, spd: 14 }); }
      map.fairAt = { x: x0 + st.length * at.gap * TS / 2, y: by + 40 };
    }
    // 논밭의 철 따라 하는 일 (봄·여름·가을 낮, 큰비가 아닐 때)
    function settle(map, V) {
      market(map, V);
      const s = season(today()), n = FO.natOf(V), TS = X.TS, w = U.wx(V); if (s === 3 || !isDay() || w === 'h' || w === 's' || !(map.fields || []).length || V.region === 5 && !V.nat) return;
      const F0 = map.fields.slice().sort((a, b) => (b.k === 13) - (a.k === 13) || b.w * b.h - a.w * a.h)[0], k = V.small ? 2 : 4, c = climate(zone(V), today()), say = FARM[0][s].concat(c === 'dry' ? FARM[1] : c === 'wet' ? FARM[2] : w === 'r' ? FARM[3] : []), rice = F0.k === 13;
      for (let i = 0; i < k; i++) { const x = (F0.x + F0.w * (i + 0.7) / (k + 0.4)) * TS, y = (F0.y + F0.h * (0.45 + (i % 2) * 0.22)) * TS; if (X.solid(map, x, y)) continue; G.npcs.push({ key: 'sf' + i, season: true, def: { name: i === 1 ? `${rice ? SEN[s][n] : '밭일'}하는 농부들` : '', img: FIMG[n][i], h: 62, color: '#D8FF8A', lines: i % 2 ? say : [''] }, worker: true, x, y, hx: x, hy: y, face: i % 2 ? -1 : 1, ph: i * 1.3, wt: 1 + i, vx: 0, vy: 0, walker: true, range: 16, spd: 12 }); }
    }

    /* ---------- 들어올 때 ---------- */
    function enter(M) {
      run = null; const map = G.map; if (M.kind === 'village') {
        setTimeout(() => { if (G.map !== map || G.dead || X.pane()) return; const p = party(M)[0], c = climate(zone(M), today()), T = []; if (fairNow(M)) T.push(`오늘은 ${M.name} 장날이에요`); if (p) T.push(p.s); if (U.festNote && U.festNote(M)) T.unshift(U.festNote(M)); if (!T.length && c) T.push(c === 'dry' ? '비가 오래 오지 않아 먹을거리와 약재 값이 올랐어요' : '장마가 길어 소금과 땔감 값이 올랐어요'); if (T.length) X.say(T.join(' · '), 4.5); }, 1800); return;
      }
      if (M.kind !== 'field' || !U.okField()) return; const r = rumorsAt(M.id, today()).find(q => !done('e', q.v)); if (r) setTimeout(() => { if (G.map === map && U.okField() && !run) begin(r, M); }, 900);
      const g = GT[LF.wxNow(LF.zoneOf(M))]; if (g && !r && gatherK(M) !== 1 && Date.now() - ding > 20 * 6e4) { ding = Date.now(); setTimeout(() => { if (G.map === map && !run) X.say(g, 3); }, 2500); }
    }

    /* ---------- 사건: 소문의 자리에 정말 나타남 ---------- */
    const mob = (M, o, def, p, hp, atk, w, h) => { const m = X.mk(Object.assign({}, M.mon, { name: def.name, kind: 'aggro' }), M.rec); Object.assign(m, { rd: w ? 'ev' : null, evk: o, nd: { def, ph: Math.random() * 6 }, x: p.x, y: p.y, hx: p.x, hy: p.y, noRespawn: true, el: null, gold: Math.round(m.gold * hp / 2), exp: Math.round(m.exp * hp / 2), atk: Math.round(m.atk * atk), spr: w ? Object.assign({}, m.spr, { w, h, wait: false }) : m.spr }); m.max = m.hp = Math.round(m.hp * hp); G.mons.push(m); return m; };
    const near = (p, i, r) => { const a = i * 2.1 + 0.6, q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.6 }; return X.solid(G.map, q.x, q.y) ? p : q; };
    function begin(r, M) {
      let p = null; for (let i = 0; i < 8 && !p; i++) { const q = X.roadSpot(360, 900) || X.roadSpot(200, 700); if (q && (i > 5 || !G.npcs.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 260))) p = q; } if (!p) return; const n = FO.natOf(M), e = EV[r.k]; run = { r, M, map: G.map, L: [], base: 0 }; G.title = { t: 0, text: `소문의 ${e.n}`, sub: `${vName(r.v)}에 떠도는 소문이 정말이었어요` }; X.say(e.go(M.name), 4.5);
      if (r.k === 'tiger') { for (let i = 1; i <= 8; i++) X.img('bs_tiger_walk' + i); ['pounce2', 'hit1', 'run1', 'run2', 'run3', 'run4'].forEach(q => X.img('bs_tiger_' + q)); run.L = [mob(M, 'tiger', { name: `${M.name} 호랑이` }, p, 9, 1.35, 108, 70)]; run.L[0].spd *= 1.25; run.L[0].r = 24; }
      else if (r.k === 'thief') { const I = [['wae_ronin', 'jo_militia', 'npc_vil4'], ['wae_ronin', 'jp_oni', 'wae_ronin'], ['npc_cn2', 'npc_cn4', 'npc_cn2'], ['npc_cn2', 'npc_cn4', 'npc_cn2']][n]; run.L = [0, 1, 2, 3].map(i => mob(M, 'thief', { name: i ? '산적' : '산적 두목', img: i ? I[i % 3] : I[0], h: i ? 64 : 78, color: '#FF9A8A' }, i ? near(p, i, 70) : p, i ? 2.5 : 5, i ? 1.1 : 1.3, i ? 50 : 60, i ? 62 : 76)); }
      else if (r.k === 'swarm') run.L = [0, 1, 2, 3, 4].map(i => mob(M, 'swarm', { name: `밤에 우는 ${M.mon.name}` }, i ? near(p, i, 80) : p, 2, 1.15));
      else { const A = ['tf_kr22', 'tf_jp22', 'tf_cn22', 'tf_cn22'][n]; G.npcs.push({ key: 'lost', def: { name: '길 잃은 어른', img: A, h: 62, color: '#7CF0A0', lines: ['거기 누구 없소?'], nearSay: '여기요! 다리를 삐어서 움직일 수가 없어요!' }, smith: true, x: p.x, y: p.y, face: 1, ph: 1, h: 62 }); }
    }
    function guard() { const n = G.npcs.find(q => q.key === 'lost'); if (!n || !run || run.r.k !== 'lost' || run.L.length) return; run.L = [0, 1, 2].map(i => mob(run.M, 'lost', { name: `굶주린 ${run.M.mon.name}` }, near(n, i, 120), 2.2, 1.1)); run.L.forEach(m => { m.aggro = true; }); X.say('숨어 있던 요괴가 달려들어요. 어른을 지켜 주세요!', 3.5); }
    function win() {
      const r = run.r, g = prize(r), M = run.M; run = null; mark('e', r.v); S().gold += g; const n = G.npcs.find(q => q.key === 'lost'); if (n) { n.key = 'saved'; n.def = Object.assign({}, n.def, { name: '구해 준 어른', nearSay: '고마워요! 이 은혜는 잊지 않을게요.', lines: ['고마워요! 이제 혼자 갈 수 있어요.'] }); n.near = false; }
      G.title = { t: 0, text: EV[r.k].end, sub: `${vName(r.v)} 사람들이 기뻐해요 · 마을 친분 +${CFG.EV}` }; addFond(r.v, CFG.EV); fx(`+${F(g)} G`); X.say(`${vName(r.v)}에서 감사의 뜻으로 ${F(g)} G를 보냈어요 · 마을 친분 ${fond(r.v)}`, 5); X.Fx.levelUp(G.px, G.py);
    }
    function tick() { if (run && G.map === run.map && run.L.length && run.L.every(m => m.dead)) win(); }
    function kill() { return false; }   // 경험치와 골드는 보통 몬스터와 같은 길로 줌 (tick 이 다 쓰러졌는지 봄)
    function drawMon(c, m, now) {
      if (m.rd !== 'ev') return false; const mv = m.aggro || Math.abs(m.wx) + Math.abs(m.wy) > 0.1, face = m.aggro ? (G.px > m.x ? 1 : -1) : m.wx < 0 ? -1 : 1; let top = 92, w = 60;
      if (m.evk === 'tiger') {
        const d = Math.hypot(G.px - m.x, G.py - m.y), k = m.flash > 0 ? 'hit1' : m.lunge > 0 || (m.aggro && d < 70) ? 'pounce' + (1 + Math.floor(now / 130) % 4) : m.aggro ? 'run' + (1 + Math.floor(now / 95) % 4) : mv ? 'walk' + (1 + Math.floor(now / 120) % 8) : 'idle' + (1 + Math.floor(now / 600) % 2), im = X.img('bs_tiger_' + k) || X.img('bs_tiger_walk1'); top = 96; w = 90;
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(m.x, m.y, 50, 11, 0, 0, Math.PI * 2); c.fill(); if (im) { const z = 84 / 225, iw = im.width * z, ih = im.height * z; c.save(); c.translate(m.x, m.y + 4); if (face < 0) c.scale(-1, 1); if (m.flash > 0) c.filter = 'brightness(1.7)'; c.imageSmoothingEnabled = true; c.drawImage(im, -iw / 2, -ih, iw, ih); c.restore(); }
        c.font = '13px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 3; c.strokeStyle = '#1D2340'; c.strokeText(m.name, m.x, m.y - top - 2); c.fillStyle = '#FFB36B'; c.fillText(m.name, m.x, m.y - top - 2);
      } else { Object.assign(m.nd, { x: m.x, y: m.y, face, moving: mv, walk: now / 1000, walker: true }); c.save(); if (m.flash > 0) c.filter = 'brightness(1.8)'; X.drawArmy(c, m.nd, now); c.restore(); top = m.nd.def.h + 26; }
      const y = m.y - top, k = Math.max(0, m.hp / m.max); c.fillStyle = '#1D2340'; c.fillRect(m.x - w / 2, y, w, 9); c.fillStyle = '#FF5A5A'; c.fillRect(m.x - w / 2 + 2, y + 2, (w - 4) * k, 5); return true;
    }

    /* ---------- 창 ---------- */
    const big = (t, c, w) => `<b style="flex:none;width:${w || 58}px;text-align:center;font-size:15px;color:${c}">${t}</b>`, fondRow = V => { const n = fond(V.id), r = rankOf(n), x = RANK[RANK.indexOf(r) + 1]; return row(`<b style="flex:none;width:58px;text-align:center;font-size:20px;color:${r[3]}">${n}</b>`, `${V.name} 사람들과의 친분 <small style="color:${r[3]};white-space:nowrap">${r[1]}</small>`, `${r[2] ? `포션, 장비, 강화가 ${Math.round(r[2] * 100)}% 싸요` : n < 0 ? '이만큼 악명이 쌓여 있어요. 부탁을 들어주면 풀려요' : '아직 깎아 주지 않아요'}${x ? ` · ${x[0]}이 되면 ${Math.round(x[2] * 100)}% 할인` : ''}${bar(n, CFG.MAX, r[3])}`); };
    const way = (V, f) => { const R = VL.roads()[V.id] || {}, to = Object.keys(R).find(k => R[k].includes(f)); return to ? `${vName(to)} 가는 길` : '이웃 길'; };
    function rumorRow(V) { const r = rumor(V, today()); if (!r) return ''; const e = EV[r.k], ok = done('e', V.id), M = BY[r.f]; return row(big(ok ? '해결' : e.n, ok ? '#7CF0A0' : e.c, 74), ok ? `${V.name}: ${e.end}` : `<span style="white-space:normal">${e.say(`「${fName(r.f)}」`)}</span>`, `${V.name}에서 ${way(V, r.f)} · 권장 Lv.${M.rec}${ok ? '' : ` · 해결하면 약 ${F(prize(r))} G, ${V.name} 친분 +${CFG.EV}`}`); }
    function rumorHtml(V) {
      const N = Object.keys(VL.roads()[V.id] || {}).map(k => BY[k]); return `<h4>이 마을의 소문 <small style="color:#9AE6FF">${left()} 뒤에 바뀌어요</small></h4><ul class="rg-list">${rumorRow(V) || '<li class="rg-row">오늘은 조용해요</li>'}</ul>${N.length ? `<h4>이웃 마을의 소문</h4><ul class="rg-list">${N.slice(0, 5).map(rumorRow).join('')}</ul>` : ''}<p class="sub">소문이 난 사냥터에 가면 정말로 나타나요. 파티로 함께 있을 때는 나타나지 않아요.</p>`;
    }
    function favorHtml(V) { const L = favors(V, today()), m = tw().m; return `<ul class="rg-list">${fondRow(V)}</ul><h4>오늘의 부탁 <small style="color:#9AE6FF">${left()} 뒤에 바뀌어요</small></h4><ul class="rg-list">${L.map(q => favRow(V, q, false)).join('')}</ul>${m && BY[m.to] ? `<p class="sub"><b style="color:#7CF0A0">맡은 전갈</b> · ${vName(m.from)}에서 ${vName(m.to)}의 동생에게</p>` : ''}<p class="sub">부탁한 사람은 마을 안에 서 있어요. 부탁을 들어주면 친분 +${CFG.FAV}, 소문을 해결하면 친분 +${CFG.EV}이에요.</p>`; }
    function favRow(V, q, btn) {
      const ok = done('q', V.id + q.q), m = tw().m, mine = q.t === 'msg' && m && m.from === V.id && m.q === q.q, have = q.id ? itemN(q.id) : 0, can = q.t === 'msg' ? !m : have >= q.n, T = q.t === 'msg' ? `${vName(q.to)}에 전갈 전하기` : `${nmOf(q.id)} ${q.n}개`;
      return row(q.id ? X.icon(q.id) : big('전갈', '#7CF0A0'), `${q.name}: ${T}`, `${ok ? '<b style="color:#7CF0A0">들어준 부탁이에요</b>' : `${q.say}<br>사례 <b style="color:#FFD23F">${F(q.g)} G</b> · 친분 +${CFG.FAV}${q.id ? ` · 가진 것 ${F(have)}/${q.n}개` : mine ? ' · <b style="color:#7CF0A0">맡은 전갈이에요</b>' : m ? ' · 다른 전갈을 먼저 전해 주세요' : ''}`}`, btn && !ok && !mine ? `<button type="button" class="rg-mini" data-afav="${q.q}" ${can ? '' : 'disabled'}>${q.t === 'msg' ? '맡기' : '건네기'}</button>` : '');
    }
    function favorPane(V, a) {
      const f = a && a.npc && a.npc.def.fav, m = tw().m; if (f === -1) return X.head(a.npc.def.name, '먼 곳에서 온 소식을 기다리고 있어요') + (m ? `<p class="sub">${vName(m.from)}에 사는 가족의 안부를 전해 주세요.</p><div class="rg-tabs"><button type="button" class="rg-mini" style="min-width:140px;padding:10px 16px;font-size:15px" data-amsg>안부 전하기</button></div>` : '<p class="sub">소식을 전해 주셔서 고마워요. 이제 마음이 놓여요!</p>');
      const q = favors(V, today())[f] || favors(V, today())[0]; return X.head(q.name, `${V.name} 사람의 작은 부탁`) + `<ul class="rg-list">${favRow(V, q, true)}${fondRow(V)}</ul>`;
    }
    function fairHtml(V) {
      if (!fairNow(V)) return X.head('떠돌이 장사꾼', '장이 끝났어요. 다음 장날에 만나요') + `<p class="sub">${V.name} 장은 매달 끝자리가 ${offs()[V.id] || 5}, ${(offs()[V.id] || 5) + 5 > 9 ? 0 : (offs()[V.id] || 5) + 5}인 날에 서요.</p>`; const b = daily('b', {});
      return X.head('떠돌이 장사꾼', `${V.name} 장날(${fairDays(V)}) · 해가 지면 짐을 싸요 · <span class="rg-gold">${F(S().gold)} G</span>`) + `<ul class="rg-list">${goods(V, today()).map(g => { const n = b[V.id + ':' + g.i] || 0, no = n >= g.max; return row(X.icon(g.id), `${nmOf(g.id)}${g.n > 1 ? ` ×${g.n}` : ''}`, `${g.s} · 가진 것 ${F(itemN(g.id))}개 · ${no ? '다 팔렸어요' : `남은 묶음 ${g.max - n}`}`, `<button type="button" class="rg-mini" data-afair="${g.i}" ${no || S().gold < g.g ? 'disabled' : ''}>${F(g.g)} G</button>`); }).join('')}</ul><p class="sub">장날에는 잡화상에서 물약 재료가 아닌 채집물도 8% 싸게 사요.</p>`;
    }
    function fairList(V) {
      const d = today(), L = [V].concat(VL.near(V.id).filter(x => x[1] <= 2).map(x => BY[x[0]])).slice(0, 12), k = FO.cal(Date.now()); return `<p class="sub">오늘은 <b style="color:#FFD23F">${k.m}월 ${k.d}일</b>이에요. 장은 마을마다 닷새에 한 번, 해가 떠 있는 동안 서요.</p><ul class="rg-list">${L.map(v => [v, fairIn(v, d)]).sort((a, b) => a[1] - b[1]).map(([v, n]) => row(big(n ? `${n}일 뒤` : isDay() ? '오늘' : '끝남', n ? '#9AE6FF' : isDay() ? '#FFD23F' : '#FFB36B'), `${v.name} 장${v === V ? ' <small style="color:#7CF0A0">여기</small>' : ''}`, `매달 끝자리 ${offs()[v.id] || 5}·${((offs()[v.id] || 5) + 5) % 10}일${n ? ` · 실제로 약 ${Math.max(1, Math.round((FO.T0 + (d + n) * 6 * H - Date.now()) / H))}시간 뒤` : ''}`)).join('')}</ul>`;
    }
    function lifeHtml(V) {
      const d = today(), z = zone(V), c = climate(z, d), s = season(d), n = FO.natOf(V), w = U.wx(V), P = [V].concat(VL.near(V.id).map(x => BY[x[0]])).map(v => [v, v === V ? party(v) : feasts(v, d)]).filter(x => x[1].length);
      return `<h4>${FO.SEASON[s]} 살림</h4><ul class="rg-list">${row(big(SEN[s][n], '#FFD23F', 74), ['논에 물을 대고 모를 심는 철이에요', '논밭의 잡풀을 뽑는 철이에요', '곡식을 거두는 철이에요. 먹을거리 값이 내려가요', '겨울 먹을거리를 담그는 철이에요. 소금과 땔감, 가죽이 비싸요'][s], '계절은 실제 22일마다 바뀌어요')}${c ? row(big(c === 'dry' ? '가문 날' : '장마', c === 'dry' ? '#FFB36B' : '#8FE3FF', 74), c === 'dry' ? '닷새 동안 비가 거의 오지 않았어요' : '닷새 동안 비가 그치지 않았어요', c === 'dry' ? '먹을거리와 약재 값이 20% 올랐어요' : '소금, 해산물, 땔감, 옷감 값이 15% 올랐어요') : ''}${GT[w] ? row(big(LF.WX[w][0], LF.WX[w][2], 74), GT[w], '비와 눈은 두 시간마다 바뀌어요') : ''}</ul><h4>잔치 소식</h4><ul class="rg-list">${P.length ? P.slice(0, 6).map(([v, L]) => L.map(p => row(big(p.t, '#FFB0D8', 74), p.s, v === V ? '오늘 우리 마을에서 열려요' : `${v.name}에서 열려요`)).join('')).join('') : '<li class="rg-row">오늘은 가까운 마을에 잔치가 없어요</li>'}</ul>`;
    }
    function priceHtml(V) {
      const d = today(), T = Date.now(), L = [V].concat(VL.near(V.id).filter(x => x[1] <= 2).map(x => BY[x[0]])).slice(0, 8), R = L.map(v => [v, VL.KEYS.filter(k => VL.PRICE[k] < 200).map(k => [k, v === V && MK.ready(V) ? MK.rate(V, k) : Math.min(2, Math.max(0.5, MK.rateAt(v, k, MK.restAt(v, k, T, 1, 30)) * level(v, k, d)))]).sort((a, b) => b[1] - a[1])]);
      const p = x => `${U.nm(x[0])} <b style="color:${x[1] >= 1 ? '#FFB36B' : '#7CF0A0'};white-space:nowrap">${x[1] >= 1 ? '▲' : '▼'}${Math.abs(Math.round((x[1] - 1) * 100))}%</b>`, own = L.slice(1).map(v => { const A = VL.KEYS.filter(k => MK.canBuy(V, k) >= 10 && VL.PRICE[k] < 200).map(k => { const buy = MK.PRICE[k] * MK.CFG.FEE * fee(V, k) * MK.rate(V, k), sell = MK.PRICE[k] * (R.find(x => x[0] === v)[1].find(x => x[0] === k) || [0, 0])[1]; return [k, sell / buy, v]; }).sort((a, b) => b[1] - a[1])[0]; return A; }).filter(a => a && a[1] > 1.05).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return `<p class="sub">보부상들이 전하는 값이에요. 그사이 누가 사고팔았으면 조금 달라질 수 있어요.</p>${own.length ? `<h4>여기서 사서 팔면 남는 물건</h4><ul class="rg-list">${own.map(([k, r, v]) => row(X.icon('m_' + k), `${U.nm(k)}`, `${v.name}에서 비싸게 사 줘요 · 약 ${Math.round((r - 1) * 100)}% 남아요`)).join('')}</ul>` : ''}<h4>마을마다 비싼 것과 싼 것</h4><ul class="rg-list">${R.map(([v, A]) => row(big(v === V ? '여기' : '이웃', v === V ? '#7CF0A0' : '#9AE6FF'), v.name, `비싼 것 ${A.slice(0, 3).map(p).join(', ')}<br>싼 것 ${A.slice(-3).reverse().map(p).join(', ')}`)).join('')}</ul>`;
    }
    const TAB = [['r', '소문'], ['q', '작은 부탁'], ['m', '장날'], ['p', '물가'], ['l', '계절과 잔치'], ['f', '명절 놀이']];
    function innHtml(V) { if (!MK.ready(V)) X.load(V); return X.head(INNN[FO.natOf(V)], `${V.name}에 오가는 사람들의 이야기를 들려줘요`) + `<div class="rg-tabs" style="flex-wrap:wrap">${TAB.map(([i, n]) => `<button type="button" data-atab="${i}" aria-pressed="${view === i}">${n}</button>`).concat(window.GoRPGTeach.tab(S(), 'inn').map(([i, n]) => `<button type="button" data-atab="${i}" aria-pressed="${view === i}">${n}</button>`)).join('')}</div>` + (view === 'sj' && window.GoRPGTeach.tab(S(), 'inn').length ? window.GoRPGTeach.innHtml(S(), V) : view === 'q' ? favorHtml(V) : view === 'm' ? fairList(V) : view === 'p' ? priceHtml(V) : view === 'l' ? lifeHtml(V) : view === 'f' && U.fest ? U.fest(V) : rumorHtml(V)); }
    const gift = V => Math.max(100, wage(V));
    function partyHtml(V) { const p = party(V)[0]; if (!p) return X.head('잔치', '잔치가 끝났어요'); const a = done('p', V.id), b = done('p', V.id + '$'), g = gift(V); return X.head(p.t, p.s) + `<ul class="rg-list">${row(big('음식', '#FFD23F'), '잔치 국수 한 그릇', '체력과 마나가 가득 차요 · 잔치마다 한 번', `<button type="button" class="rg-mini" data-aeat ${a ? 'disabled' : ''}>${a ? '먹었어요' : '먹기'}</button>`)}${row(big('축하', '#FFB0D8'), `축하 선물 ${F(g)} G`, `마을 친분 +${CFG.GIFT} · 잔치마다 한 번`, `<button type="button" class="rg-mini" data-agift ${b || S().gold < g ? 'disabled' : ''}>${b ? '건넸어요' : '건네기'}</button>`)}${fondRow(V)}</ul>`; }
    function lostHtml() { return X.head('길 잃은 어른', '다리를 삐어 움직이지 못하고 있어요') + `<p class="sub">둘레에 굶주린 요괴가 숨어 있어요. 모두 물리치면 어른이 무사히 마을로 돌아가요.</p><div class="rg-tabs" style="gap:10px"><button type="button" class="rg-mini" style="min-width:120px;padding:10px 16px;font-size:15px" data-alost>지켜 주기</button><button type="button" class="rg-mini ghost" style="min-width:120px;padding:10px 16px;font-size:15px" data-x>취소</button></div>`; }
    const PANE = { inn: 1, favor: 1, fair: 1, party: 1, lost: 1 };
    function pane(k, a) { const V = G.map.M; if (k === 'lost') return lostHtml(); if (V.kind !== 'village') return X.head('주막', '마을에서 만나요'); return k === 'inn' ? innHtml(V) : k === 'favor' ? favorPane(V, a) : k === 'fair' ? fairHtml(V) : partyHtml(V); }
    const R = () => X.redraw(Object.keys(PANE)), gone = f => { G.npcs = G.npcs.filter(f); };
    function click(d) {
      const V = G.map && G.map.M; if (d.atab) { view = d.atab; R(); return true; }
      if (d.afav != null) {
        const q = favors(V, today())[+d.afav]; if (!q || done('q', V.id + q.q)) { R(); return true; }
        if (q.t === 'msg') { if (tw().m) return true; tw().m = { to: q.to, from: V.id, q: q.q, d: today(), g: q.g }; X.dirty(); X.say(`${vName(q.to)}에 가서 기다리는 사람에게 말을 거세요`, 4); R(); return true; }
        if (itemN(q.id) < q.n) return true; X.take(q.id, q.n); S().gold += q.g; mark('q', V.id + q.q); fx(`+${F(q.g)} G`); addFond(V.id, CFG.FAV); X.say(`${q.name}: 정말 고마워요! · 마을 친분 ${fond(V.id)}`, 4); const n = G.npcs.find(x => x.key === 'favor' && x.def.fav === q.q); if (n) Object.assign(n, { key: 'thx', near: false, def: Object.assign({}, n.def, { nearSay: '덕분에 한시름 놓았어요!', lines: ['덕분에 한시름 놓았어요!', '다음에 또 들러 주세요.'] }) }); R(); return true;
      }
      if ('amsg' in d) { const m = tw().m; if (!m || m.to !== V.id) return true; delete tw().m; S().gold += m.g; if (m.d === today()) mark('q', m.from + m.q); fx(`+${F(m.g)} G`); addFond(m.from, CFG.FAV); addFond(V.id, CFG.MSG); X.say(`안부를 전했어요 · ${vName(m.from)} 친분 +${CFG.FAV}, ${V.name} 친분 +${CFG.MSG}`, 4.5); const n = G.npcs.find(x => x.def.fav === -1); if (n) n.def.nearSay = '소식을 전해 줘서 고마워요!'; R(); return true; }
      if (d.afair != null) { const g = goods(V, today()).find(x => x.i === +d.afair), b = daily('b', {}), k = V.id + ':' + d.afair; if (!g || !fairNow(V) || (b[k] || 0) >= g.max || S().gold < g.g) { R(); return true; } if (!X.item(g.id, g.n)) { X.say('가방이 가득 찼어요', 3); return true; } S().gold -= g.g; b[k] = (b[k] || 0) + 1; X.dirty(); X.say(`${g.n > 1 ? `${nmOf(g.id)} ${g.n}개를` : jo(nmOf(g.id), '을', '를')} 샀어요`, 2.5); R(); return true; }
      if ('aeat' in d) { if (!party(V).length || done('p', V.id)) return true; mark('p', V.id); X.heal(); X.dirty(); X.say('따뜻한 국수를 먹고 기운이 났어요', 3); R(); return true; }
      if ('agift' in d) { const g = gift(V); if (!party(V).length || done('p', V.id + '$') || S().gold < g) return true; S().gold -= g; mark('p', V.id + '$'); addFond(V.id, CFG.GIFT); X.say(`축하 선물을 건넸어요 · 마을 친분 ${fond(V.id)}`, 3); R(); return true; }
      if ('alost' in d) { X.close(); guard(); return true; }
      return false;
    }
    /* ---------- 다른 창에 붙는 줄 ---------- */
    const why = V => { const r = rankOf(fond(V.id)); return r[2] ? `<p class="sub"><b style="color:${r[3]}">${V.name} 사람들과 ${r[1]}</b> · 포션, 장비, 강화를 ${Math.round(r[2] * 100)}% 싸게 해요</p>` : ''; };
    function shopNote(V, buy) { const c = climate(zone(V), today()), s = season(today()), T = [`${FO.SEASON[s]}이라 ${['미역과 나무가 싸고 솜이 비싸요', '얼음이 비싸고 가죽이 싸요', '햇곡식과 버섯, 솜이 싸고 소금이 비싸요', '소금, 가죽, 땔감, 약재가 비싸요'][s]}`]; if (c) T.push(c === 'dry' ? '비가 오래 오지 않아 먹을거리와 약재가 20% 비싸요' : '장마라 소금, 해산물, 땔감이 15% 비싸요'); if (buy && fairNow(V)) T.push('장날이라 물약 재료가 아닌 것을 8% 싸게 사요'); return `<p class="sub"><b style="color:#FFD23F">물가 소식</b> · ${T.join(' · ')}</p>`; }
    function bestAt(k, V) { const b = book.best(k, V.id); return b && b[1] > Math.round(MK.rate(V, k) * 100) + 5 ? `<span class="ds" style="color:#9AE6FF">시세 장부: ${vName(b[0])}에서 ${b[1] >= 100 ? '▲' : '▼'}${Math.abs(b[1] - 100)}%에 사 줬어요</span>` : ''; }
    return { PANE, tw, done, mark, wage, pane, click, defs, settle, enter, tick, kill, drawMon, off, fond, addFond, why, shopNote, bestAt, note: V => { if (MK.ready(V)) book.note(V); }, begin, run: () => run, rumor, today, view: v => { view = v; } };
  }
  window.GoRPGAlive = { CFG, RANK, rankOf, offs, fairOn, fairNow, fairDays, fairIn, crowd, climate, level, fee, gatherK, rumor, rumorsAt, feasts, favors, goods, paddy, season, wage, engine };
})();
