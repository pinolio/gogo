/*
 * gogo?gogo! — 한글 타자연습 (공부?, 혼자 도전 + 랭킹)
 *  - 하늘에서 낱말이 떨어짐 → 아래 입력 칸에 똑같이 치고 Enter → 사라지며 점수
 *  - 바닥에 닿으면 방어막 -1, 방어막이 모두 없어지면 끝
 *  - settings.js levelEvery(10)개를 없앨 때마다 단계 +1 (빨라지고 긴 낱말, 4단계부터 빨간 '빠른 낱말', 5단계부터 속담)
 *  - v34: "너무 쉬워" → 처음부터 3글자 낱말이 섞이고 더 빨리·자주 떨어짐. 숫자는 settings.js 의 speed · gap · fastWord · proverbFrom
 *  - 점수 = 글자 수 × 10 × 단계 + 연속 보너스. 끝나면 분당 타수(자모 기준)·정확도
 */
(function () {
  'use strict';
  const T = window.GoStudy, BGM = window.GoBGM, Hub = window.GameHub;
  const W = 720, H = 540, GROUND = 488;
  const CFG = window.GoSettings.get('typing');
  const PROVERBS = ['가는 말이 고와야 오는 말이 곱다', '낮말은 새가 듣고 밤말은 쥐가 듣는다', '원숭이도 나무에서 떨어진다', '세 살 버릇 여든까지 간다', '티끌 모아 태산', '소 잃고 외양간 고친다', '천 리 길도 한 걸음부터', '백지장도 맞들면 낫다', '배보다 배꼽이 더 크다', '등잔 밑이 어둡다', '고래 싸움에 새우 등 터진다', '누워서 떡 먹기', '돌다리도 두들겨 보고 건너라', '말 한마디로 천 냥 빚을 갚는다', '발 없는 말이 천 리 간다', '아니 땐 굴뚝에 연기 날까', '우물 안 개구리', '호랑이도 제 말 하면 온다', '열 번 찍어 안 넘어가는 나무 없다', '빈 수레가 요란하다', '가재는 게 편', '금강산도 식후경', '꿩 먹고 알 먹고', '식은 죽 먹기', '하늘의 별 따기', '쇠뿔도 단김에 빼라', '윗물이 맑아야 아랫물이 맑다', '콩 심은 데 콩 나고 팥 심은 데 팥 난다', '작은 고추가 더 맵다', '같은 값이면 다홍치마', '개구리 올챙이 적 생각 못 한다', '고생 끝에 낙이 온다', '구슬이 서 말이라도 꿰어야 보배', '그림의 떡', '남의 떡이 더 커 보인다', '낫 놓고 기역 자도 모른다', '다 된 죽에 코 빠뜨리기', '될성부른 나무는 떡잎부터 알아본다', '뛰는 놈 위에 나는 놈 있다', '마른하늘에 날벼락', '모로 가도 서울만 가면 된다', '믿는 도끼에 발등 찍힌다', '바늘 도둑이 소도둑 된다', '벼는 익을수록 고개를 숙인다', '병 주고 약 준다', '불난 집에 부채질한다', '사공이 많으면 배가 산으로 간다', '서당 개 삼 년이면 풍월을 읊는다', '소 귀에 경 읽기', '시작이 반이다', '아는 길도 물어 가라', '얌전한 고양이 부뚜막에 먼저 올라간다', '열 길 물속은 알아도 한 길 사람 속은 모른다', '오르지 못할 나무는 쳐다보지도 마라', '우물을 파도 한 우물을 파라', '원님 덕에 나팔 분다', '자라 보고 놀란 가슴 솥뚜껑 보고 놀란다', '지렁이도 밟으면 꿈틀한다', '찬물도 위아래가 있다', '칼로 물 베기', '하룻강아지 범 무서운 줄 모른다', '호랑이 굴에 들어가야 호랑이 새끼를 잡는다', '가랑비에 옷 젖는 줄 모른다', '공든 탑이 무너지랴', '길고 짧은 것은 대 보아야 안다', '달면 삼키고 쓰면 뱉는다', '말이 씨가 된다', '미운 아이 떡 하나 더 준다', '비 온 뒤에 땅이 굳어진다', '세월이 약'];   // v70 속담 30 → 70개
  const COLORS = ['#FFD23F', '#7FE3FF', '#7DFFC4', '#FF9A3D', '#C792FF', '#FF7EB6'];
  const norm = s => s.replace(/\s+/g, ' ').trim();
  // 자모 타수: 한 글자 = 첫소리 + 가운뎃소리 (+ 받침), 겹모음·겹받침은 2타
  const DOUBLE_V = [9, 10, 11, 14, 15, 16, 19], DOUBLE_C = [3, 5, 6, 9, 10, 11, 12, 13, 14, 15, 18];
  const strokes = s => [...s].reduce((n, ch) => {
    if (!T.isSyl(ch)) return n + (ch === ' ' ? 1 : 0);
    const [, v, c] = T.split(ch); return n + 2 + (DOUBLE_V.includes(v) ? 1 : 0) + (c ? (DOUBLE_C.includes(c) ? 2 : 1) : 0);
  }, 0);

  let words = null;
  const SEEN = window.GoStudy.recent('typing', 1500);   // v70 이 기기에서 최근 1500낱말은 뒤로
  // v283 낱말 파일을 못 받으면(서버 '요청이 너무 많음' 등) 'undefined' 가 떨어지던 것 → 한글 낱말만 쓰고, 모자라면 한 번 더 받기 · 그래도 안 되면 비상 낱말
  const SPARE = '사과 바다 나무 하늘 구름 우산 기차 사탕 눈썹 토끼 거울 겨울 선물 양말 장갑 썰매 쿠키 촛불 별빛 종소리 눈사람 크리스마스 선물상자 산타 루돌프 트리 학교 친구 연필 공책 책상 의자 칠판 운동장 도서관 무지개 바람개비 고양이 강아지 다람쥐 호랑이 거북이 코끼리 기린 사자 여우 오리 펭귄 딸기 수박 포도 참외 감자 고구마 옥수수 김밥 떡국 만두 호떡 붕어빵 어묵 군밤 눈송이 얼음 썰매장 스케이트 목도리 털모자 장화 난로 담요 이불 베개 시계 달력 편지 엽서 리본 상자 초콜릿 케이크 촛대 방울 반짝이 별님 달님 해님 꽃잎 나비 잠자리 매미 개미 거미 벌꿀 우유 주스 물병 가방 신발 운동화 모자 안경 우체국 소방서 경찰서 병원 시장 공원 놀이터 미끄럼틀 그네 시소 축구공 농구공 배구공 줄넘기 훌라후프 피아노 기타 북소리 노래 춤추기 그림 색종이 가위 풀칠 지우개 자석 나침반 지도 보물 해적 기사 공주 왕자 마법사 용사 성벽 다리 강물 시냇물 폭포 동굴 바위 모래 조개 소라 파도 등대 배꼽 손가락 발가락 무릎 어깨 이마 볼살'.split(' ');
  const HANGUL = /^[가-힣]{2,4}$/;
  const pack = all => ({ 2: all.filter(w => w.length === 2), 3: all.filter(w => w.length === 3), 4: all.filter(w => w.length === 4) });
  const getWords = n => fetch(CFG.folder + '/words.txt?v=283', { cache: n ? 'reload' : 'default' }).then(r => { if (!r.ok) throw new Error('words ' + r.status); return r.text(); })
    .then(t => { const all = t.split('\n').map(s => s.trim()).filter(w => HANGUL.test(w)); if (all.length < 300) throw new Error('words short ' + all.length); return all; });
  const loadWords = () => words ? Promise.resolve(words)
    : getWords(0).catch(() => new Promise(ok => setTimeout(ok, 1500)).then(() => getWords(1))).then(all => (words = pack(all)))
      .catch(() => pack(SPARE));   // 비상 낱말은 이번 판만 (다음 판에 다시 받아 봄)

  window.GoTyping = {
    render(el, A) {
      BGM.load('typing');
      const page = T.soloPage(el, A, {
        id: 'typing', title: '한글 타자연습', tag: '공부?', sub: '떨어지는 낱말을 입력해서 막기 · 분당 타수 측정', w: W, h: H, cab: 'cab-study cab-xmas',
        rules: ['위에서 떨어지는 낱말을 아래 칸에 <b>똑같이</b> 치고 <b>Enter</b>.', '바닥에 닿으면 방어막이 하나 줄어요. 방어막 ' + CFG.lives + '개가 모두 없어지면 끝.', CFG.levelEvery + '개를 없앨 때마다 단계가 올라 더 빨라져요. ' + (CFG.fastWord ? CFG.fastWord.from + '단계부터 <b style="color:#FF5A5F">빨간 낱말</b>은 더 빨리 떨어지고, ' : '') + (CFG.proverbFrom || 6) + '단계부터는 속담도 나와요.', '점수 = 글자 수 × 10 × 단계 + 연속 보너스. 끝나면 분당 타수와 정확도를 알려 줘요.', '포인트는 없고, 가장 높은 점수가 랭킹에 올라가요. (로그인 필요)']
      });
      page.under.innerHTML = '<form class="ty-form" autocomplete="off"><input type="text" maxlength="30" placeholder="떨어지는 낱말을 입력하고 Enter" aria-label="타자 입력" autocapitalize="off" spellcheck="false" enterkeyhint="send"><button class="btn btn-sun" type="submit">입력</button></form>';
      const form = page.under.querySelector('form'), inp = form.querySelector('input');
      const ctx = window.GoPixel.setup(page.canvas, W, H), best = T.bestKeeper('typing');
      let st = { phase: 'ready' }, raf = 0, last = 0, lastSubmit = { v: '', t: 0 };

      const TD = window.GoToday || { on: null, begin: () => null }; let day = null, R = Math.random, nth = 0;   // v429 오늘의 도전 (js/today.js): 몇 번째 낱말인지로 정한 무작위 수 → 모두 같은 순서
      let WL = null;   // v283 이번 판 낱말 묶음
      function start() {
        if (st.phase === 'play' || st.loading) return;
        if (TD.on === 'typing' && TD.left('typing') <= 0) { overlay(); return; }   // v429 오늘 도전을 다 함
        st.loading = 1;
        loadWords().then(wl => { if (st.phase === 'gone') return; WL = wl; st.loading = 0; day = TD.begin('typing') || null; R = Math.random; nth = 0;
          st = { phase: 'play', usedW: new Set(), drops: [], fx: [], score: 0, level: 1, cleared: 0, lives: CFG.lives, combo: 0, spawn: 0.4, t0: performance.now(), hits: 0, tries: 0, keys: 0, saved: null };
          page.ov.hidden = true; inp.value = ''; inp.focus({ preventScroll: true }); T.fitView(page.canvas.closest('.ult-stage'), inp); BGM.restart();   // v34: 입력칸으로 스크롤하면서 게임판 위(점수·방어막)가 맨 위 메뉴에 가려지던 문제
        });
      }
      function pool() { const w = pool0(); return typeof w === 'string' && w ? w : SPARE[Math.floor(Math.random() * SPARE.length)]; }   // v283 낱말이 비면 'undefined' 대신 비상 낱말
      function pool0() {
        const L = st.level;
        const PF = CFG.proverbFrom || 6, r = R;
        if (L >= PF && r() < Math.min(0.4, 0.08 * (L - PF + 1))) { const pv = PROVERBS.filter(x => !st.usedW.has(x)); const p2 = pv.length ? pv[Math.floor(r() * pv.length)] : PROVERBS[Math.floor(r() * PROVERBS.length)]; st.usedW.add(p2); return p2; }
        // v34: 1단계부터 3글자, 4단계부터 4글자가 섞임 (예전: 1~2단계 2글자만)
        const len = L <= 1 ? (r() < 0.6 ? 2 : 3) : L <= 3 ? (r() < 0.5 ? 3 : 2) : L <= 5 ? (r() < 0.45 ? 3 : r() < 0.55 ? 4 : 2) : (r() < 0.45 ? 3 : r() < 0.6 ? 4 : 2);
        // v70 3단계부터 사자성어도 가끔 (4글자) · 한 판 안에서 같은 낱말은 다시 안 나옴 · 이 기기에서 최근 낱말은 뒤로
        if (day) {   // 이 기기에서 최근에 본 낱말을 가리지 않고 그대로 고름
          const id = L >= 3 && window.GoIdioms && r() < 0.12, a = (id ? window.GoIdioms.map(x => x[0]) : WL[len] && WL[len].length ? WL[len] : WL[2]).filter(w => !st.usedW.has(w)), w = a[Math.floor(r() * a.length)];
          st.usedW.add(w); return w;
        }
        if (L >= 3 && window.GoIdioms && r() < 0.12) { const id = T.recentPick(window.GoIdioms.filter(x => !st.usedW.has(x[0])), x => x[0], SEEN, 3); if (id) { st.usedW.add(id[0]); SEEN.add(id[0]); return id[0]; } }
        const src = (WL[len] && WL[len].length ? WL[len] : WL[2]) || [], list = src.filter(w => !st.usedW.has(w));
        const w = T.recentPick(list.length ? list : src, x => x, SEEN, 20); st.usedW.add(w); SEEN.add(w);
        return w;
      }
      function spawn() {
        if (day) { R = day.rng(nth); const lv = 1 + Math.floor(nth++ / CFG.levelEvery); if (lv !== st.level) levelUp(lv); }   // 단계도 나온 낱말 수로 올림
        let w = pool(), tries = 0;
        while (st.drops.some(d => d.w === w) && tries++ < 5) w = pool();
        ctx.font = '700 22px Galmuri11, Pretendard, sans-serif';
        const tw = ctx.measureText(w).width + 24;
        const x = 12 + R() * Math.max(10, W - tw - 24);
        const SP = CFG.speed || { base: 22, perLevel: 8, random: 8 }, FW = CFG.fastWord;
        const fast = !!(FW && st.level >= FW.from && R() < FW.chance);
        st.drops.push({ w, x, y: 70, wpx: tw, fast, v: (SP.base + st.level * SP.perLevel + R() * SP.random) * (fast ? FW.mul : 1), col: fast ? '#FF5A5F' : COLORS[(st.level - 1) % COLORS.length] });
      }
      function submit(raw) {
        const v = norm(raw); if (!v) return;
        st.tries++;
        // 같은 낱말이 여럿이면 가장 아래(급한) 것부터
        const hit = st.drops.filter(d => norm(d.w) === v).sort((a, b) => b.y - a.y)[0];
        if (!hit) { st.combo = 0; st.wrong = 1; return; }
        st.drops.splice(st.drops.indexOf(hit), 1);
        st.hits++; st.cleared++; st.combo++; st.keys += strokes(hit.w);
        const gain = hit.w.replace(/\s/g, '').length * 10 * st.level + Math.min(10, st.combo - 1) * 5;
        st.score += gain;
        st.fx.push({ x: hit.x + hit.wpx / 2, y: hit.y, t: 0, txt: '+' + gain, col: hit.col });
        T.burst(st.burst || (st.burst = []), hit.x + hit.wpx / 2, hit.y, 22, ['#FFFFFF', '#FFD23F', '#E8333A', '#2FB866', '#BFE3FF']);   // v206 선물이 터지며 눈꽃·별
        if (!day && st.cleared % CFG.levelEvery === 0) levelUp(st.level + 1);
      }
      function levelUp(n) { st.level = n; st.fx.push({ x: W / 2, y: H / 2 - 40, t: 0, txt: n + '단계!', col: '#FFD23F', big: 1 }); }
      function over() {
        st.phase = 'over'; st.sec = Math.max(3, Math.round((performance.now() - st.t0) / 1000));
        st.cpm = Math.round(st.keys / (st.sec / 60)); st.acc = st.tries ? Math.round(st.hits / st.tries * 100) : 0;
        st.newBest = best.add(st.score);
        st.saved = { status: Hub.user ? 'saving' : 'guest' };
        const s = st, dy = day; s.ex = Object.assign({ level: s.level, cleared: s.cleared, cpm: s.cpm, acc: s.acc }, dy ? dy.extra(s.score) : {}); overlay();
        if (Hub.user) page.save({ score: s.score, duration_sec: s.sec, extra: s.ex }).then(async r => { if (dy) await TD.saved('typing'); s.saved = r; if (st === s) overlay(); });
      }
      function overlay() {
        const ov = page.ov; if (!ov.isConnected) return;
        ov.hidden = false;
        if (TD.on === 'typing') ov.innerHTML = st.phase === 'ready' ? TD.readyHTML('typing', 'data-go') : TD.overHTML('typing', st.saved, 'data-go', 'data-st-save');   // v429 오늘의 도전
        else if (st.phase === 'ready') {   // v254 12월 이벤트 처음 화면 (Gemini 시작 버튼 · 설명 판) — CSS 는 닷지와 같이 씀(.ov-ev)
          const u = n => new URL('games/study/typing/img/' + n, location.href).href;
          ov.innerHTML = `<div class="ov-box ov-ev ov-ev-typing"><div class="ev-head"><span class="ev-badge">12월 이벤트</span><div class="ev-title">크리스마스 타자연습</div><p class="ev-sub">눈 내리는 마을에 떨어지는 선물 상자를 타자로 열어 주세요!</p></div>
            <button class="ev-start" type="button" data-go style="--evbtn:url('${u('btn_typing.png')}')"><span>바로 시작 ▶</span></button>
            <div class="ev-panel" style="--evpan:url('${u('pan_typing.png')}')"><ul>
              <li>떨어지는 <b>선물 상자</b>의 낱말을 아래 칸에 <b>똑같이</b> 치고 <b>Enter</b></li>
              <li>상자가 눈밭에 닿으면 <b>방어막</b>(트리 방울)이 하나 줄어요 · ${CFG.lives}개 모두 없어지면 끝</li>
              <li>${CFG.levelEvery}개 없앨 때마다 다음 단계 · ${CFG.fastWord.from}단계부터 <span class="evc-r">빨간 낱말</span>은 더 빨라요 · ${CFG.proverbFrom}단계부터 속담</li>
              <li><b>12월 시즌 1위</b>에게 보상 포인트 · 최고 점수가 오른쪽 랭킹에 올라가요</li></ul></div>
            ${Hub.user ? '' : '<p class="ev-guest">손님 플레이 · 로그인하면 랭킹에 올라가요</p>'}</div>`;
        }
        else if (window.GoEvResult) ov.innerHTML = window.GoEvResult({ ribbon: '게임 끝!', big: `<span class="evr-score">${A.fmt(st.score)}</span><small>점</small>`,   // v258 이벤트 결과 화면 (Gemini)
          msg: `${st.level}단계 · 낱말 ${st.cleared}개 · 분당 <b>${st.cpm}</b>타 · 정확도 ${st.acc}% · ${A.dur(st.sec)}`,
          hint: `${st.newBest ? '<b class="evr-nb">✨ 최고 점수 갱신! ✨</b> ' : ''}내 최고 점수 <b>${A.fmt(best.best)}</b>`, note: page.noteHTML(st.saved),
          btns: [['gold', 'data-go', '다시 도전 ▶'], ['green', 'href="#home"', '다른 게임']] });
        else ov.innerHTML = `<div class="ov-box result"><div class="ov-title">게임 끝!</div><div class="ult-score num">${A.fmt(st.score)}</div>
          <p class="ov-hint">${st.level}단계 · 낱말 ${st.cleared}개 · 분당 <b>${st.cpm}</b>타 · 정확도 ${st.acc}% · ${A.dur(st.sec)}</p>
          <p class="ov-note">${st.newBest ? '<b class="ult-nb">최고 점수 갱신!</b> ' : ''}내 최고 점수 <b class="num">${A.fmt(best.best)}</b></p>
          ${page.noteHTML(st.saved)}
          <div class="ov-btns"><button class="btn btn-sun" type="button" data-go>다시 도전 ▶</button><a class="btn" href="#home">다른 게임</a></div></div>`;
        const go = ov.querySelector('[data-go]'); if (go) go.addEventListener('click', start);
        const sv = ov.querySelector('[data-st-save]'); if (sv) sv.addEventListener('click', () => A.openAuth('login', () => { if (st.saved && st.saved.status === 'guest') { st.saved = { status: 'saving' }; overlay(); page.save({ score: st.score, duration_sec: st.sec, extra: st.ex }).then(async r => { best.add(st.score); if (st.ex.daily) await TD.saved('typing'); st.saved = r; overlay(); }); } }));
      }
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (st.phase === 'over' && TD.on === 'typing') { inp.value = ''; return; }   // v429 치던 Enter 로 다음 도전이 저절로 시작되지 않게 (버튼으로만)
        if (st.phase !== 'play') { start(); return; }
        const v = inp.value;
        if (norm(v) === lastSubmit.v && performance.now() - lastSubmit.t < 250) { inp.value = ''; return; }   // 한글 입력기 Enter 두 번
        lastSubmit = { v: norm(v), t: performance.now() };
        inp.value = ''; submit(v);
      });

      // v206 크리스마스: 눈 내리기 · 선물 상자 · 장식 방울
      const SNOW = Array.from({ length: 70 }, (_, i) => ({ x: (i * 137) % W, y: (i * 89) % H, r: 1 + (i % 3), v: 18 + (i % 5) * 9, ph: i }));
      function snowFall(dt) {
        const k = (dt || 16) / 1000; ctx.fillStyle = '#FFFFFF';
        SNOW.forEach(f => { f.y += f.v * k; f.ph += k; if (f.y > GROUND) { f.y = 60; f.x = Math.random() * W; } const x = f.x + Math.sin(f.ph * 1.3) * 6; ctx.globalAlpha = 0.55 + f.r * 0.15; ctx.fillRect(x, f.y, f.r + 1, f.r + 1); });
        ctx.globalAlpha = 1;
      }
      function ornament(x, y, c) {
        ctx.fillStyle = '#C9A24A'; ctx.fillRect(x - 2, y - 11, 4, 4);
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - 4, y - 5, 3, 3);
      }
      const GIFT = { '#FFD23F': '#D9342B', '#7FE3FF': '#2E7DD8', '#7DFFC4': '#22A35A', '#FF9A3D': '#7E4DE0', '#C792FF': '#C2255C', '#FF7EB6': '#1F8C7A', '#FF5A5F': '#B81E2A' };
      function gift(d) {
        const x = d.x, y = d.y - 18, w = d.wpx, h = 36, box = GIFT[d.col] || '#D9342B', rib = d.fast ? '#FFFFFF' : d.col;
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 3, y + 4, w, h);
        T.round(ctx, x, y, w, h, 6, box, '#1D2340', 2);
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x + 3, y + 3, w - 6, 5);
        ctx.fillStyle = rib; ctx.fillRect(x + w / 2 - 4, y, 8, h);   // 세로 리본
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2 - 14, y - 10); ctx.lineTo(x + w / 2 - 12, y + 2); ctx.closePath(); ctx.fill();   // 나비 리본
        ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2 + 14, y - 10); ctx.lineTo(x + w / 2 + 12, y + 2); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#1D2340'; ctx.font = '700 22px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.strokeText(d.w, x + w / 2, d.y + 1); ctx.fillStyle = '#FFFFFF'; ctx.fillText(d.w, x + w / 2, d.y + 1); ctx.restore();
        if (d.fast) { ctx.fillStyle = '#FFD23F'; for (let k = 1; k <= 3; k++) { const sx = x + w / 2 + Math.sin(d.y * 0.1 + k) * 6; ctx.fillRect(sx - 1, y - 12 - k * 9, 3, 3); } }   // 빠른 선물 반짝 꼬리
      }
      // v254 Gemini 이름표(가운데만 늘이기: 왼쪽 리본·오른쪽 눈은 그대로)
      const TAG = new Image(); TAG.src = 'games/study/typing/img/tag_typing.png?v=254';
      const HUD = [[10, 124], [140, 124], [270, 86], [362, 196], [564, 146]];
      function tagDraw(x, y, w, h) {
        if (!TAG.complete || !TAG.naturalWidth) { ctx.fillStyle = '#141A3A'; ctx.fillRect(x, y + 8, w, h - 10); ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 9, w - 2, h - 12); return; }
        const iw = TAG.naturalWidth, ih = TAG.naturalHeight, k = h / ih, cap = 70, cw = cap * k;
        const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
        ctx.drawImage(TAG, 0, 0, cap, ih, x, y, cw, h);
        ctx.drawImage(TAG, cap, 0, iw - cap * 2, ih, x + cw, y, w - cw * 2, h);
        ctx.drawImage(TAG, iw - cap, 0, cap, ih, x + w - cw, y, cw, h);
        ctx.imageSmoothingEnabled = sm;
      }
      function draw(dt) {
        // 하늘 · 바닥
        const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1B1F4A'); sky.addColorStop(1, '#2C2F6E');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        if (!T.scene(ctx, 'games/study/typing/img/bg.jpg', W, H, 0.08)) {   // v206 크리스마스 눈 오는 마을 (그림이 없으면 예전 그림)
          ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 173) % W, 60 + (i * 97) % 380, 2, 2);
          ctx.fillStyle = '#18204A'; for (let i = 0; i < 12; i++) { const bw = 60, bh = 30 + (i * 37) % 60; ctx.fillRect(i * 62, GROUND - bh, bw, bh); }
        }
        snowFall(dt);
        // 눈 쌓인 바닥 (다치면 빨갛게)
        ctx.fillStyle = st.hurt > 0 ? '#FF5A5F' : '#FFFFFF'; ctx.fillRect(0, GROUND, W, 6);
        ctx.fillStyle = st.hurt > 0 ? '#FFB3B5' : '#DCEBFF'; ctx.fillRect(0, GROUND + 6, W, H - GROUND - 6);
        ctx.fillStyle = st.hurt > 0 ? '#FF8A8D' : '#B9D2F5'; for (let x = 0; x < W; x += 36) ctx.fillRect(x + ((x / 36) % 2) * 12, GROUND + 18 + ((x / 36) % 3) * 8, 14, 3);
        for (let x = 0; x < W; x += 24) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, GROUND - 3 - ((x / 24) % 3), 18, 4); }
        // 위쪽 정보 (v254 Gemini 이름표 5칸 · 회색 글자 없앰)
        ctx.fillStyle = 'rgba(15,20,48,.92)'; ctx.fillRect(0, 0, W, 60);
        for (let x = 0; x < W; x += 16) { ctx.fillStyle = (x / 16) % 2 ? '#FFFFFF' : '#E8333A'; ctx.fillRect(x, 60, 16, 4); }   // v206 지팡이 사탕 줄
        HUD.forEach(([x, w]) => tagDraw(x, 2, w, 56));
        const sc = st.score || 0, bb = Math.max(best.best, st.phase === 'play' ? sc : 0);
        T.text(ctx, '점수', 38, 27, 12, '#FFE58A', 'left', 700); T.text(ctx, A.fmt(sc), 38, 44, 20, '#FFD23F', 'left');
        T.text(ctx, '최고', 168, 27, 12, '#FFE58A', 'left', 700); T.text(ctx, A.fmt(bb), 168, 44, 18, sc > best.best && best.best > 0 && st.phase === 'play' ? '#FF3D8B' : '#7DFFC4', 'left');
        T.text(ctx, '단계', 298, 27, 12, '#FFE58A', 'left', 700); T.text(ctx, st.level || 1, 298, 44, 20, '#FFFFFF', 'left');
        T.text(ctx, '방어막', 390, 27, 12, '#FFE58A', 'left', 700);
        for (let i = 0; i < CFG.lives; i++) ornament(452 + i * 19, 40, i < (st.lives == null ? CFG.lives : st.lives) ? ['#E8333A', '#2FB866', '#FFD23F', '#3B8BFF', '#C792FF'][i % 5] : '#2A3160');   // v206 트리 장식 방울
        const mins = st.phase === 'play' ? (performance.now() - st.t0) / 60000 : 0;
        T.text(ctx, '분당 타수', 592, 27, 12, '#FFE58A', 'left', 700); T.text(ctx, st.phase === 'play' && mins > 0.05 ? Math.round(st.keys / mins) : '-', 592, 44, 18, '#9AE6FF', 'left');
        if (st.phase !== 'play') return;
        // 떨어지는 낱말
        st.drops.forEach(d => gift(d));   // v206 선물 상자 낱말
        if (st.burst && st.burst.length) T.fxDraw(ctx, st.burst, dt / 1000);
        st.fx.forEach(f => { ctx.globalAlpha = Math.max(0, 1 - f.t / 900); T.text(ctx, f.txt, f.x, f.y - f.t * 0.05, f.big ? 44 : 20, f.col, 'center'); ctx.globalAlpha = 1; });
        if (st.combo >= 3) T.text(ctx, st.combo + '연속!', W - 16, 84, 18, '#FF9A3D', 'right');
        if (st.wrong > 0) { ctx.fillStyle = `rgba(255,90,95,${st.wrong * 0.25})`; ctx.fillRect(0, GROUND - 8, W, 8); }
      }
      function loop(t) {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(80, t - (last || t)); last = t;
        if (st.phase === 'play') {
          st.spawn -= dt / 1000;
          const GP = CFG.gap || { start: 2.4, perLevel: 0.17, min: 0.75 };
          if (st.spawn <= 0) { spawn(); st.spawn = Math.max(GP.min, GP.start - st.level * GP.perLevel) * (0.8 + R() * 0.4); }
          st.drops.forEach(d => { d.y += d.v * dt / 1000; });
          const fell = st.drops.filter(d => d.y >= GROUND - 16);
          if (fell.length) { st.drops = st.drops.filter(d => !fell.includes(d)); st.lives -= fell.length; st.combo = 0; st.hurt = 1; fell.forEach(d => st.fx.push({ x: d.x + d.wpx / 2, y: GROUND - 30, t: 0, txt: '쿵!', col: '#FF5A5F' })); }
          if (st.lives <= 0) { st.lives = 0; over(); }
          st.fx.forEach(f => { f.t += dt; }); st.fx = st.fx.filter(f => f.t < 900);
          if (st.hurt > 0) st.hurt = Math.max(0, st.hurt - dt / 300);
          if (st.wrong > 0) st.wrong = Math.max(0, st.wrong - dt / 300);
        }
        draw(dt);
      }
      overlay(); page.loadRank(); loadWords().catch(() => {});
      raf = requestAnimationFrame(loop);
      window.GoLeaveAsk = () => st.phase === 'play';   // v428 판 도중에 나가면 물어봄
      return function cleanup() { cancelAnimationFrame(raf); BGM.stop(); st = { phase: 'gone' }; };
    },
    _strokes: strokes
  };

  window.GoGames.typing = {
    id: 'typing',
    thumb(ctx, w, h) {
      { const im = T.pic('games/study/typing/img/bg.jpg'); if (!(im.complete && im.naturalWidth)) im.addEventListener('load', () => { try { this.thumb(ctx, w, h); } catch (e) { /* noop */ } }, { once: true }); }   // v39 배경 그림이 오면 다시 그림
      ctx.save(); ctx.scale(w / W, h / H);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1B1F4A'); sky.addColorStop(1, '#2C2F6E'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); T.scene(ctx, 'games/study/typing/img/bg.jpg', W, H, 0.35);
      [['사과', 80, 120, '#FFD23F'], ['학교', 330, 220, '#7FE3FF'], ['무지개', 470, 90, '#7DFFC4'], ['연필', 180, 330, '#FF9A3D']].forEach(([wd, x, y, c]) => { T.round(ctx, x, y, 170, 70, 14, 'rgba(10,14,36,.85)', c, 4); T.text(ctx, wd, x + 85, y + 37, 40, '#FFFFFF', 'center'); });
      ctx.fillStyle = '#3DDC84'; ctx.fillRect(0, GROUND, W, 8);
      T.round(ctx, 160, GROUND - 4, 400, 52, 10, '#EEF1FF', '#0A0E24', 4); T.text(ctx, '학교|', 360, GROUND + 22, 32, '#1D2340', 'center');
      ctx.restore();
    }
  };
})();
