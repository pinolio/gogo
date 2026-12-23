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
