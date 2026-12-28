-- v529 한 사람이 하루(한국 시간)에 게임 기록으로 얻는 포인트를 400P 까지로 (최근 60일 가장 많이 얻은 날 = 333P)
-- 한도를 넘어도 점수·랭킹 기록은 그대로 남고 포인트만 0. 기록을 지워도 한도는 되돌아가지 않음
create table if not exists public.points_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  pts integer not null default 0,
  primary key (user_id, day)
);
alter table public.points_daily enable row level security;   -- 규칙 없음 = 브라우저에서 못 읽고 못 씀
revoke all on public.points_daily from public, anon, authenticated;

create or replace function public.check_and_reward()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare d date := (now() at time zone 'Asia/Seoul')::date; got int;
begin
  perform pg_advisory_xact_lock(hashtextextended('play:' || new.user_id::text, 0));   -- 동시에 여러 개 보내 3초 규칙을 피하는 것 막음
  new.played_at := now();  -- 시간은 서버 기준으로 기록
  if new.score > 0 and new.duration_sec < 3 then
    raise exception '플레이 시간이 너무 짧습니다';
  end if;
  if new.score > greatest(new.duration_sec, 1) * 3000 then
    raise exception '비정상적인 점수입니다';
  end if;
  if exists (select 1 from public.profiles where id = new.user_id and banned) then
    raise exception '이용이 정지된 계정입니다';
  end if;
  if exists (select 1 from public.play_records
             where user_id = new.user_id and played_at > now() - interval '3 seconds') then
    raise exception '기록 저장 간격이 너무 짧습니다';
  end if;
  new.points_delta := greatest(-10, least(10, coalesce(new.points_delta, 0)));
  if new.points_delta > 0 then
    insert into public.points_daily as t (user_id, day) values (new.user_id, d) on conflict (user_id, day) do nothing;
    select pts into got from public.points_daily where user_id = new.user_id and day = d for update;
    new.points_delta := least(new.points_delta, greatest(0, 400 - got));
    update public.points_daily set pts = pts + new.points_delta where user_id = new.user_id and day = d;
  end if;
  update public.profiles
     set points = greatest(0, points + new.points_delta),
         earned = earned + greatest(new.points_delta, 0)
   where id = new.user_id;
  return new;
end; $function$;

-- 되돌리기: 아래 예전 함수로 바꾸면 됨 (points_daily 표는 남겨 두어도 영향 없음)
-- 예전 함수 = 위 함수에서 pg_advisory_xact_lock 줄과 「if new.points_delta > 0 then … end if;」 묶음을 뺀 것
