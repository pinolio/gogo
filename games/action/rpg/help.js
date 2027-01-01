/* skillcom RPG 도움말 = 그림과 도표 (선생님 2027-01-01 "글로 표현하기보다 그림이나 도표 식으로 간략하게")
 *  make(x) → { page(칸) = 그림 도움말 html, hydrate(창) = 게임 그림(data-hp) 채우기 }
 *  숫자는 되도록 게임 값(data.js 등)에서 읽음. 규칙을 바꾸면 여기 짧은 글과 game.js helpHtml(자세한 글)도 함께 확인할 것
 *  그림 이름은 world.js img79 로 불러서 현실감 그림(img/real)이 있으면 저절로 그것을 씀 */
(function () {
  const css = `
  .hp{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.hp p{margin:0}.hp-s{border:2px solid #3A4FA8;border-radius:14px;background:linear-gradient(180deg,#1B2660,#121A46);padding:10px 12px 12px;min-width:0}
  .hp-s>h4{margin:0 0 9px;color:#FFD23F;font-size:16px;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 9px}.hp-s>h4 small{color:#9AE6FF;font-size:12.5px;font-weight:600}
  .hp-i{object-fit:contain;display:block;margin:0 auto}
  .hp-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(var(--w,104px),46%),1fr));gap:8px}
  .hp-c{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;border:2px solid var(--c,#4A5CB8);border-radius:12px;background:#0E1538;padding:7px 5px 8px;min-width:0;color:#EAF0FF;font-size:12.5px;line-height:1.35;word-break:keep-all}
  .hp-c .hp-i,.hp-c canvas{height:var(--h,54px);width:100%}.hp-c>b{color:#FFFFFF;font-size:14px}.hp-c>small{color:#BFE3FF;font-size:12px}.hp-c em{font-style:normal;color:#FFD23F;font-weight:700}
  .hp-c>i.hp-no{position:absolute;left:-6px;top:-7px;width:22px;height:22px;border-radius:50%;background:#FFD23F;color:#1D2340;font:800 13px/22px sans-serif}
  .hp-c .em{height:var(--h,54px);display:grid;place-items:center;font-size:calc(var(--h,54px)*.66);line-height:1;white-space:nowrap}
  .hp-f{display:flex;align-items:stretch;gap:5px}.hp-f>.hp-c{flex:1 1 0}.hp-f>i,.hp-f>s{flex:none;align-self:center;font-style:normal;text-decoration:none;color:#FFD23F;font-size:19px;font-weight:900}
  .hp-b{display:inline-block;border-radius:99px;padding:1px 9px;font-size:12px;font-weight:800;background:var(--c,#FFD23F);color:#1D2340}
  .hp-n{margin-top:8px!important;color:#FFF0C0;font-size:13px;line-height:1.5;word-break:keep-all}.hp-n b{color:#FFD23F}
  .hp-st{display:flex;align-items:flex-end;gap:4px}.hp-st>div{flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-start;align-items:center;gap:1px;text-align:center;border-radius:9px 9px 0 0;border:2px solid var(--c);border-bottom-width:5px;background:#0E1538;padding:5px 2px;font-size:12px;line-height:1.3;color:#EAF0FF;word-break:keep-all}
  .hp-st b{color:var(--c);font-size:13.5px}.hp-st .hp-i{height:34px;max-width:100%}
  .hp-bar{display:grid;gap:5px}.hp-bar>div{display:grid;grid-template-columns:var(--n,64px) 1fr;gap:8px;align-items:center;font-size:13px;color:#FFFFFF}.hp-bar>div>span{position:relative;height:20px;border-radius:6px;background:#0B1030}
  .hp-bar u{position:absolute;top:0;bottom:0;border-radius:6px;background:var(--c);color:#1D2340;font-size:11.5px;font-weight:800;line-height:20px;text-align:center;text-decoration:none;white-space:nowrap}
  .hp-k{display:grid;gap:5px;min-width:0}.hp-k>div{display:flex;gap:5px;padding-left:var(--p,0)}.hp-k span{flex:1 1 0;min-width:0;max-width:94px;border-radius:8px;border:2px solid #0A0E24;border-bottom-width:5px;background:var(--c,#2A3676);color:var(--t,#9CB4FF);text-align:center;padding:3px 1px 2px;font-size:11px;line-height:1.25;word-break:keep-all;overflow:hidden}
  .hp-k span b{display:block;font-size:15px}.hp-k span.w{flex:3 1 0;max-width:240px}
  .hp-lg{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
  .hp-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}
  .hp-box{border:2px solid var(--c);border-radius:12px;background:#0E1538;padding:8px 10px;color:#EAF0FF;font-size:13px;line-height:1.55;word-break:keep-all}.hp-box>b:first-child{display:block;color:var(--c);font-size:15px;margin-bottom:2px}.hp-box ul{margin:0;padding:0;list-style:none}
  .hp-x{display:grid;grid-template-columns:1fr 1.1fr 1fr;gap:6px;max-width:520px;margin:0 auto;align-items:center}.hp-x .u{grid-column:2}.hp-x .l{grid-column:1}.hp-x .hp-c{--h:44px}
  .hp-e{display:grid;grid-template-columns:repeat(20,1fr);gap:3px;align-items:end}.hp-e>div{display:flex;flex-direction:column;justify-content:flex-end;height:118px;text-align:center;font-size:10.5px;white-space:nowrap;color:#FFFFFF}.hp-e u{display:block;border-radius:4px 4px 0 0;background:var(--c);text-decoration:none}.hp-e b{color:#FFD23F;font-size:11px}
  .hp-d{display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:6px;max-width:430px;margin:0 auto}.hp-d>div{display:grid;gap:6px;align-content:center}.hp-d .hp-c{--h:34px;padding:4px 3px;flex-direction:row;gap:5px;text-align:left}.hp-d .hp-c .hp-i{width:38px;margin:0;flex:none}
  .hp-ch{display:flex;flex-wrap:wrap;gap:6px}.hp-ch>span{display:flex;align-items:center;gap:6px;border:2px solid var(--c,#4A5CB8);border-radius:99px;background:#0E1538;padding:3px 11px 3px 6px;font-size:12.5px;color:#FFFFFF}.hp-ch .hp-i{width:26px;height:26px;margin:0}
  .hp-r{display:grid;grid-template-columns:84px 1fr;gap:5px 8px;align-items:center}.hp-r>b{display:flex;align-items:center;gap:5px;font-size:13px;color:var(--c,#FFFFFF)}.hp-r>b .hp-i{width:24px;height:24px;margin:0}.hp-r>div{display:grid;grid-template-columns:repeat(var(--k,6),minmax(0,1fr));gap:4px}
  .hp-r .m{border-radius:8px;border:2px solid var(--c,#4A5CB8);background:#0E1538;text-align:center;font-size:10.5px;line-height:1.2;color:#EAF0FF;padding:3px 1px;word-break:keep-all}.hp-r .m .hp-i{width:28px;height:28px}
  .hp-t{display:grid;gap:7px}.hp-t>div{display:grid;grid-template-columns:86px repeat(4,minmax(0,1fr));gap:6px;align-items:center}.hp-t .wp{text-align:center;color:#FFD23F;font-size:12.5px;font-weight:700}.hp-t .wp .hp-i{height:32px}.hp-t .hp-c{--h:62px;padding:4px 2px 5px;font-size:11px;line-height:1.25}.hp-t .hp-c>b{font-size:12px}.hp-t .hp-c>small{font-size:11px}
  .hp-wp{display:grid;grid-template-columns:42px 1fr;gap:6px;align-items:center;text-align:left}.hp-wp .hp-i{width:42px;height:42px}.hp-wp b{font-size:13.5px}.hp-wp p{display:grid;grid-template-columns:28px 1fr;gap:5px;align-items:center;font-size:11px;color:#BFE3FF;line-height:1.3}.hp-wp p s{display:block;height:7px;border-radius:4px;background:linear-gradient(90deg,var(--c) var(--v),#2A3676 var(--v));text-decoration:none}
  .hp-svg{display:block;width:100%;max-width:var(--m,560px);margin:0 auto;height:auto}.hp-svg text{font-family:inherit;font-weight:700}
  .hp-more{min-width:0;overflow-x:auto;border:2px dashed #6E86E8;border-radius:12px;padding:0 12px}.hp-more>summary{cursor:pointer;padding:9px 2px;color:#9AE6FF;font-weight:700;font-size:14px}.hp-more[open]{padding-bottom:10px}
  @media(max-width:720px){.hp-f{gap:3px}.hp-f>i{font-size:13px}.hp-f .em{font-size:26px}.hp-f.n4{flex-wrap:wrap;justify-content:center}.hp-f.n4>.hp-c{flex:1 1 36%;max-width:46%}.hp-c .em.m{font-size:17px}.hp-e{grid-template-columns:repeat(10,1fr)}.hp-e>div{height:84px}.hp-k span{font-size:9.5px}.hp-k span b{font-size:13px;white-space:nowrap}.hp-k>div:first-child span:first-child b{font-size:10px;line-height:17px}.hp-d b{font-size:11.5px;letter-spacing:-.5px}.hp-t>div{grid-template-columns:repeat(4,minmax(0,1fr))}.hp-t .wp{grid-column:1/-1;display:flex;gap:8px;align-items:center}.hp-t .wp .hp-i{margin:0;height:26px}.hp-st.wr{flex-wrap:wrap}.hp-st.wr>div{flex:1 1 28%;min-height:0!important;border-radius:9px}.hp-r{grid-template-columns:1fr}}`;

  function make(x) {
    const { D, WP, BOOK, MJ, SJ, GA, SF, MS60, S, kn, fmt, item, town, iconOf, KEYACT, keyOf } = x, H = D.HELL, EL = D.ELEM, ME = id => EL[id].name;
    // ── 부품
    const im = (n, st) => `<img class="hp-i" data-hp="${n}" alt=""${st ? ` style="${st}"` : ''}>`, src = (u, st) => `<img class="hp-i" src="${u}" loading="lazy" alt=""${st ? ` style="${st}"` : ''}>`, em = e => `<span class="em${[...e].length > 2 ? ' m' : ''}">${e}</span>`, it = id => src(item(id));
    const sec = (t, sub, body) => `<section class="hp-s"><h4>${t}${sub ? `<small>${sub}</small>` : ''}</h4>${body}</section>`;
    const card = (pic, name, sub, c, no) => `<div class="hp-c"${c ? ` style="--c:${c}"` : ''}>${no ? `<i class="hp-no">${no}</i>` : ''}${pic}<b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const flow = (L, ar) => `<div class="hp-f${L.length > 3 ? ' n4' : ''}">${L.map((h, i) => (i && !(ar && ar[i - 1] === '') ? `<i>${(ar && ar[i - 1]) || '▶'}</i>` : '') + h).join('')}</div>`, grid = (L, w, h) => `<div class="hp-g" style="--w:${w || 104}px;--h:${h || 54}px">${L.join('')}</div>`;
    const note = t => `<p class="hp-n">💡 ${t}</p>`, box = (c, t, L) => `<div class="hp-box" style="--c:${c}"><b>${t}</b><ul>${L.map(q => `<li>${q}</li>`).join('')}</ul></div>`;
    const stairs = (L, wrap) => `<div class="hp-st${wrap ? ' wr' : ''}">${L.map((q, i) => `<div style="--c:${q[2] || '#FFD23F'};min-height:${(q[4] || 62) + i * (q[3] == null ? 9 : q[3])}px">${q[5] || ''}<b>${q[0]}</b><span>${q[1]}</span></div>`).join('')}</div>`;
    const wpic = k => it(k + '8' in D.ITEMS ? k + '8' : k + '1'), DG = D.DGT.dg, KEYS = ['sx', 'ys', 'jj', 'cj', 'dr', 'bs'].concat(D.ND_KEYS);
    const P = {};

    // ── 어디로 갈까? : 모험 길 지도
    P.go = () => {
      const reb = S().reb || 0, s = S(), done = [s.lv >= D.MAX_LV || reb > 0 || s.hell > 0, reb > 0 || s.hell >= 50, !!s.kingAt, !!s.ysAt, !!(s.jjAt && s.cjWin && s.drAt && s.bsAt), D.ND_KEYS.every(k => s[k + 'At'])], cur = done.indexOf(false);
      const st = (i, pics, name, lv, tip) => `<div class="hp-c" style="--h:66px;--c:${done[i] ? '#5FE3A1' : cur === i ? '#FFD23F' : '#4A5CB8'}"><i class="hp-no"${done[i] ? ' style="background:#5FE3A1"' : ''}>${done[i] ? '✔' : i + 1}</i><div style="display:flex;width:100%;justify-content:center">${pics.map(n => im(n, 'flex:1 1 0;min-width:0')).join('')}</div><b>${name}</b><span class="hp-b" style="--c:${cur === i ? '#FFD23F' : '#9AE6FF'}">${cur === i ? '지금 여기! ' : ''}${lv}</span><small>${tip}</small></div>`;
      const here = x.region();
      return sec('🧭 모험 순서', '번호대로 따라가요', grid([
        st(0, ['rb0_3idle1', 'mon_r0_1'], '사냥터', `Lv.1~${D.MAX_LV}`, '마을 오른쪽 길로 나가요'), st(1, ['hell5_king', 'hell10_king'], '저승 열 관문', `Lv.${D.MAX_LV}`, '마지막 왕을 이기면 환생'), st(2, ['gw_grandpa', 'sx_king_idle'], '광개토대왕 던전', '숨은 던전', '🔎 할아버지의 이야기를 들어요'),
        st(3, ['ys_yi', 'ys_boss'], '이순신 장군님 던전', '숨은 던전', '🔎 벽화를 찾아요'), st(4, ['jj_boss', 'imugi', 'dr_boss_idle1', 'bs_boss_idle1'], '던전 네 곳', '환생 1번', '진주, 충주, 동래, 교토'), st(5, ['bs_tiger_idle1', 'ns_boss_1', 'lb_boss_1', 'wn_boss_1'], `새 던전 ${D.ND_KEYS.length}곳`, '환생 1번', '조선, 일본, 중국')], 210))
        + sec('🗺 마을 길', '노란 칸이 지금 있는 고장', `<div class="hp-bar">${D.REGIONS.map((R, i) => { const [a, b] = D.LV_RANGE[i]; return `<div><b style="color:${here === i ? '#FFD23F' : '#FFFFFF'}">${here === i ? '📍 ' : ''}${R.name}</b><span><u style="left:${a - 1}%;width:${b - a + 1}%;min-width:64px;${b > 90 ? 'left:auto;right:0;' : ''}--c:${here === i ? '#FFD23F' : ['#7CF0A0', '#9AE6FF'][i % 2]}">Lv.${a}~${b}</u></span></div>`; }).join('')}</div>`)
        + sec('😵 막혔을 때', '마을에서 강해져요', flow([card(im('n_kr_b_school'), '도술 서원', '새 스킬'), card(im('n_kr_b_forge'), '대장간', '장비 강화'), card(im('n_kr_b_potion'), '약방', '물약'), card(em('📈'), '스탯', `${kn('st')} 키로 올리기`)], ['+', '+', '+']));
    };

    // ── 조작 : 자판 그림 · 마우스 · 휴대폰
    P.key = () => {
      const C = { a: ['#FF8A5C', '#1D2340', '공격'], s: ['#7FA8FF', '#1D2340', '기본 스킬'], f: ['#C79BFF', '#1D2340', '융합 스킬'], m: ['#3DDCC0', '#1D2340', '스승의 비기'], p: ['#FF9FC4', '#1D2340', '물약과 도구'], w: ['#FFD23F', '#1D2340', '창 열기'], o: ['#7CF0A0', '#1D2340', '그 밖에'] };
      const G = { atk: 'a', hp: 'p', mp: 'p', tl: 'p', fq: 'f', fw: 'f', fe: 'f', fr: 'm', map: 'w', inv: 'w', sk: 'w', st: 'w', pet: 'w', ga: 'w', orb: 'w' }, NM = { atk: '공격', hp: '체력', mp: '마나', rc: '귀환', tl: '도구', au: '자동', sp: '펫 능력', ss: '세팅', talk: '말 걸기', map: '지도', inv: '가방', sk: '스킬', st: '스탯', pet: '펫', ga: '채집', orb: '구슬', fr: '스승' };
      const on = {}; KEYACT.forEach(([id]) => { const g = /^s\d/.test(id) ? 's' : G[id] || 'o'; on[keyOf(id)] = [g, NM[id] || (g === 's' ? '스킬' : '융합')]; }); if (!on.KeyJ) on.KeyJ = ['a', '공격']; if (!on.Escape) on.Escape = ['w', '닫기'];
      const k = (code, t, w) => { const q = on[code]; return `<span${w ? ' class="w"' : ''}${q ? ` style="--c:${C[q[0]][0]};--t:${C[q[0]][1]}"` : ''}><b>${t}</b>${q ? q[1] : '&nbsp;'}</span>`; }, row = (s, p) => `<div style="--p:${p}%">${s}</div>`, L = s => s.split('').map(c => k('Key' + c, c)).join('');
      const kb = `<div class="hp-k">${row(k('Escape', 'Esc') + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => k('Digit' + n, n)).join(''), 0)}${row(L('QWERTYUIOP'), 3)}${row(L('ASDFGHJKL'), 6)}${row(L('ZXCVBNM'), 9)}${row(k('Space', '스페이스', 1) + `<span style="--c:#7CF0A0;--t:#1D2340;max-width:190px;flex:2 1 0"><b>← ↑ ↓ →</b>걷기</span>`, 22)}</div><div class="hp-lg">${Object.values(C).map(q => `<span class="hp-b" style="--c:${q[0]}">${q[2]}</span>`).join('')}</div>`;
      const tx = (X, Y, t, c, z) => `<text x="${X}" y="${Y}" text-anchor="middle" font-size="${z || 13}" fill="${c || '#FFFFFF'}">${t}</text>`, ci = (X, Y, r, c, t, tc) => `<circle cx="${X}" cy="${Y}" r="${r}" fill="${c}" stroke="#FFD23F" stroke-width="2"/>${tx(X, Y + 5, t, tc || '#1D2340', r > 24 ? 15 : 12)}`;
      const phone = `<svg class="hp-svg" viewBox="0 0 600 270"><rect x="4" y="4" width="592" height="262" rx="26" fill="#0B1030" stroke="#9AE6FF" stroke-width="4"/><rect x="26" y="18" width="548" height="234" rx="12" fill="#2E6B4A"/>
        <rect x="30" y="92" width="200" height="156" rx="12" fill="#1D2F7A" opacity=".55" stroke="#7CF0A0" stroke-width="2" stroke-dasharray="7 5"/><circle cx="100" cy="186" r="44" fill="none" stroke="#FFFFFF" stroke-width="3"/><circle cx="116" cy="176" r="18" fill="#FFFFFF"/>${tx(166, 120, '왼쪽을 끌면 걷기', '#7CF0A0', 15)}
        <rect x="36" y="26" width="120" height="40" rx="8" fill="#121A46" stroke="#FFD23F" stroke-width="2"/>${tx(96, 51, '얼굴 = 스탯', '#FFD23F')}<rect x="462" y="26" width="104" height="54" rx="8" fill="#121A46" stroke="#FFD23F" stroke-width="2"/>${tx(514, 58, '작은 지도', '#FFD23F')}<rect x="462" y="85" width="104" height="24" rx="6" fill="#FFD23F"/>${tx(514, 102, '☰ 메뉴', '#1D2340')}
        ${ci(524, 210, 36, '#FFD23F', '공격')}${ci(470, 226, 17, '#7FA8FF', '1')}${ci(464, 188, 17, '#7FA8FF', '2')}${ci(480, 153, 17, '#7FA8FF', '3')}${ci(515, 140, 17, '#7FA8FF', '4')}${ci(552, 144, 17, '#7FA8FF', '5')}${[[431, 226], [424, 186], [440, 148]].map(q => ci(q[0], q[1], 16, '#C79BFF', '융합')).join('')}${ci(440, 110, 16, '#3DDCC0', '스승')}
        ${ci(352, 228, 16, '#FF8A9A', '체력')}${ci(314, 228, 16, '#7FC8FF', '마나')}${ci(276, 228, 16, '#9AE6FF', '귀환')}</svg>`;
      const pc = sec('⌨️ 컴퓨터 자판', '색깔이 같으면 같은 일', kb + note('키는 메뉴의 <b>설정</b>에서 바꿀 수 있어요. 바꾼 키가 이 그림에도 보여요. 사람이나 가게 옆에 서면 머리 위에 <b>대화하기</b>가 떠요. 그것을 누르거나 공격 키를 누르면 열려요.'))
          + sec('🖱 마우스', '누르기만 하면 돼요', flow([card(em('👣'), '땅', '그곳으로 걷기'), card(im('mon_r4_1'), '몬스터', '다가가서 공격'), card(im('gw_aunt'), '사람', '걸어가서 대화'), card(im('n_kr_b_potion'), '건물과 출구', '들어가기')], ['', '', ''])), ph = sec('📱 휴대폰', '가로로 돌리면 더 커져요', phone);
      return (x.touch() ? ph + pc : pc + ph)   // 손가락으로 하는 기기에서는 휴대폰 그림을 먼저
        + sec('🤖 자동 공격과 자동 스킬', '', flow([card(em('👇'), '칸을 누른 채', '아래로 끌기'), card(em('🔁'), '자동 켜짐', '또 끌면 꺼짐'), card(im('mon_r1_1'), '적이 가까이 오면', '저절로 써요'), card(em('⏸'), `${kn('au')} 키`, '잠깐 멈추기')]) + note('걸어가는 것은 직접 해요. 마을과 대전에서는 자동이 쉬어요.'));
    };

    // ── 마을·이동
    P.town = () => {
      const B = D.BAG, BR = window.GoRPGBond.RANK.slice(1), AR = window.GoRPGAlive.RANK.slice(1), ST = window.GoRPGStanding, pct = v => Math.round(v * 100) + '%';
      const bld = [['n_kr_b_potion', '약방', '물약 · 가방 늘리기'], ['n_kr_b_school', '도술 서원', '스킬 배우기'], ['n_kr_b_chief', '이장 댁', '부탁 · 펫 · 전직'], ['n_kr_b_forge', '대장간', '강화 · 장비 만들기'], ['n_kr_b_station', '역참', '가 본 큰 도시로 바로 가기'], ['store_chest', '창고', `어디서나 같은 ${x.store}칸`], ['n_kr_stall', '장비 상인', '일반~영웅 장비'], ['n_kr_basket', '잡화상', '채집물 사고팔기'], ['n_kr_b_train', '훈련장', '피해 시험하기'], ['n_kr_h3', '주막', '소문 · 명절 놀이'], ['n_kr_palace', '성', '왕의 명령']];
      const mo = [['1월', '설', '🎲 윷놀이', '#FF9F8A'], ['5월', '단오', '🤼 씨름 · 그네', '#7CF0A0'], ['8월', '추석', '💃 강강술래', '#FFD23F']];
      return sec('🪧 길 찾기', '마을 한가운데 이정표', `<div class="hp-x">${card(im('n_dg_cave'), '위 길', '던전').replace('hp-c"', 'hp-c u"')}${card(em('⬅️'), '왼쪽 길', '앞 사냥터').replace('hp-c"', 'hp-c l"')}${card(im('js_sign'), '이정표', '여기서 출발', '#FFD23F')}${card(em('➡️'), '오른쪽 길', '다음 사냥터')}${card(im('n_dg_ruin'), '아래 길', '던전').replace('hp-c"', 'hp-c u"')}</div>` + note(`길을 잃으면 <b>${kn('rc')}</b> 키로 가까운 마을에 돌아가고, <b>${kn('map')}</b> 키로 지도를 봐요.`))
        + sec('🏘 마을에 있는 곳', '작은 마을에는 몇 곳만 있어요', grid(bld.map(q => card(im(q[0]), q[1], q[2])), 118, 58))
        + sec('⚖️ 물건값', '채집물은 마을마다 값이 달라요', flow([card(em('📦📦📦'), '많은 마을', '값이 싸요 → 사기', '#7CF0A0'), card(im('n_cart'), '나르기', '걸어서 이동'), card(em('📦'), '모자란 마을', '값이 비싸요 → 팔기', '#FF9F8A')]))
        + sec('🤝 친해지면 싸져요', '부탁을 들어주면 친분이 올라요', `<div class="hp-2">${[['마을 친분', AR, '주막과 마을 사람의 부탁'], ['상단 친분', BR, '상단의 부탁, 마차 호위']].map(([t, R, how]) => `<div><p style="color:#9AE6FF;font-size:13px;margin-bottom:5px"><b>${t}</b> · ${how}</p>${stairs(R.map((r, i) => ['친분 ' + r[0], `−${pct(r[2])}`, ['#7CF0A0', '#FFD23F', '#FF9FD6'][i], 12]))}</div>`).join('')}</div>`)
        + sec('🎖 신분', '나라 · 상단 · 마을에서 쌓은 평판', stairs(ST.STEP.map(q => [q[5][0], q[0] + '점', q[4], 6, 48]), 1) + note('보부상이나 마차를 습격하면 <b>악명</b>이 쌓여요. 50부터 수배자가 되고 포졸이 쫓아와요.'))
        + sec('🌾 살아 있는 세상', '실제 6시간 = 게임 하루', flow([card(im('n_hay'), '곡식 부족', '값이 올라요'), card(em('😟'), '민심 하락', '주민이 이사해요'), card(im('fo_ronin'), '도적 소굴', '현상금이 걸려요'), card(em('🌾'), '도와주기', '이장 댁 「베풀기」', '#7CF0A0')])
          + `<div class="hp-g" style="--w:140px;--h:30px;margin-top:8px">${mo.map(q => card('', `${q[0]} ${q[1]}`, `주막에서 ${q[2]}`, q[3])).join('')}</div><div class="hp-g" style="--w:90px;--h:32px;margin-top:8px">${[['☀️', '맑음', '+10%'], ['🌧', '비', '−10%'], ['❄️', '눈', '−20%'], ['⛈', '큰비', '−25%']].map(q => card(em(q[0]), q[1], `채집물 <em>${q[2]}</em>`)).join('')}</div>`)
        + sec('💰 골드와 가방', '', flow([card(em('🪙'), '100 G', '약방에서 바꾸기'), card(em('🅿️'), '1 P', '사이트 포인트'), card(im('mb_bag'), `가방 ${B.base}칸`, '처음'), card(im('mb_bag'), `가방 ${B.base + B.step * B.max}칸`, `${B.step}칸씩 ${B.max}번 늘리기`)], ['=', '', '▶']));
    };

    // ── 레벨·환생
    P.grow = () => {
      const sc = { str: '💪', dex: '💨', int: '🔮', vit: '❤️', res: '🛡', luk: '🍀' }, T = WP.TYPE, mx = f => Math.max(...WP.SIDS.map(k => f(T[k]))), R = mx(t => t.b.r), A = mx(t => 1 / t.b.cd), Wm = mx(t => t.b.mul);
      const bar = (n, v, c) => `<p>${n}<s style="--c:${c};--v:${Math.round(v * 100)}%"></s></p>`;
      const wp = k => { const t = T[k]; return `<div class="hp-c" style="--c:${D.STAT[t.need[0]].color}"><div class="hp-wp" style="width:100%">${wpic(k)}<div><b>${t.name}</b>${bar('거리', t.b.r / R, '#7FC8FF')}${bar('빠름', 1 / t.b.cd / A, '#7CF0A0')}${bar('한 방', t.b.mul / Wm, '#FF9F8A')}</div></div></div>`; };
      return sec('📈 강해지는 길', `최고 Lv.${D.MAX_LV}`, flow([card(im('mon_r0_1'), '사냥', '경험치'), card(em('⬆️'), '레벨 업', '스탯 포인트 +2'), card(im('mb_stat'), `${kn('st')} 키`, '스탯 올리기'), card(em('💥'), '더 강해짐', '다음 사냥터로')]))
        + sec('🧬 스탯 여섯 가지', '1 올릴 때마다', grid(D.STAT.keys.map(q => card(em(sc[q]), `<span style="color:${D.STAT[q].color}">${D.STAT[q].name}</span>`, D.STAT[q].desc.replace(/ \([^)]*\)/g, '').split(' · ').slice(0, q === 'dex' ? 3 : 2).join('<br>'), D.STAT[q].color)), 210, 36))
        + sec(`⚔️ 무기 ${WP.SIDS.length}종류`, '올려야 할 스탯이 달라요', ['str', 'dex', 'int'].map(q => `<p style="margin:${q === 'str' ? 0 : 10}px 0 6px"><span class="hp-b" style="--c:${D.STAT[q].color}">${sc[q]} ${D.STAT[q].name} 무기</span></p>${grid(WP.SIDS.filter(k => T[k].need[0] === q).map(wp), 148)}`).join(''))
        + sec('🪽 무기 숙련도', `그 무기로 싸우면 올라요 (최고 ${WP.MAX})`, stairs([['0', '시작', '#9AE6FF'], ['1~10', '새 기본 스킬', '#7CF0A0']].concat(WP.WINGS.map((n, i) => [n, n >= WP.MAX ? '완성 날개<br>+ 전직' : `날개 ${i + 1}단계`, ['#FFD23F', '#FFB36B', '#FF9FD6', '#FF86E0'][i]])).map(q => [q[0], q[1], q[2], 10])))
        + sec('♻️ 환생', `최대 ${D.REBIRTH.max}번`, flow([card(im('hell10_king'), '저승 10-5', '마지막 왕 이기기'), card(em('♻️'), '환생', 'Lv.1부터 다시'), card(em('🎁'), `스탯 +${D.REBIRTH.bonus}`, `쿨타임 −${D.REBIRTH.cdCut}%`, '#FFD23F')]) + note('장비, 골드, 스승, 스킬과 숙련도는 <b>그대로</b> 남아요.'))
        + sec('💀 쓰러지면', '', `<div class="hp-2">${box('#7CF0A0', `🌿 사냥터 (Lv.${D.MAX_LV}까지)`, ['경험치만 조금 줄어요', '장비는 안전해요'])}${box('#FF8A8E', '🔥 저승과 던전', ['장비가 하나하나 <b style="color:#FFD23F">2%</b> 확률로 사라져요', '아끼는 것은 창고에 두고 가요'])}</div>`);
    };

    // ── 스킬·융합
    P.magic = () => {
      const q = n => `<span class="hp-b" style="--c:${n[1]}">${n[0]}</span>`, w = x.weapon(), fid = SF.ids.find(i => i.startsWith(`fu:${SF.CUR}.${w}`)) || SF.ids[0], V = SF.rowOf(fid), pic = id => src(iconOf(id));
      const slot = (L, c, t) => `<div style="text-align:center"><div style="display:flex;gap:4px;justify-content:center">${L.map(k => `<span style="width:38px;height:38px;border-radius:9px;border:3px solid ${c};background:#0E1538;color:${c};display:grid;place-items:center;font-weight:800;font-size:16px">${k}</span>`).join('')}</div><small style="color:${c};font-size:12.5px;font-weight:700">${t}</small></div>`;
      const eff = [0, 10, 20, 30, 40, BOOK.PMAX].map(n => [n, Math.round((BOOK.mul(n) - 1) * 100)]), top = eff[eff.length - 1][1];
      // 속성 고리 : 게임 값(D.HELL.weak = 지는 쪽 → 이기는 쪽)에서 화살표를 그림
      const win = {}; Object.entries(H.weak).forEach(([a, b]) => { (win[b] = win[b] || []).push(a); }); const ring = ['water']; while (ring.length < 5) ring.push((win[ring[ring.length - 1]] || []).find(e => !ring.includes(e) && e !== 'light' && e !== 'dark'));
      const FX = { fire: '화상', water: '느려짐', wind: '밀어내기', earth: '큰 피해', thunder: '기절', light: '체력 흡수', dark: '저주' }, xy = {}; ring.forEach((e, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; xy[e] = [150 + 102 * Math.cos(a), 138 + 98 * Math.sin(a)]; }); xy.light = [400, 80]; xy.dark = [400, 210];
      const ar = (a, b) => { const [x1, y1] = xy[a], [x2, y2] = xy[b], d = Math.hypot(x2 - x1, y2 - y1), u = (x2 - x1) / d, v = (y2 - y1) / d; return `<line x1="${x1 + u * 36}" y1="${y1 + v * 36}" x2="${x2 - u * 44}" y2="${y2 - v * 44}" stroke="#FFD23F" stroke-width="4" marker-end="url(#hpA)"/>`; };
      const wheel = `<svg class="hp-svg" style="--m:480px" viewBox="0 0 480 280"><defs><marker id="hpA" viewBox="0 0 10 10" refX="4" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#FFD23F"/></marker></defs>${Object.entries(H.weak).map(([a, b]) => b === 'thunder' && a === 'light' ? '' : ar(b, a)).join('')}${Object.entries(xy).map(([e, [X, Y]]) => `<circle cx="${X}" cy="${Y}" r="33" fill="${EL[e].color}" stroke="#FFFFFF" stroke-width="2.5"/><text x="${X}" y="${Y + 1}" text-anchor="middle" font-size="17" fill="#1D2340">${ME(e)}</text><text x="${X}" y="${Y + 17}" text-anchor="middle" font-size="11" fill="#1D2340">${FX[e]}</text>`).join('')}<text x="400" y="26" text-anchor="middle" font-size="13" fill="#FFF0C0">번개도 빛을 이겨요</text></svg>`;
      return sec('📚 스킬 배우는 곳', '손에 든 무기의 스킬만 써요', `<div class="hp-g" style="--w:190px;--h:62px">${card(im('n_kr_b_school'), '기본 스킬 하', `모든 마을 · 숙련도 0~10`, '#7CF0A0')}${card(im('n_dg_jj'), '기본 스킬 상', `그 고장에서 · 던전을 깨고`, '#FFD23F')}${card(im('js_u_monk1'), '문파와 닌자', '소림사, 화산파, 스즈카 고개', '#C79BFF')}</div><div style="margin-top:9px">${stairs([1, 2, 3].map(n => [`던전 ${n}단계`, `숙련도 ${[12, 18, 25][n - 1]}`, ['#9AE6FF', '#FFD23F', '#FF9FD6'][n - 1], 10, 46]))}</div>` + note(`스킬 창(<b>${kn('sk')}</b>)의 「무기별 스킬」에서 어디서 배우는지 보여요.`))
        + sec('🎛 스킬 아홉 칸', '', `<div style="display:flex;flex-wrap:wrap;gap:10px 22px;justify-content:center">${slot(['s1', 's2', 's3', 's4', 's5'].map(kn), '#7FA8FF', '기본 · 전직 · 부직업')}${slot(['fq', 'fw', 'fe'].map(kn), '#C79BFF', '융합')}${slot([kn('fr')], '#3DDCC0', '스승')}</div>`)
        + sec('📊 스킬 숙련도', '몬스터 곁에서 쓸수록 올라요', `<div class="hp-bar" style="--n:78px">${eff.slice(1).map(([n, v]) => `<div><b>숙련도 ${n}</b><span><u style="left:0;width:${Math.max(12, v / top * 100)}%;--c:${n === BOOK.PMAX ? '#FFD23F' : '#7FC8FF'}">피해 +${v}%</u></span></div>`).join('')}</div>`)
        + sec('🔮 융합 스킬', `시즌 ${SF.CUR} · ${SF.ids.length}가지`, flow([card(pic(V.a), `숙련도 ${BOOK.PMAX}`, BOOK.nameOf(V.a), '#7FA8FF'), card(pic(V.b), `숙련도 ${BOOK.PMAX}`, BOOK.nameOf(V.b), '#7FA8FF'), card(pic(fid), '융합!', V.n, '#C79BFF')], ['+', '▶']) + `<div class="hp-ch" style="margin-top:9px">${[['무기 스킬 + 무기 스킬', '#7FA8FF'], ['전직 스킬 + 무기 스킬', '#FFB36B'], ['부직업 스킬 + 무기 스킬', '#7CF0A0'], ['부직업 스킬 두 개', '#7CF0A0']].map(q).join('')}</div>` + note('정해진 짝끼리만 되고 <b>언제나 성공</b>해요. 재료 스킬은 없어지지 않아요.'))
        + sec('🌈 속성', `물로 불을 때리면 피해 ×${H.weakMul} · 같은 속성끼리는 ×${H.resist}`, wheel + note('칼과 주먹으로만 치는 <b>물리</b> 스킬은 약점도 막힘도 없어요.'));
    };

    // ── 직업·스승
    P.job = () => {
      const L = BOOK.LNAME, got = ['비기를 배워요', '20% 넓어져요', '마무리 동작', '완성!'];
      return sec('🎓 전직하고 스승 만나기', '', flow([card(wpic(x.weapon()), '무기 숙련도 50', '한 무기로 싸우기'), card(im('n_kr_b_chief'), '전직', '이장 댁 · 100,000 G'), card(em('⚔️'), '직업 숙련도 50', '전직 스킬 3개 익히기'), card(src(MS60.img('김유신')), '스승', '비기를 배워요', '#3DDCC0')]))
        + sec('📜 가르침 네 번', '골드는 들지 않아요', stairs(L.map((t, i) => [`${i + 1} ${t}`, `Lv.${BOOK.LV[i]}${i ? `<br>비기 숙련도 ${BOOK.SKN[i]}` : ''}${i === 3 ? '<br>환생 1번' : ''}<br><span style="color:#FFD23F">${got[i]}</span>`, ['#9AE6FF', '#7CF0A0', '#FFD23F', '#FF9FD6'][i], 12, 84])) + note(`비기는 <b>${kn('fr')}</b> 칸에 저절로 들어가요. 스승은 언제든 바꿀 수 있어요.`))
        + sec('🧑‍🏫 스승 60명', '무기마다 직업 둘, 직업마다 스승 둘', `<div class="hp-t">${WP.SIDS.map(w => `<div><div class="wp">${wpic(w)}${WP.TYPE[w].name}</div>${[0, 1].flatMap(p => MS60.of(w + p).map(nm => { const M = BOOK.MASTER[nm]; return `<div class="hp-c" style="--c:${MJ.COL[p]}">${src(MS60.img(nm))}<b>${nm}</b><span style="color:${MJ.COL[p]}">${M.way}</span><small>📍 ${M.town}</small></div>`; })).join('')}</div>`).join('')}</div>`);
    };

    // ── 장비
    P.gear = () => {
      const E = D.ENH, s = (id, n) => card(it(id), n), col = p => p >= 75 ? '#7CF0A0' : p >= 38 ? '#FFD23F' : p >= 13 ? '#FFB36B' : '#FF8A8E';
      return sec('🧍 장비 칸 9개', '', `<div class="hp-d"><div>${s('hm5', '투구') + s('cp5', '망토') + s('ar5', '갑옷') + s('bl5', '벨트')}</div><div>${im('jo_general', 'height:190px')}</div><div>${s('sw5', '무기') + s('nk5', '목걸이') + s('rg5', '반지') + s('rg5r', '다른 반지') + s('bt5', '신발')}</div></div>`)
        + sec('💎 등급', '오른쪽으로 갈수록 좋아요', stairs(D.GRADE.map(g => [g.name, '', g.color, 9, 34])) + note(`★ <b>고유 장비</b> ${D.UNIQ.length}개는 저마다 특별한 효과가 있어요. 메뉴의 <b>장비 도감</b>에서 얻는 곳을 봐요.`))
        + sec('🔨 강화 성공 확률', `+${E.max}까지 · 1강마다 능력 +${E.per * 100}%`, `<div class="hp-e">${E.rate.map((p, i) => `<div>${p}%<u style="height:${Math.max(3, p * .8)}%;--c:${col(p)}"></u><b>+${i + 1}</b></div>`).join('')}</div>`
          + `<div style="margin-top:10px">${flow([card(em('😢'), '실패', '장비는 그대로'), card(em('📊'), '실패 경험치', '조금씩 쌓여요'), card(em('💯'), '100%가 되면', '다음은 꼭 성공', '#FFD23F')])}</div>`)
        + sec('🔁 강화 전승', '대장간 · 같은 자리 장비끼리', flow([card(it('sw8'), '+15 검', '+0이 돼요'), card(em('🔥'), '전승', '골드가 들어요'), card(it('bw8'), '새 활', '같은 단계 <em>+15</em><br>한 단계 위 <em>+13</em><br>두 단계 위 <em>+11</em>', '#FFD23F')]))
        + sec('💠 세트 장비', '던전 마지막 보스가 떨어뜨려요', stairs([2, 3, 5, 7].map((n, i) => [`${n}개`, `효과 ${i + 1}`, ['#9AE6FF', '#7CF0A0', '#FFD23F', '#FF9FD6'][i], 9, 46])) + `<div class="hp-ch" style="margin-top:9px">${Object.values(D.SETS).map(z => `<span style="--c:${z.color};padding-left:11px"><b style="color:${z.color}">${z.name}</b> ${z.boss.replace(/^.* · /, '')}</span>`).join('')}</div>` + note('효과는 아래 「글로 자세히 보기」와 장비 도감에 있어요.'));
    };

    // ── 펫
    P.pet = () => {
      const T = D.PET, G = D.PET_GRADE;
      return sec('🥚 펫 얻고 키우기', '', flow([card(im('n_kr_b_chief'), '이장 댁', `한 번 ${fmt(T.price)} G`), card(im('mb_pet'), '펫 뽑기', '가진 펫 모두 힘이 돼요'), card(em('✨'), '같은 펫이 또', `+${T.max}까지 강화`), card(em('💎'), `영혼석 ${T.soul}개`, `+${T.max} 뒤에 나온 펫`), card(em('🎁'), '선택 상자', '원하는 펫 고르기', '#FFD23F')]))
        + sec('🎲 나올 확률과 힘', '', `<div class="hp-bar">${G.map(g => `<div><b style="color:${g.color}">${g.name}</b><span><u style="left:0;width:${g.rate * 1.25}%;--c:${g.color}"></u><u style="left:${g.rate * 1.25 + 1}%;background:none;color:#FFFFFF">${g.rate}% · 올스탯 +${g.stat}</u></span></div>`).join('')}</div>` + note('영웅은 <b>사방신 넷</b>, 전설은 <b>광개토대왕</b>을 이겨야 뽑기에 나와요.'))
        + sec(`⚡ 특수 능력`, `${kn('sp')} 키 · 데리고 다니는 펫`, grid([['sx_king_idle', '광개토대왕', '5초 동안 네 속성 막기', '3분'], ['ys_yi', '이순신', '2초 동안 무적', '5분'], ['ys_turtle', '거북선', '0.5초 동안 무적', '5분'], ['sx_cr', '청룡', '3초 동안 번개 막기', '3분'], ['sx_jj', '주작', '3초 동안 불 막기', '3분'], ['sx_bh', '백호', '3초 동안 땅 막기', '3분'], ['sx_hm', '현무', '3초 동안 물 막기', '3분']].map(q => card(im(q[0]), q[1], `${q[2]}<br>⏱ ${q[3]}마다`)), 96, 64));
    };

    // ── 던전
    P.dg = () => {
      const T = D.DGT.t, R = D.DGT.hellReb, mech = (k, L) => `<div class="hp-box" style="--c:#FFB36B"><b>${DG[k].name} <small style="color:#9AE6FF">📍 ${town(k)}</small></b><div style="display:flex;gap:8px;align-items:center">${im(DG[k].img, 'width:58px;height:66px;margin:0;flex:none')}<ul>${L.map((q, i) => `<li><span class="hp-b">${i + 1}</span> ${q}</li>`).join('')}</ul></div></div>`;
      const doom = `<svg class="hp-svg" style="--m:420px" viewBox="0 0 420 130"><rect width="420" height="130" rx="12" fill="#3A1030"/><circle cx="300" cy="66" r="48" fill="#FFF3B0" opacity=".9"/><circle cx="300" cy="66" r="48" fill="none" stroke="#FFFFFF" stroke-width="4"/><text x="300" y="71" text-anchor="middle" font-size="16" fill="#1D2340">여기!</text><text x="80" y="60" text-anchor="middle" font-size="34">🏃</text><text x="80" y="96" text-anchor="middle" font-size="14" fill="#FFD23F">${D.DGT.doomT}초 안에</text><path d="M128 66H226" stroke="#FFD23F" stroke-width="6" stroke-dasharray="12 7"/><path d="M226 54L246 66L226 78z" fill="#FFD23F"/></svg>`;
      return sec('🚪 던전 도는 순서', '', flow([card(im('sx_npc'), '던전 지킴이', '단계 고르기'), card(im('n_dg_hg'), '방마다', '졸개 이기기'), card(im('cj_g1_vidl1'), '장수들', '차례로 이기기'), card(im('sr_boss_1'), '마지막 보스', '세트 장비와 구슬', '#FFD23F')]))
        + sec('🪜 단계', '앞 단계를 깨야 열려요', stairs([1, 2, 3].map(n => [`Lv${n}`, `환생 ${T[n].reb}번<br>저승은 ${R[n - 1] ? `환생 ${R[n - 1]}번` : `Lv.${D.MAX_LV}`}<br>보스 Lv.${T[n].boss[0]}~${T[n].boss[1]}`, ['#7CF0A0', '#FFD23F', '#FF8A8E'][n - 1], 14, 84])))
        + sec(`👹 던전 ${KEYS.length}곳`, '보스와 들어가는 마을', grid(KEYS.map(k => card(im(DG[k].img), DG[k].name, `📍 ${town(k)}`)), 96, 74))
        + sec('☠️ 죽음의 표식', '보스가 쓰면 빛 동그라미로!', doom)
        + sec('🐉 중국 다섯 던전', '푸는 방법이 있어요', `<div class="hp-2">${mech('cc', ['장수를 이기면 유비·관우·장비가 도와요', '보스에게 「도원결의」'])}${mech('xa', ['몰려오는 병마용 막기', '대군 다섯 물결 막기', '진시황과 싸우기'])}${mech('lb', ['조조를 이겨 포승줄 모으기', '여포에게 붙으면 묶여요', '풀려나면 다시 묶기'])}${mech('hy', ['화톳불 네 곳에 서기', '18초 동안 피해 100%'])}${mech('pj', ['생문 · 개문 · 휴문에 서기', '14초 동안 피해 100%', '나쁜 문은 체력 −20%'])}</div>`)
        + sec('🔥 저승', `Lv.${D.MAX_LV}부터 · 큰 도시의 저승차사`, `<div class="hp-g" style="--w:62px;--h:48px">${Array.from({ length: 10 }, (_, i) => card(im(`hell${i + 1}_king`), `${i + 1}관문`, '5단계', i === 9 ? '#FFD23F' : '')).join('')}</div>`)
        + sec('🔮 일곱 구슬', `Lv3을 혼자 깨면 하나씩`, `<div style="display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap">${[1, 2, 3, 4, 5, 6, 7].map(n => im('orb' + n, 'width:42px;height:42px;margin:0')).join('')}<b style="color:#FFD23F;font-size:20px">▶</b><span class="hp-b" style="font-size:14px;padding:5px 14px;--c:#3DDCC0">⏳ 시간의 틈 (혼자 들어가요)</span></div>`);
    };

    // ── 부탁·채집
    P.quest = () => {
      const K = GA.KIND, tool = { herb: 't_herb', wood: 't_wood', ore: 't_ore', hunt: 't_hunt', fish: 't_fish' }, nm = k => D.ITEMS['m_' + k].name.replace(/ \(.*| 통나무| 광석| 원석/g, '');
      return sec('📜 오늘의 부탁', '밤 12시에 새로 바뀌어요', flow([card(im('npc_chief'), '이장 댁', '부탁 3개 받기'), card(em('✅✅✅'), '모두 끝내기', '하루 한 번'), card(src(item('sw8')), '전설 장비', '선물!', '#FFD23F')]))
        + sec('⛏ 채집', `${kn('ga')} 키 · 곁에 가만히 서 있으면 저절로`, `<div class="hp-r"><b style="color:#FFD23F">숙련도</b><div>${[0, 10, 20, 30, 40, 50].map(n => `<span class="hp-b" style="text-align:center;padding:1px 2px">${n}</span>`).join('')}</div>${Object.keys(K).map(k => `<b style="--c:${K[k].col}"><img class="hp-i" src="games/action/rpg/img/gather/${tool[k]}.webp?v=1" alt="">${K[k].name.replace(/ .*/, '')}</b><div>${K[k].item.map(i => `<div class="m" style="--c:${K[k].col}">${it('m_' + i)}${nm(i)}</div>`).join('')}</div>`).join('')}</div>`)
        + sec('🪪 부직업', '채집 숙련도 50 · 이장 댁에서 골라요', `<div class="hp-r" style="--k:3"><b></b><div>${SJ.PATH.map(q => `<span class="hp-b" style="--c:${q[1]};text-align:center">${q[0]}</span>`).join('')}</div>${SJ.KS.map(g => `<b style="--c:${K[g].col}"><img class="hp-i" src="games/action/rpg/img/gather/${tool[g]}.webp?v=1" alt="">${K[g].name.replace(/ .*/, '')}</b><div>${SJ.JOB[g].map((J, p) => `<div class="m" style="--c:${SJ.PATH[p][1]};font-size:12.5px;padding:5px 2px">${J.n}</div>`).join('')}</div>`).join('')}</div>` + note('비용은 100,000 G. 물건을 만들고, 부직업 스킬 3개를 배워요. 둘째는 5,000 G, 셋째는 15,000 G예요.'))
        + sec('🎒 사냥터에서 만나요', '', grid([['store_chest', '보물 상자', '풀숲을 찾아봐요'], ['js_gd1', '황금 도깨비', '달아나기 전에 잡아요'], ['js_girl1', '도움이 필요한 사람', '도와주면 보답'], ['js_sign', '샛길', '끝에서 보너스 스탯'], ['gw_scholar', '길가의 부탁', '지도의 느낌표'], ['n_kr_boat1', '일본 · 중국으로', 'Lv.95부터 부산, 의주']].map(q => card(im(q[0]), q[1], q[2])), 106, 62))
        + sec('🏘 마을 이야기', '9개가 차례로 이어져요', flow([card(im('gw_grandpa'), '의주에서 시작', '이장님께 말 걸기'), card(em('📖'), '마을 9곳', '하나씩 돕기'), card(em('🏅'), '「팔도의 은인」', '타이틀', '#FFD23F')]));
    };

    // ── 함께하기
    P.with = () => {
      const R = D.RANK.tiers;
      return sec('👫 파티', '던전과 저승에서 두 사람', flow([card(im('sx_npc'), '던전 지킴이', '말 걸기'), card(em('⚡'), '빠른 매칭', '마을에서 기다려요'), card(em('🚪'), '함께 입장', '출구도 함께 서기'), card(em('🎁'), '장비 1.5배', '번갈아 받아요', '#FFD23F')]) + note('친구가 쓰러지면 곁에 <b>10초</b> 서 있어요. 다시 일어나요. 레벨 차이는 30까지예요.'))
        + sec('🔄 거래', '', flow([card(em('🧍🧍'), '가까이 가서', `${kn('talk')} 키`), card(em('🎒'), '물건과 골드', '올리고 살펴보기'), card(em('👍👍'), '둘 다 확인', '바뀌어요')]) + note('세트 장비, 펫, 오늘의 부탁 장비는 거래할 수 없어요.'))
        + sec('🏆 계급 대전', `Lv.${D.RANK.minLv}부터 점수 · 같은 상대는 하루 ${D.RANK.perDay}판`, stairs(R.map((t, i) => [t.name, t.crown ? (i === R.length - 1 ? '1위' : '2, 3위') : t.min + '점', t.col, 6, 72, im('rank' + i)]), 1) + note('모든 스킬을 쓸 수 있어요. 기절과 느려짐은 걸리지 않고, 버프와 보호막은 절반이에요. 져도 잃는 것이 없고, 물약은 2개까지 써요.'))
        + sec('📡 친구가 안 보이면', '', flow([card(im('mb_server'), '같은 서버', '메뉴 → 서버'), card(em('#️⃣'), '같은 채널', '왼쪽 위 채널'), card(em('🗺'), '같은 지도', '이제 보여요!', '#7CF0A0')]));
    };

    // ── 자주 묻는 것
    P.etc = () => sec('❓ 이럴 때는 이렇게', '', grid([
      [im('mb_save'), '저장', '로그인하면 저절로 돼요'], [em('👥'), '캐릭터 3명', '가방 · 골드 · 펫은 함께 써요'], [em('🪙'), '골드 모으기', '채집물과 장비를 잡화상에 팔아요'], [im('mon_r5_1'), '몬스터가 셀 때', '스탯, 강화, 약점 속성, 물약'], [im('ic_recall'), '길을 잃었을 때', `${kn('rc')} 키로 마을에`], [im('mb_set'), '화면이 느릴 때', '설정에서 효과 줄이기']].map(q => card(q[0], q[1], q[2])), 210, 50))
      + sec('🍂 시즌이 바뀌면', `지금은 베타 시즌 ${D.SEASON && D.SEASON.no || SF.CUR}`, `<div class="hp-2">${box('#7CF0A0', '그대로 남는 것', ['🪙 골드', '🐾 펫', '🎒 늘린 가방 칸 수'])}${box('#FFB36B', '새로 시작하는 것', ['♻️ 환생, 스탯, 스킬, 타이틀', '🏯 던전 기록과 랭킹', '🛡 장비, 가방, 창고'])}</div><div style="margin-top:9px">${flow([card(em('♻️'), '환생을 했으면', `Lv.${D.MAX_LV}에서 시작`), card(em('🌱'), '안 했으면', '레벨 그대로')], ['/'])}</div>`);

    return {
      page: (t, text) => `<div class="hp">${(P[t] || P.go)()}${text ? `<details class="hp-more"><summary>📖 글로 자세히 보기</summary><div class="rg-help">${text}</div></details>` : ''}</div>`,
      hydrate(el, more) {
        el.querySelectorAll('img[data-hp]').forEach(e => { const n = e.dataset.hp, set = () => { const q = x.img(n); if (q) e.src = q.src; }; const q = x.img(n, set); if (q) e.src = q.src; });
        const d = el.querySelector('.hp-more'); if (d) d.addEventListener('toggle', more);
      }
    };
  }
  window.GoRPGHelp = { css, make };
})();
