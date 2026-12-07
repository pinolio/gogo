-- v284~v296 닉네임 중복 정리 — ✅ 2026-12-06 22:25 KST Supabase 실행 완료 (선생님 허락)
-- 같은 닉네임(대소문자 무시) 4쌍 중 나중에 만든 계정 닉네임 뒤에 '2' → 서버에서도 같은 닉네임 막기
begin;
with d as (select id, nickname, row_number() over (partition by lower(nickname) order by created_at) rn from public.profiles)
update public.profiles p set nickname = case when char_length(d.nickname) < 10 then d.nickname || '2' else left(d.nickname, 9) || '2' end
from d where p.id = d.id and d.rn > 1;
create unique index if not exists profiles_nickname_lower_uq on public.profiles (lower(nickname));
commit;
