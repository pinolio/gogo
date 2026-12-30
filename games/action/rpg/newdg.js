/* 새 던전 (선생님 12/27 "한반도에는 백두산(보스는 백두산 호랑이), 제주도 … 형식과 세기는 기존의 던전과 비슷하게")
 *  탄금대(data.js CJ)와 같은 틀: 13칸 = 들머리 → 가운데 1(좌우 장수 둘) → 가운데 2(좌우 장수 둘) → 보스 방. korea.js·regionboss.js 다음, world.js 앞에서 불러야 함
 *  던전 하나 = D.ND[키]. 맵 표시 = M.nk(키)·M.nd('path'|'hub'|'gen'|'boss')·M.ni(번호)
 *  저장 = 키 + 'g'(이긴 장수 넷)·'At'(처음 이긴 때)·'Best'(최단)·'Win'(이긴 횟수) · 찾은 약점은 탄금대와 같이 cjFound
 *  새 던전을 더할 때: 아래 add({...}) 한 묶음만 쓰면 지도·단계·지킴이·파티·구슬 밖의 기록까지 저절로 이어짐 */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, NAME = D.KOREA.NAME, W2 = 40, H2 = 28;
  const KEYS = [];
  D.ND = {}; Object.defineProperty(D, 'ND_KEYS', { value: KEYS }); D.ND_IMG = []; D.ORB_MOVE = [];   // ND_IMG = webp 로 넣은 그림 이름 (world.js WEBP)

  // 칸 자리 [이름표, 열, 행, 종류, 번호] · 이어진 곳은 LINK
  const CELL = [['in', 3, 5, 'path'], ['h1', 3, 4, 'hub', 0], ['r0', 2, 4, 'path'], ['g0', 1, 4, 'gen', 0], ['r1', 4, 4, 'path'], ['g1', 5, 4, 'gen', 1], ['r2', 3, 3, 'path'],
    ['h2', 3, 2, 'hub', 1], ['r3', 2, 2, 'path'], ['g2', 1, 2, 'gen', 2], ['r4', 4, 2, 'path'], ['g3', 5, 2, 'gen', 3], ['boss', 3, 1, 'boss']];
  const LINK = ['in-h1', 'h1-r0', 'r0-g0', 'h1-r1', 'r1-g1', 'h1-r2', 'r2-h2', 'h2-r3', 'r3-g2', 'h2-r4', 'r4-g3', 'h2-boss'], linked = (a, b) => LINK.includes(a + '-' + b) || LINK.includes(b + '-' + a);

  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // 칸 번호: 0 풀밭 · 1 길 · 2 나무 · 3 바위 · 4 물 · 5 꽃
  function grid(id, ex, kind, art, P) {
    const r = seeded('nd-' + id), t = new Array(W2 * H2).fill(0), cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
    const get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; };
    if (art) {   // 그림 방 = 그림 속 둥근 터(el = 가운데 x·y, 가로·세로 반지름, 칸)와 나가는 길만 걸음, blk 는 그림 속 물건 자리
      const el = art.el || [cx, cy, 17, 10.5];
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (((x + 0.5 - el[0]) / el[2]) ** 2 + ((y + 0.5 - el[1]) / el[3]) ** 2 > 1) set(x, y, 2);
      (art.blk || []).forEach(([x0, y0, x1, y1]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, 2); });
      Object.keys(ex).forEach(sd => { for (let k = 0; k < (sd === 'l' || sd === 'r' ? cx : cy); k++) for (let j = -2; j < 2; j++) sd === 'u' ? set(cx + j, k, 1) : sd === 'd' ? set(cx + j, H2 - 1 - k, 1) : sd === 'l' ? set(k, cy + j, 1) : set(W2 - 1 - k, cy + j, 1); });
      return t;
    }
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (x < 2 || x > W2 - 3 || y < 2 || y > H2 - 3) set(x, y, r() < 0.5 ? 2 : 3);
    Object.keys(ex).forEach(sd => {
      if (sd === 'u' || sd === 'd') { for (let x = cx - 3; x <= cx + 2; x++) for (let k = 0; k < 3; k++) set(x, sd === 'u' ? k : H2 - 1 - k, 0); for (let y = sd === 'u' ? 0 : cy; y <= (sd === 'u' ? cy : H2 - 1); y++) for (let x = cx - 1; x <= cx; x++) set(x, y, 1); }
      else { for (let y = cy - 3; y <= cy + 2; y++) for (let k = 0; k < 3; k++) set(sd === 'l' ? k : W2 - 1 - k, y, 0); for (let x = sd === 'l' ? 0 : cx; x <= (sd === 'l' ? cx : W2 - 1); x++) for (let y = cy - 1; y <= cy; y++) set(x, y, 1); }
    });
    const rx = room ? 15 : 11, ry = room ? 10 : 8, near = (x, y, d) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (get(x + a, y + b) === 1) return true; return false; };
    const mid = (x, y, m) => room && Math.abs(x - cx) < rx + m && Math.abs(y - cy) < ry + m;
    for (let k = 0, n = room ? 14 : P.tree + P.rock + 4; k < n; k++) {
      const x0 = 3 + Math.floor(r() * (W2 - 6)), y0 = 3 + Math.floor(r() * (H2 - 6)), m = 3 + Math.floor(r() * 6), v = room ? (r() < 0.7 ? 2 : 3) : k < P.tree + 4 ? 2 : 3; if (mid(x0, y0, -1)) continue;
      for (let i = 0; i < m; i++) { const x = x0 + Math.floor(r() * 3) - 1, y = y0 + Math.floor(r() * 3) - 1; if (get(x, y) === 0 && !near(x, y, 2)) set(x, y, v); }
    }
    for (let k = 0, n = room ? 2 : P.pond; k < n; k++) { const x0 = 5 + Math.floor(r() * (W2 - 10)), y0 = 5 + Math.floor(r() * (H2 - 10)), q = 1 + Math.floor(r() * 2); if (mid(x0, y0, 1)) continue; for (let b = -q; b <= q; b++) for (let a = -q - 1; a <= q + 1; a++) if (get(x0 + a, y0 + b) === 0 && !near(x0 + a, y0 + b, 1)) set(x0 + a, y0 + b, 4); }
    for (let y = 2; y < H2 - 2; y++) for (let x = 2; x < W2 - 2; x++) if (get(x, y) === 0 && r() < 0.05) set(x, y, 5);
    return t;
  }

  // 자세 6장(1 서기 · 2 걷기 · 3 준비 · 4 치기 · 5 마법 · 6 맞음) 그림 장수 (gogo-work 작업도구/새던전/sheet.py). bh = 팔을 든 자세까지 든 칸의 높이
  const sheet = (nm, bh) => { const f = i => nm + '_' + i; return { sheet: nm, img: f(1), bh, frames: { idle: f(1), walk: [f(2), f(1)], atk1: f(3), atk2: f(4), melee: f(4), cast: f(5), cast2: f(5), hit: f(6), down: f(6) } }; };

  function gear(q, bossName) {   // 던전 전설 장비 만들기 · q = { set, setDesc, worn, sp }
    // 세트 9부위 (data.js SETS 와 같은 모양) + 특별 장비 1개
    const S = D.SETS[q.set.id] = Object.assign({ boss: bossName, drop: 0.30, spDrop: 0.10, genDrop: 0.05, pvpHalf: true }, q.set), U = q.set.id.toUpperCase();
    [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지'], ['cp', 'cape', '망토'], ['bl', 'belt', '벨트'], ['nk', 'neck', '목걸이']].forEach(([p, slot, nm, ex], i) => {
      const B = ITEMS[p + '10'], id = p + U; if (ITEMS[id]) throw new Error('이미 있는 장비 ' + id);
      ITEMS[id] = Object.assign({ id, slot, name: S.name + ' ' + nm, tier: 9, rare: true, legend: true, set: S.id, req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true, desc: q.setDesc }, i < 6 ? { icon79: 'set_' + S.id + '_' + p } : {}, i < 5 ? { worn: q.worn } : {}, ex || {});
    });
    const X = q.sp, B = ITEMS[X.base];
    ITEMS[X.id] = { id: X.id, slot: B.slot, name: X.name, tier: 9, rare: true, legend: true, special: true, req: 100, ...(B.look ? { look: B.look } : {}), ...(B.wpt ? { wpt: B.wpt } : {}), ...(X.icon79 ? { icon79: X.icon79 } : {}), st: Object.assign({}, ...Object.entries(B.st).map(([a, v]) => ({ [a]: Math.round(v * 1.2) }))), price: B.price, noTrade: true, desc: X.desc, goodOpts: X.good, fixOpt: X.fix };
  }

  function add(q) {
    const k = q.k, home = NAME[q.home].id, lv = { mob: q.lv.mob, gen: q.lv.gen, boss: q.lv.boss }, at = {}; CELL.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; });
    const rows = CELL.map(([nm, cx, cy, kind, i]) => {
      const id = k + '_' + nm, ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(nm, to)) ex[sd] = k + '_' + to; });
      if (nm === 'in') ex.d = home;
      const P = q.path[nm], art = q.art[nm];
      return { id, name: q.rooms[nm], pos: [cx, cy], kind, data: { w: W2, h: H2, region: q.region, t: grid(id, ex, kind, art, P), exits: ex, mons: P ? { list: P.mob.map((f, j) => ({ f: f.f || f, as: f.as, lv: P.lv, n: [8, 6, 5][j] })) } : {}, pub: true, noBack: nm === 'in',
        nk: k, nd: kind, ni: i, art: art && art.img ? art.img : null, cjMood: art ? art.mood : null, rec: P ? P.lv : kind === 'boss' ? lv.boss : kind === 'gen' ? lv.gen : lv.mob[0] } };
    });
    const gens = q.gens.map((g, i) => Object.assign({ immune: null, shape: 'golem', kind: 'boss', noKnock: true, hard: true, bh: 260, aura: true, spdK: 1.4, aspd: 2, nb: 3, skCd: [1.1, 1.8], ndGen: i, ndK: k, cjKey: k + '_g' + i }, g));
    const boss = Object.assign({ immune: null, shape: 'golem', kind: 'boss', noKnock: true, hard: true, noCC: true, bh: 300, aura: true, spdK: 1.5, aspd: 2.25, nb: 6, skCd: [0.9, 1.5], ndBoss: true, ndK: k, cjKey: k + '_boss' }, q.boss);
    D.DGT.dg[k] = { name: q.name, mob: lv.mob, gen: [lv.gen, lv.gen], boss: lv.boss, bx: q.bx, img: q.img, bossName: boss.name };
    D.ND[k] = { k, on: true, name: q.name, home, homeName: q.home, rows, gens, boss, lv, entry: k + '_in', hub2: k + '_h2', bossMap: k + '_boss', key: q.key, txt: q.txt, set: q.set.id, sp: q.sp.id, icon: q.icon, color: q.color, orb: q.orb };
    if (q.orb) D.ORB_MOVE.push([q.orb.n, q.orb.from]);   // [구슬 번호, 전에 주던 던전] · 순서를 바꾸지 말 것 (S.orbV = 옮긴 수)
    CELL.forEach(c => { if (q.art[c[0]] && q.art[c[0]].img) D.ND_IMG.push(q.art[c[0]].img); }); gens.concat(boss).forEach(g => { if (g.sheet) for (let i = 1; i <= 6; i++) D.ND_IMG.push(g.sheet + '_' + i); });
    KEYS.push(k); if (!D.KOREA.DGV.includes(home)) D.KOREA.DGV.push(home);
    gear(q, boss.name);
    q.titles.forEach(t => D.TITLES.push(t));
  }

  D.ndAdd = add; D.ndSheet = sheet;   // 중국 던전(cndg.js)이 같은 틀을 씀

  /* ───── 백두산 천지 (선생님: 보스는 백두산 호랑이) ─────
   *  들어가는 곳 = 보천(백두산으로 오르는 마지막 마을). 호랑이는 예부터 산을 지키는 임금이라 '산군'이라 불렀으므로, 나쁜 짐승이 아니라 홀린 산신으로 그림
   *  산신령의 방울 넷 = 장수 넷이 하나씩 물고 있음 → 넷을 모으면 달문이 열리고 천지로 */
  add({
    k: 'bt', name: '백두산 천지 던전', home: '보천', region: 5, icon: '🐯', color: '#FF9A3D', img: 'bs_tiger_idle1', bx: 0.6, lv: { mob: [300, 350], gen: 500, boss: 800 },
    key: { name: '산신령의 방울', gate: '달문', open: '달문이 열렸다! 북쪽 천지로', col: '#FFD23F' },
    txt: { hub: ['서쪽 용암 바위 거인 · 동쪽 벼락 봉우리 거인', '서쪽 천지 이무기 · 동쪽 눈서리 골렘'], bossSub: '산군의 화난 눈빛을 조심하세요',
      win: '산군의 눈에서 불이 꺼졌다!', done: '산군이 다시 천지에 엎드려 잠들었어요. 수호 요괴 넷을 이기고 방울을 모으면 또 도전할 수 있어요', first: '백두산 호랑이를 처음으로 잠재웠어요!' },
    rooms: { in: '백두산 자작나무 숲', h1: '산신령의 돌단', r0: '온천이 끓는 골짜기', g0: '검은 용암 벌판', r1: '벼락 맞은 고개', g1: '벼락 봉우리', r2: '백두폭포 오르막', h2: '달문 앞', r3: '천지 물가', g2: '천지 물굽이', r4: '얼음 동굴 어귀', g3: '얼음 동굴', boss: '백두산 천지' },
    path: {
      in: { lv: 300, mob: ['f51', 'f52', 'f53'], tree: 9, rock: 3, pond: 1 }, r0: { lv: 320, mob: ['f82', 'f83', 'f51'], tree: 3, rock: 8, pond: 5 }, r1: { lv: 320, mob: ['f76', 'f77', 'f52'], tree: 4, rock: 9, pond: 0 },
      r2: { lv: 335, mob: ['f54', 'f55', 'f53'], tree: 5, rock: 6, pond: 5 }, r3: { lv: 350, mob: ['f53', 'f58', 'f54'], tree: 2, rock: 5, pond: 8 }, r4: { lv: 350, mob: ['f56', 'f55', 'f58'], tree: 3, rock: 10, pond: 1 }
    },
    art: { g0: { img: 'arena_bt_g0', mood: 'fire', blk: [[0, 4, 9, 7], [30, 4, 39, 7]] }, g1: { img: 'arena_bt_g1', mood: 'dust' }, g2: { img: 'arena_bt_g2', blk: [[0, 4, 8, 7], [31, 4, 39, 7]] }, g3: { img: 'arena_bt_g3', mood: 'snow', blk: [[0, 4, 10, 7], [33, 5, 39, 12]] }, boss: { img: 'arena_bt_boss', mood: 'snow' } },
    gens: [
      { name: '용암 바위 거인', ri: 4, skin: '', el: 'fire', light: '#FF7A3A', baseCol: '#FF7A3A', colors: { a: '#8A3A2A', b: '#3A1A1A', c: '#FFD0A0', d: '#FF7A3A' }, say: '식은 줄 알았던 용암이 다시 끓는다… 바위 거인이 방울을 움켜쥐고 일어섰다!',
        skills: ['slam', 'meteor', 'mines', 'quake', 'chain', 'chargeslam', 'donut', 'ring', 'boomer', 'leap'], skName: { slam: '바위 주먹', meteor: '화산 돌비', mines: '용암 웅덩이', quake: '산 울리기', chain: '이어지는 분화', chargeslam: '두 손 내려치기', donut: '불 고리', ring: '불티 뿌리기', boomer: '돌덩이 되던지기', leap: '벼랑 뛰어내리기' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } },
      { name: '벼락 봉우리 거인', ri: 7, skin: '', el: 'thunder', light: '#FFE45C', baseCol: '#FFE45C', colors: { a: '#5A6AB0', b: '#1D2340', c: '#FFF3B0', d: '#FFE45C' }, say: '우르릉! 백두산 봉우리에 사는 거인이 먹구름을 불러 모은다!',
        skills: ['laser', 'blades', 'cross', 'windwall', 'leap', 'chain', 'spin', 'fan', 'charge', 'homing'], skName: { laser: '벼락 줄기', blades: '번개 칼날', cross: '십자 벼락', windwall: '먹구름 벽', leap: '봉우리 건너뛰기', chain: '연쇄 벼락', spin: '회오리 팔', fan: '번개 부채', charge: '천둥 돌진', homing: '떠도는 번개 구슬' },
        cjRule: { only: ['earth', 'dark'], cut: 0.2, txt: '땅·어둠 스킬만 통해요' } },
      { name: '천지 이무기', ri: 8, skin: 'b', el: 'water', light: '#4AB0FF', baseCol: '#4AB0FF', bh: 280, colors: { a: '#3A88C8', b: '#1A3E6A', c: '#A8DCFF', d: '#4AB0FF' }, say: '천지의 깊은 물이 갈라진다! 푸른 이무기가 방울을 물고 고개를 들었다!',
        skills: ['fan', 'whirl', 'spiral', 'wpillar', 'charge', 'bubble', 'tsunami', 'breath', 'orbit', 'tentacle'], skName: { fan: '물보라', whirl: '천지 소용돌이', spiral: '물결 고리', wpillar: '물기둥', charge: '물살 가르기', bubble: '물방울 감옥', tsunami: '천지의 큰 물결', breath: '푸른 숨결', orbit: '물 구슬 궤도', tentacle: '물속 꼬리' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } },
      { name: '눈서리 골렘', ri: 5, skin: '', el: 'water', light: '#BFE8FF', baseCol: '#BFE8FF', colors: { a: '#9AD0F0', b: '#3A6A9A', c: '#FFFFFF', d: '#BFE8FF' }, say: '얼음 동굴이 쩍 갈라진다… 만 년 동안 언 골렘이 깨어났다!',
        skills: ['slam', 'ice', 'split', 'fan', 'shieldup', 'spin', 'burrow', 'orb', 'cross', 'mist'], skName: { slam: '얼음 주먹', ice: '빙판 깔기', split: '얼음 분신', fan: '고드름 부채', shieldup: '얼음 갑옷', spin: '눈보라 회전', burrow: '얼음 속으로', orb: '서리 구슬', cross: '십자 고드름', mist: '하얀 안개' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } }
    ],
    boss: { name: '백두산 호랑이', img: 'bs_tiger_idle1', el: 'fire', light: '#FF9A3D', baseCol: '#FF9A3D', bh: 250, colors: { a: '#FF9A3D', b: '#1D2340', c: '#FFFFFF', d: '#FF9A3D' },
      say: '산을 지키던 산군의 눈에 조각난 시간의 불이 옮겨붙었다… 어흥! 천지가 쩌렁쩌렁 울린다!',
      skills: ['charge', 'leap', 'roar', 'charge3', 'sweep', 'donut', 'shadowleap', 'fan', 'meteor', 'stealth', 'quake', 'boomer', 'chain', 'mist', 'ring', 'spin'],
      skName: { charge: '호랑이 덮치기', leap: '뛰어올라 할퀴기', roar: '어흥!', charge3: '사냥 몰이', sweep: '꼬리 후리기', donut: '산울림', shadowleap: '바위 뒤 기습', fan: '발톱 바람', meteor: '불타는 솔방울', stealth: '풀숲에 숨기', quake: '앞발 구르기', boomer: '되돌아오는 발톱', chain: '화산의 숨', mist: '산안개', ring: '불꽃 갈기', spin: '몸 돌려 할퀴기' },
      phase2: { at: 0.6, skills: ['charge3', 'leap', 'roar', 'shadowleap', 'meteor', 'charge', 'donut', 'chain', 'stealth', 'spin', 'fan', 'quake'], say: '산군이 불길에 휩싸였다! 몰이와 기습이 잦아져요' },
      cjRule: { only: ['water', 'light'], cut: 0.5, txt: '물·빛 스킬만 통해요' }, spdK: 1.7,
      drPose: { charge: 'pounce', leap: 'pounce', roar: 'roar', charge3: 'run', shadowleap: 'pounce', sweep: 'pounce', spin: 'pounce', fan: 'pounce' }, frames: D.BS.tiger.frames },
    set: { id: 'sn', name: '백두 산군', color: '#FF9A3D', gustK: 0.5, rallySec: 5, rallyCd: 60, rallyDr: 30, rallyName: '산군의 포효!',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setGust', v: 15, txt: '발톱 바람 — 공격이 맞으면 15% 확률로 바람 칼날 한 번 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setRally', v: 20, txt: '산군의 포효 — 체력이 30% 아래가 되면 5초 동안 받는 피해 −30% · 주는 피해 +20% (60초마다)' }, { n: 7, key: 'setGust', v: 12, txt: '발톱 바람이 불 확률 +12%' }] },
    setDesc: '백두산을 지키는 산군의 줄무늬를 새긴 장비 (전설 세트). 백두산 호랑이를 이기면 30% · 수호 요괴 넷을 이기면 5% 확률로 하나.', worn: 'sn',
    sp: { id: 'nkBell', base: 'nk10', name: '산신령의 방울 목걸이', desc: '흔들면 산이 대답한다는 산신령의 방울. 백두산 호랑이를 이기면 10% 확률로.', good: ['dmg', 'atkP', 'magP', 'critD', 'hpP'], fix: { crit: 10 } },
    titles: [{ id: 'bt', name: '산군을 잠재운 자', color: '#FFB45C', how: '백두산 천지 던전에서 백두산 호랑이를 이기면' }, { id: 'bt1', name: '최초로 산군을 잠재운 자', color: '#FF8A3D', how: '이번 시즌에 가장 먼저 백두산 호랑이를 이기면' }]
  });

  /* ───── 나스 살생석 던전 (닛코 · 구미호 타마모노마에) ─────
   *  전설: 아홉 꼬리 여우가 궁녀 타마모노마에로 둔갑했다가 나스 들판에서 돌(살생석)이 됨. 이 게임에서는 조각난 시간 때문에 돌이 깨져 다시 깨어남 · 구슬 5(청록) */
  add({
    k: 'ns', name: '나스 살생석 던전', home: '닛코', region: 1, icon: '🦊', color: '#5CF0DC', img: 'ns_boss_1', bx: 0.6, lv: { mob: [300, 350], gen: 500, boss: 800 }, orb: { n: 5, from: 'cj' },
    key: { name: '금줄 조각', gate: '여우문', open: '여우문이 열렸다! 북쪽 달빛 궁궐로', col: '#5CF0DC' },
    txt: { hub: ['서쪽 살생석 거인 · 동쪽 까마귀 텐구 대장', '서쪽 여우불 무사 · 동쪽 눈여인'], bossSub: '홀리지 않게 거울 빛을 피하세요',
      win: '구미호가 다시 돌 속에 잠들었다!', done: '깨진 살생석이 다시 하나로 붙었어요. 지키는 요괴 넷을 이기고 금줄 조각을 모으면 또 도전할 수 있어요', first: '타마모노마에를 처음으로 잠재웠어요!' },
    rooms: { in: '나스 고원 어귀', h1: '깨진 살생석 앞', r0: '유황 연기 골짜기', g0: '살생석 벌판', r1: '삼나무 산길', g1: '텐구의 신사 터', r2: '천 마리 지장보살 길', h2: '여우문 앞', r3: '억새 들길', g2: '여우불 들판', r4: '눈 내리는 온천길', g3: '눈여인의 온천', boss: '달빛 여우 궁궐' },
    path: {
      in: { lv: 300, mob: ['k251', 'k250', 'k249'], tree: 7, rock: 5, pond: 1 }, r0: { lv: 320, mob: ['k251', 'k218', 'k247'], tree: 2, rock: 10, pond: 3 }, r1: { lv: 320, mob: ['k250', 'k226', 'k219'], tree: 12, rock: 3, pond: 1 },
      r2: { lv: 335, mob: ['k219', 'k251', 'k252'], tree: 7, rock: 6, pond: 2 }, r3: { lv: 350, mob: ['k313', 'k250', 'k251'], tree: 8, rock: 3, pond: 3 }, r4: { lv: 350, mob: ['k284', 'k252', 'k313'], tree: 6, rock: 6, pond: 5 }
    },
    art: { g0: { img: 'arena_ns_g0', mood: 'dust', el: [20, 15.5, 16, 9.5], blk: [[0, 4, 9, 11]] }, g1: { img: 'arena_ns_g1', el: [20, 15.5, 15, 9.5] }, g2: { img: 'arena_ns_g2', el: [20, 14.5, 15.5, 9] }, g3: { img: 'arena_ns_g3', mood: 'snow', el: [20, 14, 15, 8.5] }, boss: { img: 'arena_ns_boss', el: [20, 16.2, 17, 7.5] } },
    gens: [
      Object.assign(sheet('ns_g0', 310), { name: '살생석 거인', el: 'dark', light: '#B070FF', baseCol: '#B070FF', colors: { a: '#5A5460', b: '#2A2432', c: '#E0C0FF', d: '#B070FF' }, say: '쩌저적! 깨진 살생석 조각이 금줄을 감은 채 일어섰다. 보랏빛 독 안개를 조심하자!',
        skills: ['slam', 'poison', 'mines', 'quake', 'chargeslam', 'swamp', 'donut', 'meteor', 'ring', 'boomer'], skName: { slam: '돌주먹', poison: '독 안개', mines: '유황 구덩이', quake: '들판 흔들기', chargeslam: '두 손 내려치기', swamp: '독 늪', donut: '금줄 고리', meteor: '유황 돌비', ring: '보랏빛 파편', boomer: '돌 던지기' },
        cjRule: { only: ['light', 'fire'], cut: 0.2, txt: '빛·불 스킬만 통해요' } }),
      Object.assign(sheet('ns_g1', 275), { name: '까마귀 텐구 대장', el: 'wind', light: '#FFD23F', baseCol: '#FFD23F', colors: { a: '#2A2A34', b: '#14141C', c: '#FFFFFF', d: '#FF5A4A' }, say: '삼나무 꼭대기에서 검은 깃털이 쏟아진다! 텐구 대장이 고리 지팡이를 흔들었다!',
        skills: ['windwall', 'crows', 'leap', 'blades', 'spiral', 'charge', 'boomer', 'fan', 'cross', 'tele'], skName: { windwall: '큰 부채 바람', crows: '까마귀 떼', leap: '하늘에서 내리꽂기', blades: '깃털 칼날', spiral: '회오리 깃털', charge: '날아 덮치기', boomer: '지팡이 던지기', fan: '깃털 부채', cross: '십자 바람', tele: '깃털 속으로 사라지기' },
        cjRule: { only: ['thunder', 'earth'], cut: 0.2, txt: '번개·땅 스킬만 통해요' } }),
      Object.assign(sheet('ns_g2', 260), { name: '여우불 무사', el: 'fire', light: '#7FD8FF', baseCol: '#7FD8FF', colors: { a: '#2A4A8A', b: '#16224A', c: '#FFFFFF', d: '#7FD8FF' }, say: '억새밭에 푸른 불이 하나둘 켜진다… 여우 가면을 쓴 무사가 칼을 뽑았다!',
        skills: ['blades', 'orbit', 'homing', 'foxdash', 'charge3', 'shadowleap', 'cross', 'chain', 'split', 'fan'], skName: { blades: '푸른 검기', orbit: '여우불 고리', homing: '따라오는 여우불', foxdash: '혼령 질주', charge3: '세 번 베기', shadowleap: '등 뒤 베기', cross: '십자 베기', chain: '여우불 연쇄', split: '불꽃 분신', fan: '불꽃 부채' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('ns_g3', 270), { name: '눈여인', el: 'water', light: '#BFE8FF', baseCol: '#BFE8FF', colors: { a: '#DFF4FF', b: '#3A5A8A', c: '#FFFFFF', d: '#9ADCFF' }, say: '온천 김이 하얗게 얼어붙는다. 눈보라 속에서 눈여인이 부채를 펼쳤다…',
        skills: ['ice', 'mist', 'fan', 'spiral', 'orb', 'cage', 'tele', 'ring', 'whirl', 'cross'], skName: { ice: '빙판 깔기', mist: '하얀 입김', fan: '얼음 부채', spiral: '눈꽃 소용돌이', orb: '서리 구슬', cage: '얼음 감옥', tele: '눈보라 속으로', ring: '고드름 고리', whirl: '눈보라', cross: '십자 고드름' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('ns_boss', 330), { name: '타마모노마에', el: 'fire', light: '#5CF0DC', baseCol: '#5CF0DC', colors: { a: '#FFD98A', b: '#6A3A9A', c: '#FFFFFF', d: '#5CF0DC' },
      say: '"천 년 만에 보는 달이로구나…" 황금빛 꼬리 아홉 개가 달을 가렸다. 구미호 타마모노마에가 깨어났다!',
      skills: ['orbit', 'homing', 'charm', 'foxdash', 'split', 'tailchain', 'laser', 'tele', 'drain', 'spiral', 'meteor', 'shadowleap', 'boomer', 'cross', 'mist', 'ring'],
      skName: { orbit: '아홉 여우불', homing: '따라오는 여우불', charm: '홀리는 눈빛', foxdash: '혼령 질주', split: '아홉 분신', tailchain: '꼬리 사슬', laser: '거울 빛줄기', tele: '달빛 속으로', drain: '정기 흡수', spiral: '꽃잎 소용돌이', meteor: '여우불 비', shadowleap: '그림자 도약', boomer: '거울 던지기', cross: '십자 여우불', mist: '살생석 안개', ring: '꼬리 불꽃' },
      phase2: { at: 0.6, skills: ['tailchain', 'laser', 'homing', 'split', 'charm', 'foxdash', 'meteor', 'spiral', 'tele', 'drain', 'orbit', 'cross'], say: '타마모노마에가 아홉 꼬리를 활짝 폈다! 분신과 거울 빛이 잦아져요' },
      cjRule: { only: ['dark', 'thunder'], cut: 0.5, txt: '어둠·번개 스킬만 통해요' }, spdK: 1.6 }),
    set: { id: 'fx', name: '여우 달빛', color: '#5CF0DC',
      fx: [{ n: 2, key: 'setEva', v: 5, txt: '공격을 5% 확률로 피함' }, { n: 3, key: 'setSage', v: 40, txt: '여우불 — 10초마다 다음 스킬 하나의 피해 +40% (평타 제외)' }, { n: 5, key: 'setCdCut', v: 10, txt: '스킬 재사용 시간 −10%' }, { n: 7, key: 'setSage', v: 25, txt: '여우불의 피해 +25% 더' }] },
    setDesc: '아홉 꼬리 여우의 금빛 털과 푸른 여우불을 두른 장비 (전설 세트). 타마모노마에를 이기면 30% · 지키는 요괴 넷을 이기면 5% 확률로 하나.', worn: 'fx',
    sp: { id: 'nkMirror', base: 'nk10', name: '여우 거울 목걸이', desc: '타마모노마에가 들고 있던 청동 거울. 둔갑을 비추어 낸다고 해요. 타마모노마에를 이기면 10% 확률로.', good: ['dmg', 'magP', 'atkP', 'critD', 'mpP'], fix: { critD: 25 } },
    titles: [{ id: 'ns', name: '여우불을 끈 자', color: '#5CF0DC', how: '나스 살생석 던전에서 타마모노마에를 이기면' }, { id: 'ns1', name: '최초로 여우불을 끈 자', color: '#B8FFF4', how: '이번 시즌에 가장 먼저 타마모노마에를 이기면' }]
  });

  // ── 안시성 (중국 북쪽 안시성 마을) ──
  add({
    k: 'as', name: '안시성 던전', home: '안시성', region: 4, icon: '🏹', color: '#FF9A4A', img: 'as_boss_1', bx: 0.8, lv: { mob: [600, 640], gen: 650, boss: 950 }, orb: { n: 6, from: 'dr' },
    key: { name: '삼족오 깃발', gate: '성문', open: '성문이 열렸다! 북쪽 안시성 성벽으로', col: '#FF9A4A' },
    txt: { hub: ['서쪽 당나라 창 장수 · 동쪽 공성탑 괴물', '서쪽 흙산 골렘 · 동쪽 북방 궁수 장수'], bossSub: '붉은 용의 기운이 돌면 멀리 피하세요',
      win: '여든여덟 날의 싸움이 끝났다! 안시성을 지켜 냈다!', done: '성벽 위에 삼족오 깃발이 다시 휘날려요. 장수 넷을 이기고 깃발을 모으면 또 도전할 수 있어요', first: '당 태종의 원혼을 처음으로 물리쳤어요!' },
    rooms: { in: '안시성 앞 벌판', h1: '무너진 해자 앞', r0: '당나라 군막 길', g0: '당나라 군영', r1: '부서진 공성 무기 길', g1: '공성 무기 터', r2: '성벽 밑 비탈길', h2: '안시성 성문 앞', r3: '흙 나르는 길', g2: '무너진 흙산', r4: '요동 들판', g3: '활터 언덕', boss: '안시성 성벽 위' },
    path: {
      in: { lv: 600, mob: ['k310', 'k305', 'k307'], tree: 6, rock: 6, pond: 1 }, r0: { lv: 610, mob: ['k307', 'k310', 'k306'], tree: 4, rock: 6, pond: 1 }, r1: { lv: 610, mob: ['k311', 'k308', 'k310'], tree: 3, rock: 10, pond: 1 },
      r2: { lv: 625, mob: ['k308', 'k309', 'k311'], tree: 5, rock: 9, pond: 1 }, r3: { lv: 640, mob: ['k309', 'k311', 'k305'], tree: 3, rock: 10, pond: 0 }, r4: { lv: 640, mob: ['k313', 'k306', 'k307'], tree: 9, rock: 3, pond: 3 }
    },
    art: { g0: { img: 'arena_as_g0', mood: 'dust', el: [19.2, 15.4, 15.2, 8.2] }, g1: { img: 'arena_as_g1', el: [19.4, 15.8, 13.8, 7] }, g2: { img: 'arena_as_g2', mood: 'dust', el: [20.4, 14.6, 13.6, 7.6] }, g3: { img: 'arena_as_g3', el: [20, 16, 14.8, 7.9] }, boss: { img: 'arena_as_boss', el: [20.1, 16.4, 15.4, 7.3] } },
    gens: [
      Object.assign(sheet('as_g0', 275), { name: '당나라 창 장수', el: 'fire', light: '#FF6A4A', baseCol: '#FF6A4A', colors: { a: '#A02A2A', b: '#4A1420', c: '#FFE6B0', d: '#FF6A4A' }, say: '"성문을 열어라!" 붉은 갑옷의 장수가 긴 창을 돌리며 군막에서 걸어 나왔다!',
        skills: ['charge3', 'fan', 'spin', 'leap', 'cross', 'summon', 'charge', 'blades', 'roar', 'ring'], skName: { charge3: '세 번 찌르기', fan: '창끝 부채', spin: '창 돌리기', leap: '뛰어 찍기', cross: '십자 창', summon: '병사 부르기', charge: '창 돌격', blades: '붉은 창기', roar: '진격 함성', ring: '불꽃 고리' },
        cjRule: { only: ['water', 'earth'], cut: 0.2, txt: '물·땅 스킬만 통해요' } }),
      Object.assign(sheet('as_g1', 330), { name: '공성탑 괴물', el: 'earth', light: '#FFB04A', baseCol: '#FFB04A', colors: { a: '#8A5A2E', b: '#3A2414', c: '#FFE0A0', d: '#FF9A3D' }, say: '끼이익… 버려진 공성탑이 스스로 일어섰다! 양 머리 쇠망치가 앞을 겨눈다!',
        skills: ['slam', 'bomb', 'barrage', 'charge', 'quake', 'hook', 'meteor', 'chargeslam', 'donut', 'fan'], skName: { slam: '쇠망치 치기', bomb: '불 항아리', barrage: '불화살 쏟기', charge: '바퀴 돌격', quake: '땅 울리기', hook: '쇠사슬 끌기', meteor: '투석기 돌비', chargeslam: '무너져 내리치기', donut: '쇠사슬 고리', fan: '나무 파편' },
        cjRule: { only: ['fire', 'thunder'], cut: 0.2, txt: '불·번개 스킬만 통해요' } }),
      Object.assign(sheet('as_g2', 300), { name: '흙산 골렘', el: 'earth', light: '#FFC46A', baseCol: '#FFC46A', colors: { a: '#7A5234', b: '#3A2418', c: '#FFE6B0', d: '#FFB04A' }, say: '예순 날 동안 쌓은 흙산이 우르르 무너지더니… 거대한 사람 모습으로 일어섰다!',
        skills: ['quake', 'burrow', 'slam', 'swamp', 'meteor', 'mines', 'shieldup', 'ring', 'chargeslam', 'boomer'], skName: { quake: '흙산 무너뜨리기', burrow: '흙 속으로', slam: '흙주먹', swamp: '진흙 늪', meteor: '흙덩이 비', mines: '흙 구덩이', shieldup: '흙벽 두르기', ring: '흙먼지 고리', chargeslam: '두 손 내려치기', boomer: '바구니 던지기' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } }),
      Object.assign(sheet('as_g3', 275), { name: '북방 궁수 장수', el: 'wind', light: '#A8E8FF', baseCol: '#A8E8FF', colors: { a: '#3A5A8A', b: '#1C2A4A', c: '#FFFFFF', d: '#7FD8FF' }, say: '휘익! 화살 하나가 발끝에 꽂혔다. 털모자를 쓴 장수가 언덕 위에서 활을 겨눈다!',
        skills: ['barrage', 'fan', 'laser', 'windwall', 'homing', 'spiral', 'tele', 'cross', 'whirl', 'split'], skName: { barrage: '화살비', fan: '화살 부채', laser: '꿰뚫는 화살', windwall: '들판 바람', homing: '따라오는 화살', spiral: '회오리 화살', tele: '말 달려 물러나기', cross: '십자 화살', whirl: '돌개바람', split: '갈라지는 화살' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('as_boss', 330), { name: '당 태종의 원혼', el: 'fire', light: '#FF5A3A', baseCol: '#FF5A3A', colors: { a: '#E8B23A', b: '#7A1420', c: '#FFF2C8', d: '#FF5A3A' },
      say: '"이 작은 성 하나를… 내가 넘지 못했단 말인가!" 황금 갑옷의 원혼이 한쪽 눈을 가린 채 성벽 위로 올라섰다!',
      skills: ['blades', 'charge3', 'homing', 'meteor', 'summon', 'cross', 'realm', 'breath', 'leap', 'spin', 'laser', 'barrage', 'quake', 'ring', 'shadowleap', 'roar'],
      skName: { blades: '황금 검기', charge3: '세 번 베기', homing: '붉은 용의 불', meteor: '불 돌비', summon: '당나라 병사 부르기', cross: '십자 베기', realm: '황제의 진', breath: '붉은 용의 숨', leap: '성벽 뛰어넘기', spin: '황금 칼춤', laser: '용의 빛줄기', barrage: '십만 화살', quake: '성벽 흔들기', ring: '붉은 고리', shadowleap: '등 뒤 베기', roar: '황제의 호령' },
      phase2: { at: 0.6, skills: ['realm', 'breath', 'homing', 'barrage', 'charge3', 'meteor', 'spin', 'laser', 'shadowleap', 'cross', 'summon', 'quake'], say: '당 태종의 원혼이 붉은 용을 불러냈다! 용의 숨과 화살비가 잦아져요' },
      cjRule: { only: ['wind', 'water'], cut: 0.5, txt: '바람·물 스킬만 통해요' }, spdK: 1.6 }),
    set: { id: 'js', name: '안시성 수호', color: '#FF9A4A',
      fx: [{ n: 2, key: 'setDr', v: 8, txt: '받는 피해 −8%' }, { n: 3, key: 'setRefl', v: 10, txt: '받은 피해의 10%를 공격한 몬스터에게 되돌림' }, { n: 5, key: 'setShield', v: 15, txt: '30초마다 5초 동안 보호막 (최대 체력의 15%)' }, { n: 7, key: 'setRefl', v: 12, txt: '되돌리는 피해 +12% 더' }] },
    setDesc: '삼족오를 새긴 고구려 성벽 수비대의 장비 (전설 세트). 당 태종의 원혼을 이기면 30% · 장수 넷을 이기면 5% 확률로 하나.', worn: 'js',
    sp: { id: 'nkBow', base: 'nk10', name: '안시성 활 목걸이', desc: '성을 지킨 성주의 활을 본뜬 목걸이. 당 태종의 눈을 맞혔다는 이야기가 전해져요. 당 태종의 원혼을 이기면 10% 확률로.', good: ['dmg', 'atkP', 'magP', 'critD', 'hpP'], fix: { critD: 25 } },
    titles: [{ id: 'as', name: '안시성을 지킨 자', color: '#FF9A4A', how: '안시성 던전에서 당 태종의 원혼을 이기면' }, { id: 'as1', name: '최초로 안시성을 지킨 자', color: '#FFD9A8', how: '이번 시즌에 가장 먼저 당 태종의 원혼을 이기면' }]
  });

  // ── 진시황릉 (중국 서안) ──
  add({
    k: 'xa', name: '진시황릉 던전', home: '서안', region: 4, icon: '👑', color: '#B98CFF', img: 'xa_boss_1', bx: 1, lv: { mob: [700, 720], gen: 800, boss: 1100 }, orb: { n: 1, from: 'hell' },
    key: { name: '청동 호부', gate: '황릉 문', open: '황릉 문이 열렸다! 북쪽 지하 옥좌로', col: '#B98CFF' },
    txt: { hub: ['서쪽 병마용 장군 · 동쪽 청동 전차 수호병', '서쪽 수은 용 · 동쪽 청동 학'], bossSub: '보랏빛 진이 바닥에 그려지면 밖으로 나가세요',
      win: '진시황이 다시 깊은 잠에 들었다! 병마용도 모두 멈춰 섰다!', done: '황릉은 다시 고요해요. 지키는 넷을 이기고 청동 호부를 모으면 또 도전할 수 있어요', first: '깨어난 진시황을 처음으로 잠재웠어요!' },
    rooms: { in: '황릉으로 내려가는 길', h1: '돌문 앞 마당', r0: '흙병사 굴길', g0: '병마용 1호갱', r1: '청동 바퀴 굴길', g1: '병마용 2호갱 · 청동 전차', r2: '불로초 그림 복도', h2: '황릉 문 앞', r3: '은빛 물길', g2: '수은 강 동굴', r4: '보물 창고 길', g3: '황제의 보물 창고', boss: '지하 옥좌의 방' },
    path: {
      in: { lv: 700, mob: ['k342', 'k346', 'k343'], tree: 3, rock: 8, pond: 0 }, r0: { lv: 705, mob: ['k346', 'k423', 'k342'], tree: 1, rock: 10, pond: 0 }, r1: { lv: 705, mob: ['k423', 'k343', 'k346'], tree: 1, rock: 11, pond: 0 },
      r2: { lv: 710, mob: ['k347', 'k346', 'k342'], tree: 1, rock: 9, pond: 0 }, r3: { lv: 720, mob: ['k347', 'k423', 'k343'], tree: 0, rock: 8, pond: 5 }, r4: { lv: 720, mob: ['k346', 'k347', 'k423'], tree: 1, rock: 10, pond: 0 }
    },
    art: { g0: { img: 'arena_xa_g0', mood: 'dust', el: [19.8, 16, 13.2, 7.3] }, g1: { img: 'arena_xa_g1', el: [20.2, 16.4, 14.2, 7.8] }, g2: { img: 'arena_xa_g2', el: [20, 15.2, 14.6, 8.8] }, g3: { img: 'arena_xa_g3', el: [21, 15.6, 13.6, 7.8] }, boss: { img: 'arena_xa_boss', el: [20, 16.3, 13.6, 7] } },
    gens: [
      Object.assign(sheet('xa_g0', 280), { name: '병마용 장군', el: 'earth', light: '#C08CFF', baseCol: '#C08CFF', colors: { a: '#9A5A42', b: '#4A2A24', c: '#FFE0C8', d: '#B070FF' }, say: '쩌적… 병사들이 무너지자, 이천 년 동안 서 있던 흙 장군의 눈에 보랏빛이 켜졌다!',
        skills: ['summon', 'slam', 'charge3', 'cross', 'shieldup', 'quake', 'fan', 'spin', 'chargeslam', 'ring'], skName: { summon: '흙병사 깨우기', slam: '흙주먹', charge3: '세 번 베기', cross: '십자 베기', shieldup: '흙 갑옷 두르기', quake: '땅굴 흔들기', fan: '흙 파편', spin: '청동 검 돌리기', chargeslam: '크게 내려치기', ring: '보랏빛 균열' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('xa_g1', 320), { name: '청동 전차 수호병', el: 'thunder', light: '#E0B060', baseCol: '#E0B060', colors: { a: '#6A5230', b: '#2E2418', c: '#FFE6B0', d: '#B98CFF' }, say: '덜컹덜컹! 부서진 전차 바퀴가 모여 청동 말의 몸이 되었다. 긴 창이 번쩍인다!',
        skills: ['charge', 'charge3', 'boomer', 'fan', 'chain', 'leap', 'laser', 'quake', 'donut', 'blades'], skName: { charge: '전차 돌격', charge3: '세 번 돌격', boomer: '바퀴 던지기', fan: '창 부채', chain: '청동 번개', leap: '말발굽 찍기', laser: '창끝 번개', quake: '말발굽 울림', donut: '바퀴 고리', blades: '청동 칼날' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } }),
      Object.assign(sheet('xa_g2', 310), { name: '수은 용', el: 'water', light: '#DDE6F5', baseCol: '#DDE6F5', colors: { a: '#AEBBD0', b: '#46506A', c: '#FFFFFF', d: '#B98CFF' }, say: '은빛 강물이 소용돌이치며 솟아오른다. 수은으로 된 용이 고개를 들었다!',
        skills: ['tsunami', 'poison', 'spiral', 'breath', 'wpillar', 'whirl', 'homing', 'bubble', 'burrow', 'split'], skName: { tsunami: '수은 물결', poison: '은빛 독 안개', spiral: '은빛 소용돌이', breath: '수은 숨결', wpillar: '수은 기둥', whirl: '강물 휘감기', homing: '따라오는 은방울', bubble: '은방울', burrow: '강 속으로', split: '흩어지는 은방울' },
        cjRule: { only: ['fire', 'thunder'], cut: 0.2, txt: '불·번개 스킬만 통해요' } }),
      Object.assign(sheet('xa_g3', 310), { name: '청동 학', el: 'wind', light: '#FFD86A', baseCol: '#FFD86A', colors: { a: '#7A6030', b: '#2E2A1C', c: '#FFF2C8', d: '#B98CFF' }, say: '황금 더미 위에 서 있던 청동 학이 날개를 폈다. 깃털 하나하나가 칼날이다!',
        skills: ['blades', 'windwall', 'leap', 'fan', 'crows', 'spiral', 'homing', 'tele', 'cross', 'orbit'], skName: { blades: '깃털 칼날', windwall: '날갯짓 바람', leap: '날아올라 찍기', fan: '깃털 부채', crows: '청동 새 떼', spiral: '회오리 깃털', homing: '따라오는 깃털', tele: '날아 숨기', cross: '십자 깃털', orbit: '맴도는 깃털' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('xa_boss', 335), { name: '깨어난 진시황', el: 'dark', light: '#B070FF', baseCol: '#B070FF', colors: { a: '#2A2030', b: '#120C1C', c: '#FFE6B0', d: '#B070FF' },
      say: '"짐이 잠든 사이… 누가 감히 황릉의 문을 열었느냐!" 갈라진 흙 가면 사이로 보랏빛이 새어 나온다. 진시황이 옥좌에서 일어섰다!',
      skills: ['summon', 'realm', 'laser', 'blades', 'homing', 'gaze', 'meteor', 'cross', 'tsunami', 'orbit', 'charge3', 'cage', 'drain', 'quake', 'shadowleap', 'ring'],
      skName: { summon: '병마용 부르기', realm: '황제의 진', laser: '보랏빛 광선', blades: '청동 검기', homing: '따라오는 혼불', gaze: '황제의 눈빛', meteor: '별자리 떨어뜨리기', cross: '십자 검기', tsunami: '수은 물결', orbit: '아홉 청동 솥', charge3: '세 번 베기', cage: '청동 감옥', drain: '불로의 욕심', quake: '황릉 흔들기', shadowleap: '등 뒤 베기', ring: '황금 용 고리' },
      phase2: { at: 0.6, skills: ['realm', 'tsunami', 'laser', 'summon', 'meteor', 'homing', 'cage', 'charge3', 'orbit', 'drain', 'shadowleap', 'cross'], say: '흙 가면이 깨졌다! 진시황이 황릉 전체의 힘을 끌어모은다 — 진과 수은 물결이 잦아져요' },
      cjRule: { only: ['light', 'fire'], cut: 0.5, txt: '빛·불 스킬만 통해요' }, spdK: 1.6 }),
    set: { id: 'qs', name: '황릉의 위엄', color: '#B98CFF',
      fx: [{ n: 2, key: 'setShield', v: 12, txt: '30초마다 5초 동안 보호막 (최대 체력의 12%)' }, { n: 3, key: 'setGust', v: 20, txt: '청동 검기 — 공격이 맞으면 20% 확률로 칼날 한 번 더 (공격력·마력 중 큰 쪽의 50%, 바람 속성)' }, { n: 5, key: 'setCdCut', v: 10, txt: '스킬 재사용 시간 −10%' }, { n: 7, key: 'setGust', v: 12, txt: '청동 검기가 나올 확률 +12%' }] },
    setDesc: '검은 옻칠과 금빛 용을 두른 황제의 장비 (전설 세트). 깨어난 진시황을 이기면 30% · 지키는 넷을 이기면 5% 확률로 하나.', worn: 'qs',
    sp: { id: 'nkSeal', base: 'nk10', name: '황제의 옥새 목걸이', desc: '금빛 용이 손잡이가 된 흰 옥 도장. 천하를 하나로 묶은 황제의 것이라고 해요. 깨어난 진시황을 이기면 10% 확률로.', good: ['dmg', 'magP', 'atkP', 'critD', 'hpP'], fix: { critD: 25 } },
    titles: [{ id: 'xa', name: '황릉을 잠재운 자', color: '#B98CFF', how: '진시황릉 던전에서 깨어난 진시황을 이기면' }, { id: 'xa1', name: '최초로 황릉을 잠재운 자', color: '#E6D4FF', how: '이번 시즌에 가장 먼저 깨어난 진시황을 이기면' }]
  });

  // ── 한라산 영실 (제주 서귀포) ──
  add({
    k: 'hn', name: '한라산 영실 던전', home: '서귀포', region: 0, icon: '🗿', color: '#FFB5D0', img: 'hn_boss_1', bx: 0.4, lv: { mob: [210, 236], gen: 400, boss: 600 },
    key: { name: '정낭 나무', gate: '영실 돌문', open: '영실 돌문이 열렸다! 북쪽 오백장군 바위로', col: '#FFB5D0' },
    txt: { hub: ['서쪽 돌하르방 수호신 · 동쪽 영등할망', '서쪽 김녕굴 큰 뱀 · 동쪽 흰 사슴'], bossSub: '큰 바위 칼을 들면 옆으로 피하세요',
      win: '오백장군이 다시 바위로 돌아갔다! 영실에 철쭉이 활짝 피었다!', done: '영실 골짜기에 안개가 걷혔어요. 지키는 넷을 만나고 정낭 나무를 모으면 또 도전할 수 있어요', first: '오백장군 돌거인을 처음으로 이겼어요!' },
    rooms: { in: '한라산 들머리', h1: '정낭이 있는 갈림길', r0: '귤밭 돌담길', g0: '돌하르방 마당', r1: '억새 바닷길', g1: '주상절리 벼랑', r2: '삼나무 숲길', h2: '영실 돌문 앞', r3: '용암 굴길', g2: '김녕굴 깊은 곳', r4: '구름 산길', g3: '백록담', boss: '영실 오백장군 바위' },
    path: {
      in: { lv: 210, mob: ['k83', 'k164', 'k163'], tree: 8, rock: 5, pond: 1 }, r0: { lv: 218, mob: ['k83', 'k163', 'k65'], tree: 9, rock: 6, pond: 0 }, r1: { lv: 218, mob: ['k162', 'k65', 'k164'], tree: 3, rock: 7, pond: 5 },
      r2: { lv: 226, mob: ['k163', 'k83', 'k162'], tree: 13, rock: 4, pond: 1 }, r3: { lv: 236, mob: ['f82', 'k163', 's82_1_1'], tree: 0, rock: 12, pond: 1 }, r4: { lv: 236, mob: ['f87', 'f77', 's87_1_1'], tree: 6, rock: 6, pond: 3 }
    },
    art: { g0: { img: 'arena_hn_g0', el: [19.6, 15.2, 13.6, 7.6] }, g1: { img: 'arena_hn_g1', el: [20.4, 15.6, 13.2, 7] }, g2: { img: 'arena_hn_g2', el: [20, 17.2, 13, 6.4] }, g3: { img: 'arena_hn_g3', el: [20.2, 16.2, 14, 8.6], blk: [[22, 6, 31, 11]] }, boss: { img: 'arena_hn_boss', mood: 'dust', el: [20, 15.2, 13.4, 6.4] } },
    gens: [
      Object.assign(sheet('hn_g0', 300), { name: '돌하르방 수호신', el: 'earth', light: '#FF9A4A', baseCol: '#FF9A4A', colors: { a: '#4A4A54', b: '#24242C', c: '#FFE0B0', d: '#FF9A4A' }, say: '"혼저 옵서… 힘부터 보여 줍서!" 마을을 지키던 돌하르방이 쿵쿵 걸어 나왔다!',
        skills: ['slam', 'quake', 'chargeslam', 'boomer', 'ring', 'meteor', 'leap', 'donut', 'mines', 'gaze'], skName: { slam: '돌주먹', quake: '쿵쿵 걸음', chargeslam: '두 손 내려치기', boomer: '돌 모자 던지기', ring: '용암 빛 고리', meteor: '현무암 비', leap: '뛰어 찍기', donut: '돌담 두르기', mines: '용암 구덩이', gaze: '부리부리한 눈' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('hn_g1', 280), { name: '영등할망', el: 'wind', light: '#A8E8FF', baseCol: '#A8E8FF', colors: { a: '#DFF4FF', b: '#3A6A9A', c: '#FFFFFF', d: '#7FD8FF' }, say: '2월이면 찾아오는 바람 할머니, 영등할망! "내 바람을 견디면 바닷길을 열어 주마!"',
        skills: ['windwall', 'whirl', 'spiral', 'tsunami', 'fan', 'tele', 'homing', 'ring', 'wpillar', 'cross'], skName: { windwall: '영등 바람', whirl: '돌개바람', spiral: '회오리 물방울', tsunami: '바닷물결', fan: '바람 부채', tele: '바람 타고 가기', homing: '따라오는 바람', ring: '물결 고리', wpillar: '용오름', cross: '십자 바람' },
        cjRule: { only: ['earth', 'fire'], cut: 0.2, txt: '땅·불 스킬만 통해요' } }),
      Object.assign(sheet('hn_g2', 290), { name: '김녕굴 큰 뱀', el: 'dark', light: '#FFA23D', baseCol: '#FFA23D', colors: { a: '#5A4024', b: '#2A1C14', c: '#FFE0A0', d: '#FF8A2A' }, say: '스르륵… 깊은 굴 안에서 주황색 눈 두 개가 켜졌다. 큰 뱀이 똬리를 풀었다!',
        skills: ['poison', 'burrow', 'tailchain', 'breath', 'hook', 'swamp', 'charge', 'spiral', 'whirl', 'fan'], skName: { poison: '독 안개', burrow: '땅속으로', tailchain: '꼬리 후리기', breath: '뱀의 숨', hook: '휘감아 끌기', swamp: '독 늪', charge: '달려들기', spiral: '비늘 회오리', whirl: '똬리 틀기', fan: '독침 부채' },
        cjRule: { only: ['light', 'thunder'], cut: 0.2, txt: '빛·번개 스킬만 통해요' } }),
      Object.assign(sheet('hn_g3', 290), { name: '백록담 흰 사슴', el: 'light', light: '#FFD0E4', baseCol: '#FFD0E4', colors: { a: '#FFFFFF', b: '#C8A0B4', c: '#FFFFFF', d: '#FF9AC4' }, say: '구름 사이로 흰 사슴이 내려왔다. 뿔에 핀 철쭉이 환하게 빛난다!',
        skills: ['charge', 'leap', 'orbit', 'homing', 'laser', 'spiral', 'ring', 'charge3', 'mist', 'tele'], skName: { charge: '뿔 돌진', leap: '구름 뛰기', orbit: '맴도는 꽃잎', homing: '따라오는 꽃빛', laser: '뿔의 빛', spiral: '철쭉 회오리', ring: '꽃잎 고리', charge3: '세 번 들이받기', mist: '산안개', tele: '구름 속으로' },
        cjRule: { fu: true, cut: 0.4, txt: '융합 스킬만 통해요 (평타·기본 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('hn_boss', 345), { name: '오백장군 돌거인', el: 'earth', light: '#FFC46A', baseCol: '#FFC46A', colors: { a: '#8A7460', b: '#3E3228', c: '#FFF2C8', d: '#FF9AC4' },
      say: '안개가 걷히자 늘어선 바위들이 하나로 모였다. "우리는… 설문대할망의 오백 아들이다!" 오백장군 돌거인이 일어섰다!',
      skills: ['slam', 'quake', 'meteor', 'summon', 'chargeslam', 'blades', 'boomer', 'sweep', 'leap', 'mines', 'ring', 'charge', 'shieldup', 'cross', 'barrage', 'roar'],
      skName: { slam: '바위 주먹', quake: '한라산 흔들기', meteor: '오백 바위 비', summon: '아우들 부르기', chargeslam: '바위 칼 내려치기', blades: '바위 검기', boomer: '바위 던지기', sweep: '바위 칼 휩쓸기', leap: '산 뛰어넘기', mines: '돌기둥 솟기', ring: '철쭉 고리', charge: '바위 돌진', shieldup: '돌 갑옷 두르기', cross: '십자 바위', barrage: '돌화살 쏟기', roar: '오백 아들의 함성' },
      phase2: { at: 0.6, skills: ['meteor', 'quake', 'chargeslam', 'summon', 'sweep', 'barrage', 'mines', 'leap', 'blades', 'boomer', 'cross', 'roar'], say: '오백 아들이 한목소리로 외친다! 바위 비와 큰 칼이 잦아져요' },
      cjRule: { only: ['water', 'fire'], cut: 0.5, txt: '물·불 스킬만 통해요' }, spdK: 1.5 }),
    set: { id: 'hs', name: '한라 장군', color: '#FFB5D0',
      fx: [{ n: 2, key: 'setDr', v: 7, txt: '받는 피해 −7%' }, { n: 3, key: 'setStand', v: 12, txt: '2초 이상 제자리에 서 있으면 받는 피해 −12%' }, { n: 5, key: 'setKillHeal', v: 5, txt: '몬스터를 잡으면 체력 5% 회복' }, { n: 7, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }] },
    setDesc: '검은 현무암에 철쭉이 핀 한라산 장군의 장비 (전설 세트). 오백장군 돌거인을 이기면 30% · 지키는 넷을 이기면 5% 확률로 하나.', worn: 'hs',
    sp: { id: 'nkHareu', base: 'nk10', name: '돌하르방 목걸이', desc: '분홍 끈에 단 작은 돌하르방. 지니고 있으면 든든해요. 오백장군 돌거인을 이기면 10% 확률로.', good: ['dmg', 'hpP', 'atkP', 'magP', 'critD'], fix: { critD: 25 } },
    titles: [{ id: 'hn', name: '한라산을 깨운 자', color: '#FFB5D0', how: '한라산 영실 던전에서 오백장군 돌거인을 이기면' }, { id: 'hn1', name: '최초로 한라산을 깨운 자', color: '#FFE0EC', how: '이번 시즌에 가장 먼저 오백장군 돌거인을 이기면' }]
  });

  // ── 오에산 (교토 옆 후시미) ──
  add({
    k: 'oe', name: '오에산 도깨비 던전', home: '후시미', region: 1, icon: '👹', color: '#FF6A5A', img: 'oe_boss_1', bx: 0.6, lv: { mob: [300, 350], gen: 500, boss: 800 },
    key: { name: '오니 가면', gate: '쇠 대문', open: '쇠 대문이 열렸다! 북쪽 오니의 궁전으로', col: '#FF6A5A' },
    txt: { hub: ['서쪽 이바라키 · 동쪽 붉은 오니', '서쪽 푸른 오니 · 동쪽 땅거미'], bossSub: '호리병을 기울이면 불이 쏟아져요',
      win: '오니의 우두머리 슈텐도지를 물리쳤다! 오에산에 아침이 왔다!', done: '쇠 궁전이 조용해졌어요. 오니 넷을 이기고 가면을 모으면 또 도전할 수 있어요', first: '슈텐도지를 처음으로 이겼어요!' },
    rooms: { in: '오에산 가는 길', h1: '비 내리는 갈림길', r0: '무너진 성문 길', g0: '한밤의 성문 터', r1: '붉은 바위 골짜기', g1: '붉은 오니의 터', r2: '단풍 산길', h2: '쇠 대문 앞', r3: '물안개 계곡길', g2: '푸른 폭포', r4: '거미줄 숲길', g3: '땅거미 동굴', boss: '오니의 쇠 궁전' },
    path: {
      in: { lv: 300, mob: ['k218', 'k219', 'k225'], tree: 9, rock: 4, pond: 2 }, r0: { lv: 320, mob: ['k225', 'k291', 'k218'], tree: 6, rock: 6, pond: 3 }, r1: { lv: 320, mob: ['k226', 'k218', 'k291'], tree: 2, rock: 11, pond: 1 },
      r2: { lv: 335, mob: ['k219', 'k226', 'k225'], tree: 12, rock: 4, pond: 1 }, r3: { lv: 350, mob: ['k225', 'k219', 'k226'], tree: 6, rock: 5, pond: 6 }, r4: { lv: 350, mob: ['k291', 'k226', 'k219'], tree: 13, rock: 4, pond: 1 }
    },
    art: { g0: { img: 'arena_oe_g0', el: [20, 14.2, 14.2, 7.6] }, g1: { img: 'arena_oe_g1', mood: 'dust', el: [20.8, 15.2, 13.6, 7.8] }, g2: { img: 'arena_oe_g2', el: [19, 15.8, 14, 8.2] }, g3: { img: 'arena_oe_g3', el: [20.4, 14.8, 14.2, 8.4] }, boss: { img: 'arena_oe_boss', el: [20, 14.6, 15, 7.3] } },
    gens: [
      Object.assign(sheet('oe_g0', 275), { name: '한 팔 오니 이바라키', el: 'dark', light: '#C89AFF', baseCol: '#C89AFF', colors: { a: '#4A2A6A', b: '#1E1230', c: '#FFFFFF', d: '#FF5A6A' }, say: '"내 팔을 벤 자가 여기 또 있느냐…" 성문 위에서 흰 머리 오니가 내려왔다!',
        skills: ['blades', 'shadowleap', 'charge3', 'cross', 'hook', 'tele', 'spin', 'fan', 'split', 'homing'], skName: { blades: '보랏빛 검기', shadowleap: '등 뒤 베기', charge3: '세 번 베기', cross: '십자 베기', hook: '도깨비 손', tele: '빗속으로 사라지기', spin: '칼 돌리기', fan: '손톱 부채', split: '그림자 분신', homing: '따라오는 도깨비불' },
        cjRule: { only: ['light', 'fire'], cut: 0.2, txt: '빛·불 스킬만 통해요' } }),
      Object.assign(sheet('oe_g1', 295), { name: '붉은 오니', el: 'fire', light: '#FF7A4A', baseCol: '#FF7A4A', colors: { a: '#C8322A', b: '#5A1414', c: '#FFE6B0', d: '#FFB04A' }, say: '쿵! 쇠 방망이가 땅을 찍었다. 금빛 뿔의 붉은 오니가 크게 웃는다!',
        skills: ['slam', 'chargeslam', 'quake', 'spin', 'charge', 'breath', 'leap', 'meteor', 'ring', 'roar'], skName: { slam: '쇠 방망이', chargeslam: '크게 내려치기', quake: '땅 울리기', spin: '방망이 돌리기', charge: '붉은 돌진', breath: '불 뿜기', leap: '뛰어 찍기', meteor: '불돌 비', ring: '불꽃 고리', roar: '오니의 고함' },
        cjRule: { only: ['water', 'wind'], cut: 0.2, txt: '물·바람 스킬만 통해요' } }),
      Object.assign(sheet('oe_g2', 295), { name: '푸른 오니', el: 'water', light: '#7FC8FF', baseCol: '#7FC8FF', colors: { a: '#2A5AA8', b: '#142A5A', c: '#FFFFFF', d: '#7FD8FF' }, say: '폭포가 둘로 갈라졌다. 쇠사슬을 감은 푸른 오니가 물을 휘감으며 걸어 나온다!',
        skills: ['hook', 'tsunami', 'whirl', 'chain', 'wpillar', 'boomer', 'donut', 'ice', 'spiral', 'slam'], skName: { hook: '쇠사슬 갈고리', tsunami: '폭포 물결', whirl: '물 휘감기', chain: '사슬 번개', wpillar: '물기둥', boomer: '사슬 던지기', donut: '사슬 고리', ice: '차가운 물바닥', spiral: '물방울 회오리', slam: '푸른 주먹' },
        cjRule: { only: ['thunder', 'earth'], cut: 0.2, txt: '번개·땅 스킬만 통해요' } }),
      Object.assign(sheet('oe_g3', 270), { name: '땅거미', el: 'earth', light: '#FFE08A', baseCol: '#FFE08A', colors: { a: '#5A3A20', b: '#241610', c: '#FFFFFF', d: '#FFB04A' }, say: '은빛 거미줄이 천장에서 내려온다. 오니 가면을 쓴 커다란 땅거미가 다리를 폈다!',
        skills: ['cage', 'mines', 'poison', 'leap', 'summon', 'fan', 'burrow', 'homing', 'spiral', 'swamp'], skName: { cage: '거미줄 감옥', mines: '거미알 함정', poison: '독 안개', leap: '천장에서 덮치기', summon: '새끼 거미 부르기', fan: '거미줄 부채', burrow: '땅속으로', homing: '따라오는 실뭉치', spiral: '은실 회오리', swamp: '끈끈한 거미줄' },
        cjRule: { basic: true, cut: 0.3, txt: '기본 스킬만 통해요 (평타·융합 스킬 무효)' } })
    ],
    boss: Object.assign(sheet('oe_boss', 335), { name: '슈텐도지', el: 'fire', light: '#FF5A3A', baseCol: '#FF5A3A', colors: { a: '#B8241E', b: '#3A0E14', c: '#FFE0A0', d: '#FF8A3A' },
      say: '"오에산의 주인은 나다! 어디 한번 놀아 볼까!" 붉은 머리의 오니 우두머리 슈텐도지가 큰 호리병을 어깨에 메고 일어섰다!',
      skills: ['breath', 'slam', 'charge', 'spin', 'meteor', 'summon', 'blades', 'chargeslam', 'homing', 'leap', 'quake', 'orbit', 'cross', 'roar', 'bomb', 'ring'],
      skName: { breath: '호리병 불길', slam: '오니 주먹', charge: '붉은 돌진', spin: '큰 칼 돌리기', meteor: '불돌 비', summon: '작은 오니 부르기', blades: '검은 검기', chargeslam: '큰 칼 내려치기', homing: '따라오는 도깨비불', leap: '궁전 뛰어넘기', quake: '오에산 흔들기', orbit: '도깨비불 고리', cross: '십자 불꽃', roar: '우두머리의 고함', bomb: '불 호리병 던지기', ring: '불꽃 고리' },
      phase2: { at: 0.6, skills: ['breath', 'bomb', 'chargeslam', 'meteor', 'spin', 'summon', 'charge', 'orbit', 'homing', 'blades', 'quake', 'cross'], say: '슈텐도지의 뿔에 불이 붙었다! 호리병 불길과 큰 칼이 잦아져요' },
      cjRule: { only: ['water', 'light'], cut: 0.5, txt: '물·빛 스킬만 통해요' }, spdK: 1.6 }),
    set: { id: 'on', name: '오니 우두머리', color: '#FF6A5A',
      fx: [{ n: 2, key: 'setSpd', v: 6, txt: '이동 속도 +6%' }, { n: 3, key: 'setLowDmg', v: 12, txt: '체력 50% 아래일 때 주는 피해 +12%' }, { n: 5, key: 'setTail', v: 15, txt: '기세 — 몬스터를 잡으면 5초 동안 주는 피해 +15% · 이동 속도 +15%' }, { n: 7, key: 'setLowDmg', v: 10, txt: '체력 50% 아래일 때 주는 피해 +10% 더' }] },
    setDesc: '붉은 옻칠과 검은 쇠, 금빛 뿔로 만든 오니의 장비 (전설 세트). 슈텐도지를 이기면 30% · 오니 넷을 이기면 5% 확률로 하나.', worn: 'on',
    sp: { id: 'nkGourd', base: 'nk10', name: '금 호리병 목걸이', desc: '슈텐도지가 아끼던 호리병을 작게 본떴어요. 흔들면 찰랑 소리가 나요. 슈텐도지를 이기면 10% 확률로.', good: ['dmg', 'atkP', 'magP', 'critD', 'mpP'], fix: { critD: 25 } },
    titles: [{ id: 'oe', name: '오에산의 새 주인', color: '#FF6A5A', how: '오에산 도깨비 던전에서 슈텐도지를 이기면' }, { id: 'oe1', name: '최초의 오에산 새 주인', color: '#FFD0C8', how: '이번 시즌에 가장 먼저 슈텐도지를 이기면' }]
  });

  /* ───── 시간의 틈 (12/31 선생님 "각 던전에 전설 아이템들도 세트랑 특별 만들어줘") ─────
   *  단계가 없는 마지막 던전이라 늘 Lv3 세기(dt 3 · 환생 20번 착용) · 주는 곳 = game.js tgDrop · ⚠ 그림은 현자 세트를 잠시 빌려 씀 */
  gear({
    set: { id: 'tm', name: '자격루의 시간', color: '#7FE8D0', rallySec: 5, rallyCd: 60, rallyDr: 30, rallyName: '되감는 시간!',
      fx: [{ n: 2, key: 'setCdCut', v: 8, txt: '스킬 재사용 시간 −8%' }, { n: 3, key: 'setDr', v: 8, txt: '받는 피해 −8%' }, { n: 5, key: 'setRally', v: 20, txt: '되감는 시간 — 체력이 30% 아래가 되면 5초 동안 받는 피해 −30% · 주는 피해 +20% (60초마다)' }, { n: 7, key: 'setCdCut', v: 7, txt: '스킬 재사용 시간 −7% 더' }] },
    setDesc: '스스로 때를 알리는 물시계 자격루의 빛을 담은 장비 (전설 세트). 시간을 삼킨 요괴왕을 이기면 30% 확률로 하나.', worn: 'sg',
    sp: { id: 'nkSun', base: 'nk10', name: '앙부일구 목걸이', desc: '하늘을 우러르는 솥 모양 해시계, 앙부일구를 본뜬 목걸이. 시간을 삼킨 요괴왕을 이기면 10% 확률로.', good: ['dmg', 'atkP', 'magP', 'critD', 'hpP'], fix: { critD: 25 } }
  }, '시간을 삼킨 요괴왕');
})();
