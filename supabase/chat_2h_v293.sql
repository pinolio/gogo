-- =====================================================================
-- v293 채팅 2시간 뒤 자동 삭제 + 비속어 채팅은 관리자용 보관 (선생님 2026-12-06)
--  1) chat_flagged 표: 비속어가 들어간 채팅을 보낸 순간 복사해 둠 (관리자만 보기·지우기·반영여부)
--  2) chat_bad_words(): js/filter.js 와 같은 단어 목록으로 서버에서 비속어 판정
--     (띄어쓰기·기호·숫자를 끼워 넣어도 찾음. 단어를 바꾸면 js/filter.js 와 여기 둘 다 고치기)
--  3) check_chat 트리거: 도배 방지 + 비속어면 chat_flagged 로 복사 + 2시간 지난 채팅 지우기
--  4) pg_cron 으로 5분마다 2시간 지난 채팅 지우기 (아무도 채팅을 안 보내도 지워지게)
--  5) 지금 남아 있는 채팅 중 비속어는 먼저 보관하고, 2시간 지난 채팅은 지움
-- Supabase SQL Editor 에서 한 번 실행. 여러 번 실행해도 괜찮음.
-- =====================================================================

-- 1) 비속어 보관 표 -----------------------------------------------------
create table if not exists public.chat_flagged (
  id          bigint primary key,              -- 원래 chat_messages 의 id
  game_id     text not null,
  user_id     uuid references public.profiles(id) on delete set null,
  nickname    text,                            -- 보낸 때의 별명·아이디 (계정이 지워져도 남게)
  username    text,
  body        text not null,
  words       text[] not null default '{}',    -- 걸린 말
  created_at  timestamptz not null,            -- 보낸 시각
  resolved    boolean not null default false   -- 관리자 '처리함' 체크
);
create index if not exists chat_flagged_time on public.chat_flagged (created_at desc);
alter table public.chat_flagged enable row level security;

drop policy if exists "chat_flagged_admin_select" on public.chat_flagged;
create policy "chat_flagged_admin_select" on public.chat_flagged for select to authenticated using (public.is_admin());
drop policy if exists "chat_flagged_admin_update" on public.chat_flagged;
create policy "chat_flagged_admin_update" on public.chat_flagged for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "chat_flagged_admin_delete" on public.chat_flagged;
create policy "chat_flagged_admin_delete" on public.chat_flagged for delete to authenticated using (public.is_admin());
-- 학생(브라우저)은 직접 넣을 수 없음: 넣기는 아래 트리거(security definer)만
revoke insert on public.chat_flagged from anon, authenticated;
grant select, delete on public.chat_flagged to authenticated;
grant update (resolved) on public.chat_flagged to authenticated;

-- 2) 비속어 판정 (js/filter.js 의 WORDS + JAMO + EXTRA 와 같음) ----------------
create or replace function public.chat_bad_words(p text)
returns text[] language plpgsql immutable set search_path = public as $$
declare
  s   text := lower(regexp_replace(coalesce(p, ''), '[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]', '', 'g'));
  w   text;
  res text[] := '{}';
begin
  foreach w in array array['시발','씨발','씨빨','시빨','씨바','씨팔','시팔','씨벌','시벌','쓰발','쓰벌','씌발','싀발','십발','십팔','씹','십새','십쌔','병신','븅신','빙신','병쉰','비융신','등신','좆','좃','존나','졸라','존내','좆나','조까','좆까','개새','개색','개세끼','개쉐','개섀','개시키','새끼','쌔끼','새키','색기','쉐끼','섀끼','미친놈','미친년','미친새','미친개','미쳤냐','또라이','돌아이','지랄','염병','옘병','썅','쌍놈','쌍년','상놈','잡놈','잡년','걸레년','닥쳐','닥치','꺼져','엠창','느금','니애미','니어미','니미','애미','에미','애비','느그','니엄마','호로새','호로자','후레자','엿먹','대가리','빡대','찐따','장애인새','한남충','김치녀','메갈','일베','섹스','야동','딸딸','후장','보짓','자짓','fuck','fuk','fck','shit','bitch','asshole','bastard','dick','pussy','porn','sex','nigg','motherf','wtf','stfu','ㅅㅂ','ㅆㅂ','ㅂㅅ','ㅄ','ㅈㄹ','ㅁㅊ','ㅈㄴ','ㄱㅅㄲ','ㅅㄲ','ㄲㅈ','ㅗ','ㅈ같','ㅆ발','ㅅ발','ㅂ신'] loop
    if position(w in s) > 0 then res := res || w; end if;
  end loop;
  if p ~* '1\s*8\s*(놈|년|새|색|아|련)' then res := res || '18'::text; end if;
  if p ~ '개\s*같' then res := res || '개같'::text; end if;
  if p ~* '존\s*[1l]\s*나' then res := res || '존1나'::text; end if;
  return res;
end; $$;

-- 3) 채팅 보낼 때 -----------------------------------------------------------
create or replace function public.check_chat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from public.chat_messages where user_id = new.user_id and created_at > now() - interval '10 seconds') >= 5 then
    raise exception '채팅을 너무 빨리 보내고 있어요. 잠시 뒤에 보내 주세요';
  end if;
  delete from public.chat_messages where created_at < now() - interval '2 hours';
  return new;
end; $$;

-- 저장된 다음(id 가 정해진 뒤) 비속어면 보관 표로 복사
create or replace function public.flag_chat() returns trigger
language plpgsql security definer set search_path = public as $$
declare bad text[] := public.chat_bad_words(new.body);
begin
  if array_length(bad, 1) > 0 then
    insert into public.chat_flagged (id, game_id, user_id, nickname, username, body, words, created_at)
    select new.id, new.game_id, new.user_id, p.nickname, p.username, new.body, bad, new.created_at
      from (select 1) x left join public.profiles p on p.id = new.user_id
    on conflict (id) do nothing;
  end if;
  return null;
end; $$;
drop trigger if exists after_chat_flag on public.chat_messages;
create trigger after_chat_flag after insert on public.chat_messages
  for each row execute function public.flag_chat();

-- 4) 5분마다 2시간 지난 채팅 지우기 (pg_cron) -----------------------------------
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'gogo-chat-2h';
select cron.schedule('gogo-chat-2h', '*/5 * * * *',
  $$delete from public.chat_messages where created_at < now() - interval '2 hours'$$);

-- 5) 지금 남은 채팅 정리: 비속어는 먼저 보관 → 2시간 지난 채팅 지우기 ------------------
insert into public.chat_flagged (id, game_id, user_id, nickname, username, body, words, created_at)
select m.id, m.game_id, m.user_id, p.nickname, p.username, m.body, public.chat_bad_words(m.body), m.created_at
  from public.chat_messages m left join public.profiles p on p.id = m.user_id
 where array_length(public.chat_bad_words(m.body), 1) > 0
on conflict (id) do nothing;
delete from public.chat_messages where created_at < now() - interval '2 hours';

-- 확인
select (select count(*) from public.chat_messages) as "남은 채팅",
       (select count(*) from public.chat_flagged)  as "보관된 비속어 채팅",
       (select count(*) from cron.job where jobname = 'gogo-chat-2h') as "5분 자동삭제 예약";
