/* 새 던전 (선생님 12/27 "한반도에는 백두산(보스는 백두산 호랑이), 제주도 … 형식과 세기는 기존의 던전과 비슷하게")
 *  탄금대(data.js CJ)와 같은 틀: 13칸 = 들머리 → 가운데 1(좌우 장수 둘) → 가운데 2(좌우 장수 둘) → 보스 방. korea.js·regionboss.js 다음, world.js 앞에서 불러야 함
 *  던전 하나 = D.ND[키]. 맵 표시 = M.nk(키)·M.nd('path'|'hub'|'gen'|'boss')·M.ni(번호)
 *  저장 = 키 + 'g'(이긴 장수 넷)·'At'(처음 이긴 때)·'Best'(최단)·'Win'(이긴 횟수) · 찾은 약점은 탄금대와 같이 cjFound
 *  새 던전을 더할 때: 아래 add({...}) 한 묶음만 쓰면 지도·단계·지킴이·파티·구슬 밖의 기록까지 저절로 이어짐 */
(function () {
  'use strict';
  const D = window.GoRPGData, ITEMS = D.ITEMS, NAME = D.KOREA.NAME, W2 = 40, H2 = 28;
  const KEYS = [];
  D.ND = {}; Object.defineProperty(D, 'ND_KEYS', { value: KEYS });

  // 칸 자리 [이름표, 열, 행, 종류, 번호] · 이어진 곳은 LINK
  const CELL = [['in', 3, 5, 'path'], ['h1', 3, 4, 'hub', 0], ['r0', 2, 4, 'path'], ['g0', 1, 4, 'gen', 0], ['r1', 4, 4, 'path'], ['g1', 5, 4, 'gen', 1], ['r2', 3, 3, 'path'],
    ['h2', 3, 2, 'hub', 1], ['r3', 2, 2, 'path'], ['g2', 1, 2, 'gen', 2], ['r4', 4, 2, 'path'], ['g3', 5, 2, 'gen', 3], ['boss', 3, 1, 'boss']];
  const LINK = ['in-h1', 'h1-r0', 'r0-g0', 'h1-r1', 'r1-g1', 'h1-r2', 'r2-h2', 'h2-r3', 'r3-g2', 'h2-r4', 'r4-g3', 'h2-boss'], linked = (a, b) => LINK.includes(a + '-' + b) || LINK.includes(b + '-' + a);

  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // 칸 번호: 0 풀밭 · 1 길 · 2 나무 · 3 바위 · 4 물 · 5 꽃
  function grid(id, ex, kind, art, P) {
    const r = seeded('nd-' + id), t = new Array(W2 * H2).fill(0), cx = W2 >> 1, cy = H2 >> 1, room = kind !== 'path';
    const get = (x, y) => (x < 0 || y < 0 || x >= W2 || y >= H2 ? 2 : t[y * W2 + x]), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W2 && y < H2) t[y * W2 + x] = v; };
    if (art) {   // 그림 방 = 그림 속 둥근 터(가로 17·세로 10.5칸)와 나가는 길만 걸음, blk 는 그림 속 물건 자리
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (((x + 0.5 - cx) / 17) ** 2 + ((y + 0.5 - cy) / 10.5) ** 2 > 1) set(x, y, 2);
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

  function add(q) {
    const k = q.k, home = NAME[q.home].id, lv = { mob: q.lv.mob, gen: q.lv.gen, boss: q.lv.boss }, at = {}; CELL.forEach(c => { at[c[1] + ',' + c[2]] = c[0]; });
    const rows = CELL.map(([nm, cx, cy, kind, i]) => {
      const id = k + '_' + nm, ex = {}; [['u', 0, -1], ['d', 0, 1], ['l', -1, 0], ['r', 1, 0]].forEach(([sd, dx, dy]) => { const to = at[(cx + dx) + ',' + (cy + dy)]; if (to && linked(nm, to)) ex[sd] = k + '_' + to; });
      if (nm === 'in') ex.d = home;
      const P = q.path[nm], art = q.art[nm];
      return { id, name: q.rooms[nm], pos: [cx, cy], kind, data: { w: W2, h: H2, region: q.region, t: grid(id, ex, kind, art, P), exits: ex, mons: P ? { list: P.mob.map((f, j) => ({ f, lv: P.lv, n: [8, 6, 5][j] })) } : {}, pub: true, noBack: nm === 'in',
        nk: k, nd: kind, ni: i, art: art && art.img ? art.img : null, cjMood: art ? art.mood : null, rec: P ? P.lv : kind === 'boss' ? lv.boss : kind === 'gen' ? lv.gen : lv.mob[0] } };
    });
    const gens = q.gens.map((g, i) => Object.assign({ immune: null, shape: 'golem', kind: 'boss', noKnock: true, hard: true, bh: 260, aura: true, spdK: 1.4, aspd: 2, nb: 3, skCd: [1.1, 1.8], ndGen: i, ndK: k, cjKey: k + '_g' + i }, g));
    const boss = Object.assign({ immune: null, shape: 'golem', kind: 'boss', noKnock: true, hard: true, noCC: true, bh: 300, aura: true, spdK: 1.5, aspd: 2.25, nb: 6, skCd: [0.9, 1.5], ndBoss: true, ndK: k, cjKey: k + '_boss' }, q.boss);
    D.DGT.dg[k] = { name: q.name, mob: lv.mob, gen: [lv.gen, lv.gen], boss: lv.boss, bx: q.bx, img: q.img, bossName: boss.name };
    D.ND[k] = { k, on: true, name: q.name, home, homeName: q.home, rows, gens, boss, lv, entry: k + '_in', hub2: k + '_h2', bossMap: k + '_boss', key: q.key, txt: q.txt, set: q.set.id, sp: q.sp.id, icon: q.icon, color: q.color, pos: q.pos };
    KEYS.push(k); if (!D.KOREA.DGV.includes(home)) D.KOREA.DGV.push(home);
    // 세트 9부위 (data.js SETS 와 같은 모양) + 특별 장비 1개
    const S = D.SETS[q.set.id] = Object.assign({ boss: boss.name, drop: 0.30, spDrop: 0.10, genDrop: 0.05, pvpHalf: true }, q.set), U = q.set.id.toUpperCase();
    [['sw', 'weapon', '검', { look: 'sword' }], ['st', 'weapon', '지팡이', { look: 'staff' }], ['hm', 'helmet', '투구'], ['ar', 'armor', '갑옷'], ['bt', 'boots', '신발'], ['rg', 'ring', '반지'], ['cp', 'cape', '망토'], ['bl', 'belt', '벨트'], ['nk', 'neck', '목걸이']].forEach(([p, slot, nm, ex], i) => {
      const B = ITEMS[p + '10'], id = p + U; if (ITEMS[id]) throw new Error('이미 있는 장비 ' + id);
      ITEMS[id] = Object.assign({ id, slot, name: S.name + ' ' + nm, tier: 9, rare: true, legend: true, set: S.id, req: 100, st: Object.assign({}, B.st), price: B.price, noTrade: true, desc: q.setDesc }, i < 6 ? { icon79: 'set_' + S.id + '_' + p } : {}, i < 5 ? { worn: q.worn } : {}, ex || {});
    });
    const X = q.sp, B = ITEMS[X.base];
    ITEMS[X.id] = { id: X.id, slot: B.slot, name: X.name, tier: 9, rare: true, legend: true, special: true, req: 100, st: Object.assign({}, ...Object.entries(B.st).map(([a, v]) => ({ [a]: Math.round(v * 1.2) }))), price: B.price, noTrade: true, desc: X.desc, goodOpts: X.good, fixOpt: X.fix };
    q.titles.forEach(t => D.TITLES.push(t));
  }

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
      { name: '용암 바위 거인', ri: 4, skin: 'c', el: 'fire', light: '#FF7A3A', baseCol: '#FF7A3A', colors: { a: '#8A3A2A', b: '#3A1A1A', c: '#FFD0A0', d: '#FF7A3A' }, say: '식은 줄 알았던 용암이 다시 끓는다… 바위 거인이 방울을 움켜쥐고 일어섰다!',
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
    setDesc: '백두산을 지키는 산군의 줄무늬를 새긴 장비 (전설 세트). 백두산 호랑이를 이기면 30% · 수호 요괴 넷을 이기면 5% 확률로 하나.', worn: 'bk',
    sp: { id: 'nkBell', base: 'nk10', name: '산신령의 방울 목걸이', desc: '흔들면 산이 대답한다는 산신령의 방울. 백두산 호랑이를 이기면 10% 확률로.', good: ['dmg', 'atkP', 'magP', 'critD', 'hpP'], fix: { crit: 10 } },
    titles: [{ id: 'bt', name: '산군을 잠재운 자', color: '#FFB45C', how: '백두산 천지 던전에서 백두산 호랑이를 이기면' }, { id: 'bt1', name: '최초로 산군을 잠재운 자', color: '#FF8A3D', how: '이번 시즌에 가장 먼저 백두산 호랑이를 이기면' }]
  });
})();
