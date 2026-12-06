/*
 * gogo?gogo! — 비속어 모자이크 (GoFilter)
 *  - GoFilter.html(text)  : 안전한 HTML. 비속어 부분은 <span class="mosaic"> 로 가려짐
 *  - GoFilter.has(text)   : 비속어가 들어 있으면 true
 *  - 띄어쓰기·특수문자·숫자를 끼워 넣어 피하는 경우(시.발, 씨 1 발)도 찾습니다.
 *  - 원문은 그대로 저장되고, 화면에서만 가려집니다. (관리자 화면에서는 원문 확인 가능)
 *  - 단어 추가: 아래 WORDS 목록에 넣으면 됩니다. (자음만 쓰는 줄임말은 JAMO 목록)
 *  - v294 선생님 12/6: 욕설·비속어 + 위협(죽어라·뒤져라) + 상대 비난(바보·멍청이·쓰레기…)까지 걸러지게 넓힘.
 *    ALLOW = 걸리면 안 되는 보통 말(시발점·쓰레기통·불완전변태…). 이 말 안의 글자는 비속어로 보지 않음.
 *  - ★ 서버(채팅 비속어 보관함)도 같은 목록을 씀: 목록을 고치면  node tools/badwords_sql.js > supabase/badwords_sql_latest.sql
 *    로 SQL 을 새로 만들어 Supabase SQL Editor 에서 실행 (chat_bad_words 함수가 바뀜).
 */
