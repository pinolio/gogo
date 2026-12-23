-- 베타 시즌 2 (skillcom RPG) — 사이트에 시즌 2 를 올리기 '직전'에 한 번 실행. 선생님 허락 뒤에만.
-- ① 시즌 1 저장을 통째로 보관 (지우지 않음 · 학생은 읽을 수 없음)
create table if not exists public.game_saves_season1 as select * from public.game_saves where game_id = 'rpg';
alter table public.game_saves_season1 enable row level security;

-- ② 옛 화면을 켜 둔 학생의 시즌 1 저장이 시즌 2 저장을 덮지 못하게 막음
create or replace function public.rpg_season_guard() returns trigger language plpgsql set search_path = public as $$
declare o int; n int;
begin
  if new.game_id = 'rpg' then
    o := case when old.data->>'season' ~ '^\d{1,4}$' then (old.data->>'season')::int else 1 end;
    n := case when new.data->>'season' ~ '^\d{1,4}$' then (new.data->>'season')::int else 1 end;
    if n < o then raise exception 'old season save'; end if;
  end if;
  return new;
end $$;
drop trigger if exists rpg_season_guard on public.game_saves;
create trigger rpg_season_guard before update on public.game_saves for each row execute function public.rpg_season_guard();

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
