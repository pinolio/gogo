-- v429 이번 주 도장 (선생님 2026-12-25 카드 「하루 3번 도전으로 만들기」 · js/today.js)
--  · 그날 아무 게임이나 한 판 하면(play_records) 또는 RPG 를 하면(game_saves) 도장 하나. 월~일 가운데 3일이면 10포인트를 한 주에 한 번.
--  · 새 표 2개와 함수 1개만 만듭니다. 있던 기록과 표는 바꾸지 않습니다. 여러 번 실행해도 괜찮습니다.
--  · 되돌리기: drop function public.stamp_week(); drop table public.weekly_rewards, public.weekly_stamps;
create table if not exists public.weekly_stamps (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day     date not null,
  primary key (user_id, day)
);
create table if not exists public.weekly_rewards (
  user_id uuid not null references public.profiles(id) on delete cascade,
  week    date not null,                       -- 그 주 월요일
  points  integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week)
);
-- 학생이 직접 읽고 쓰지 못함 (아래 함수만 씀)
alter table public.weekly_stamps  enable row level security;
alter table public.weekly_rewards enable row level security;
revoke all on public.weekly_stamps, public.weekly_rewards from anon, authenticated;

create or replace function public.stamp_week() returns json
language plpgsql security definer set search_path = public as $$
declare
  uid   uuid := auth.uid();
  wk    date := date_trunc('week', now() at time zone 'Asia/Seoul')::date;   -- 이번 주 월요일
  first date := greatest(wk - 7, date '2026-12-21');                         -- 지난주 몫도 챙기되, 시작한 주보다 앞은 세지 않음
  since timestamptz := first::timestamp at time zone 'Asia/Seoul';
  w date; paid integer := 0;
begin
  if uid is null then raise exception '로그인이 필요합니다'; end if;
  if exists (select 1 from public.profiles where id = uid and banned) then raise exception '이용이 정지된 계정입니다'; end if;
  insert into public.weekly_stamps (user_id, day)
    select uid, (played_at at time zone 'Asia/Seoul')::date from public.play_records where user_id = uid and played_at >= since
    union
    select uid, (updated_at at time zone 'Asia/Seoul')::date from public.game_saves where user_id = uid and game_id = 'rpg' and updated_at >= since and updated_at <= now()
  on conflict do nothing;
  foreach w in array array[wk - 7, wk] loop
    if w >= first and (select count(*) from public.weekly_stamps where user_id = uid and day >= w and day < w + 7) >= 3 then
      insert into public.weekly_rewards (user_id, week, points) values (uid, w, 10) on conflict do nothing;
      if found then
        update public.profiles set points = points + 10, earned = earned + 10 where id = uid;
        paid := paid + 10;
      end if;
    end if;
  end loop;
  return json_build_object(
    'days', (select coalesce(json_agg(day order by day), '[]'::json) from public.weekly_stamps where user_id = uid and day >= wk and day < wk + 7),
    'done', exists (select 1 from public.weekly_rewards where user_id = uid and week = wk),
    'paid', paid);
end; $$;
revoke all on function public.stamp_week() from public, anon;
grant execute on function public.stamp_week() to authenticated;