(function () {
  'use strict';
  // 글자 사이에 공백·기호가 끼어도 찾는 단어들
  const WORDS = [
    '시발', '씨발', '씨빨', '시빨', '씨바', '씨팔', '시팔', '씨벌', '시벌', '쓰발', '쓰벌', '씌발', '싀발', '십발', '십팔', '씹', '십새', '십쌔',
    '병신', '븅신', '빙신', '병쉰', '비융신', '등신',
    '좆', '좃', '존나', '졸라', '존내', '좆나', '조까', '좆까',
    '개새', '개색', '개세끼', '개쉐', '개섀', '개시키', '새끼', '쌔끼', '새키', '색기', '쉐끼', '섀끼',
    '미친놈', '미친년', '미친새', '미친개', '미쳤냐', '또라이', '돌아이',
    '지랄', '염병', '옘병', '썅', '쌍놈', '쌍년', '상놈', '잡놈', '잡년', '걸레년',
    '닥쳐', '닥치', '꺼져', '엠창', '느금', '니애미', '니어미', '니미', '애미', '에미', '애비', '느그', '니엄마',
    '호로새', '호로자', '후레자', '엿먹', '대가리', '빡대', '찐따', '장애인새', '한남충', '김치녀', '메갈', '일베',
    '섹스', '야동', '딸딸', '후장', '보짓', '자짓',
    'fuck', 'fuk', 'fck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'porn', 'sex', 'nigg', 'motherf', 'wtf', 'stfu',
    // v294 위협·죽음 (게임에서 흔한 '죽었다'·'죽어서'는 걸리지 않게 명령·바람 꼴만)
    '죽어라', '죽어버려', '죽어버리', '죽여버', '죽여줄', '죽일거', '죽일까', '죽일래', '죽을래', '죽고싶냐', '죽었으면', '죽어도싸',
    '뒤져라', '뒤져버', '뒤질래', '뒤질라고', '뒤지고싶', '디져라', '디질래', '나가죽', '가서죽', '자살해', '자살하라', '때려죽', '쳐죽', '처죽',
    '패버린', '패버릴', '패줄까', '맞을래', '맞고싶냐', '쳐맞', '처맞', '묻어버', '찔러버',
    // v294 상대 비난·놀림
    '바보', '멍청', '멍충', '멍텅구리', '얼간이', '머저리', '쪼다', '저능', '덜떨어', '꼴통', '빡통', '찌질', '한심', '쓰레기', '쓰렉',
    '루저', '패배자', '못생', '못난이', '뚱땡', '뚱보', '돼지새', '애자', '정신병', '정신나간', '사이코', '싸이코', '변태', '노답',
    '극혐', '역겨', '재수없', '재섭', '꼴값', '꼴보기', '기생충', '급식충', '틀딱', '맘충', '개돼지', '발암', '허접새', '허접아', '핵쟁이',
    '주둥이', '아가리', '입닥', '꺼지라', '꺼질래', '저리꺼', '놈아', '놈들아', '엄마없', '애미없', '애비없', '부모없', '느개비', '니애비', '고아새',
    'idiot', 'stupid', 'moron', 'loser', 'noob', 'dumb', 'ugly', 'retard', 'shutup', 'gtfo', 'kys', 'killyourself'
  ];
  // v294 걸리면 안 되는 보통 말 (이 말 안의 글자는 건너뜀) — 서버 SQL 도 같은 목록
  const ALLOW = ['시발점', '시발역', '개색깔', '새끼손가락', '새끼고양이', '새끼강아지', '새끼오리', '새끼곰', '새끼새',
    '쓰레기통', '쓰레기봉투', '쓰레기줍', '분리수거', '완전변태', '불완전변태', '변태과정', '발암물질', '닥치는대로', '불꺼져', '불이꺼져', '꺼져있', '꺼져서', 'dumbbell', 'skyscraper', 'skys'];
  // 자음만으로 쓰는 욕 (이 글자들이 이어질 때만)
  const JAMO = ['ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㅁㅊ', 'ㅈㄴ', 'ㄱㅅㄲ', 'ㅅㄲ', 'ㄲㅈ', 'ㅗ', 'ㅈ같', 'ㅆ발', 'ㅅ발', 'ㅂ신',
    'ㄷㅊ', 'ㄷㅈ', 'ㅉㅉ', 'ㄴㄱㅁ', 'ㅆㄹㄱ'];
  // '18'은 다른 말(18점 등)에 많이 쓰여서 뒤에 욕이 붙을 때만
  const EXTRA = [/1\s*8\s*(놈|년|새|색|아|련)/gi, /개\s*같/g, /존\s*[1l]\s*나/g];

  const isLetter = ch => /[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]/.test(ch);
  const norm = ch => ch.toLowerCase();

  // 원문 → (글자만 모은 문자열, 각 글자의 원래 위치)
  function strip(text) {
    let s = '', map = [];
    for (let i = 0; i < text.length; i++) { const ch = text[i]; if (isLetter(ch)) { s += norm(ch); map.push(i); } }
    return { s, map };
  }

  function ranges(text) {
    text = String(text || '');
    const out = [], st = strip(text), map = st.map;
    let s = st.s;
    ALLOW.forEach(a => { let i = s.indexOf(a); while (i >= 0) { s = s.slice(0, i) + '#'.repeat(a.length) + s.slice(i + a.length); i = s.indexOf(a, i + a.length); } });   // v294 보통 말은 '#' 로 가림
    const add = (a, b) => { if (a < b) out.push([a, b]); };
    WORDS.concat(JAMO).forEach(w => {
      let i = s.indexOf(w);
      while (i >= 0) { add(map[i], map[i + w.length - 1] + 1); i = s.indexOf(w, i + 1); }
    });
    EXTRA.forEach(re => { re.lastIndex = 0; let m; while ((m = re.exec(text))) { add(m.index, m.index + m[0].length); if (!m[0].length) re.lastIndex++; } });
    // 겹치는 구간 합치기
    out.sort((a, b) => a[0] - b[0]);
    const merged = [];
    out.forEach(r => { const last = merged[merged.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r.slice()); });
    return merged;
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  window.GoFilter = {
    WORDS, JAMO, ALLOW, EXTRA,
    has: text => ranges(text).length > 0,
    ranges,
    // reveal=true 이면 가린 부분을 빨간 밑줄로 표시하고 원문을 보여 줌 (관리자용)
    html(text, reveal) {
      text = String(text || '');
      const rs = ranges(text);
      if (!rs.length) return esc(text);
      let html = '', at = 0;
      rs.forEach(([a, b]) => {
        html += esc(text.slice(at, a));
        const bad = text.slice(a, b);
        html += reveal ? `<mark class="bad-word">${esc(bad)}</mark>` : `<span class="mosaic" title="가려진 말">${'■'.repeat(Array.from(bad).length)}</span>`;
        at = b;
      });
      return html + esc(text.slice(at));
    }
  };
})();
