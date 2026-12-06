/*
 * js/filter.js 의 비속어 목록(WORDS·JAMO·ALLOW·EXTRA)으로 서버 함수 chat_bad_words() SQL 을 만듦 (v294)
 *   node tools/badwords_sql.js > supabase/badwords_sql_latest.sql   → Supabase SQL Editor 에서 실행
 * 화면(모자이크)과 서버(채팅 비속어 보관함)가 같은 기준으로 판정하게 하려는 것.
 */
global.window = {};
require('../js/filter.js');
const F = window.GoFilter;
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const arr = a => 'array[' + a.map(q).join(',') + ']::text[]';
const extra = F.EXTRA.map(re => `  if p ${re.flags.includes('i') ? '~*' : '~'} ${q(re.source)} then res := res || ${q(re.source)}::text; end if;`).join('\n');
console.log(`-- 자동 생성: node tools/badwords_sql.js (js/filter.js 와 같은 목록 · ${new Date().toISOString().slice(0, 10)})
-- 단어 ${F.WORDS.length + F.JAMO.length}개 · 허용 말 ${F.ALLOW.length}개 · 정규식 ${F.EXTRA.length}개
create or replace function public.chat_bad_words(p text)
returns text[] language plpgsql immutable set search_path = public as $$
declare
  s   text := lower(regexp_replace(coalesce(p, ''), '[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]', '', 'g'));
  w   text;
  res text[] := '{}';
begin
  -- 보통 말(허용)은 '#' 로 가려서 비속어로 보지 않음
  foreach w in array ${arr(F.ALLOW)} loop
    s := replace(s, w, repeat('#', char_length(w)));
  end loop;
  foreach w in array ${arr(F.WORDS.concat(F.JAMO))} loop
    if position(w in s) > 0 then res := res || w; end if;
  end loop;
${extra}
  return res;
end; $$;

-- 확인 (걸린 말 / 빈 칸이면 통과)
select t, public.chat_bad_words(t) as "걸린 말"
  from unnest(array['씨 1 발', '너 진짜 바보냐', '나가 죽어라', '시발점에서 출발', '쓰레기통에 버려', '나 죽었어 ㅠㅠ', '안녕 반가워']) t;`);
