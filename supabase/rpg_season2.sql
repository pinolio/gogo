-- 베타 시즌 2 (skillcom RPG) — 사이트에 시즌 2 를 올리기 '직전'에 한 번 실행. 선생님 허락 뒤에만.
-- ⓪ 서버 문: 닫으면 접속 중인 사람은 15초 안에 서버에서 나가고(rpg_join 이 'closed') · RPG 저장이 멈추고 · 새 버전은 「서버 점검 중」 화면에서 기다림. 관리자는 그대로 들어감
--    닫기: update public.rpg_gate set open = false;   열기: update public.rpg_gate set open = true;
create table if not exists public.rpg_gate (id int primary key default 1 check (id = 1), open boolean not null default true, updated_at timestamptz not null default now());
insert into public.rpg_gate (id, open) values (1, false) on conflict (id) do update set open = false, updated_at = now();
alter table public.rpg_gate enable row level security;
create or replace function public.rpg_open() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select g.open from public.rpg_gate g where g.id = 1), true) or coalesce(public.is_admin(), false)
$$;
revoke all on function public.rpg_open() from public;
grant execute on function public.rpg_open() to anon, authenticated;
do $$ declare d text := pg_get_functiondef('public.rpg_join(integer,text,integer)'::regprocedure); a text := 'if p_server is null or p_server <> 1 then';
begin
  if position('rpg_open' in d) = 0 then
    if position(a in d) = 0 then raise exception 'rpg_join 모양이 다름'; end if;
    execute replace(d, a, 'if not public.rpg_open() then return json_build_object(''ok'', false, ''reason'', ''closed''); end if;' || chr(10) || '  ' || a);
  end if;
end $$;

-- ① 시즌 1 저장을 통째로 보관 (지우지 않음 · 학생은 읽을 수 없음)
create table if not exists public.game_saves_season1 as select * from public.game_saves where game_id = 'rpg';
alter table public.game_saves_season1 enable row level security;

-- ② 옛 화면을 켜 둔 학생의 시즌 1 저장이 시즌 2 저장을 덮지 못하게 막음
create or replace function public.rpg_season_guard() returns trigger language plpgsql set search_path = public as $$
declare o int; n int;
begin
  if new.game_id = 'rpg' then
    if auth.uid() is not null and not public.rpg_open() then raise exception 'rpg closed'; end if;   -- 점검 중 (SQL 로 고치는 것은 됨)
    if tg_op = 'INSERT' then return new; end if;
    o := case when old.data->>'season' ~ '^\d{1,4}$' then (old.data->>'season')::int else 1 end;
    n := case when new.data->>'season' ~ '^\d{1,4}$' then (new.data->>'season')::int else 1 end;
    if n < o then raise exception 'old season save'; end if;
  end if;
  return new;
end $$;
drop trigger if exists rpg_season_guard on public.game_saves;
create trigger rpg_season_guard before insert or update on public.game_saves for each row execute function public.rpg_season_guard();

-- ③-0 매달 시즌 1등 상(+200P)에 옛 RPG 기록('rpg_s1')이 섞이지 않게: season_settle 이 빼는 게임에 더함
do $$ declare d text := pg_get_functiondef('public.season_settle()'::regprocedure);
begin
  if position('rpg_s1' in d) = 0 then
    if position('array[''rpg'',' in d) = 0 then raise exception 'season_settle 모양이 다름'; end if;
    execute replace(d, 'array[''rpg'',', 'array[''rpg'', ''rpg_s1'',');
  end if;
end $$;

-- ③ RPG 랭킹 새로 시작: 시즌 1 기록은 지우지 않고 게임 이름만 'rpg_s1' 로 옮김 (되돌리기: update … set game_id='rpg' where game_id='rpg_s1')
--    메인 카드·랭킹 창·10초 딜·최단 기록·최초 타이틀이 모두 'rpg' 기록만 읽으므로 한꺼번에 새로 시작됨
update public.play_records set game_id = 'rpg_s1' where game_id = 'rpg' and coalesce(extra->>'season', '1') = '1';

-- ④ 옛 화면을 켜 둔 학생의 시즌 1 기록이 새 랭킹에 섞이지 않게
create or replace function public.rpg_season_record() returns trigger language plpgsql set search_path = public as $$
begin
  if new.game_id = 'rpg' and coalesce(new.extra->>'season', '1') = '1' then raise exception 'old season record'; end if;
  return new;
end $$;
drop trigger if exists a_rpg_season_record on public.play_records;
create trigger a_rpg_season_record before insert on public.play_records for each row execute function public.rpg_season_record();

-- ⑤ 계급 대전 점수 새로 시작 (시즌 1 점수는 보관) · 한 번만
do $$ begin
  if to_regclass('public.rpg_rank_season1') is null then
    create table public.rpg_rank_season1 as select * from public.rpg_rank;
    alter table public.rpg_rank_season1 enable row level security;
    update public.rpg_rank set pts = 0, w = 0, l = 0, best = 0, updated_at = now();
  end if;
end $$;
