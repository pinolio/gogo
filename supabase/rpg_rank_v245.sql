-- =====================================================================
-- v245 (2026-11-30): skillcom RPG 계급 대전 (선생님 11/30 "롤처럼 대전해서 이기면 포인트 · 포트리스 계급")
--   계급: 해골 0 · 동별 100 · 은별 250 · 금별 450 · 동메달 700 · 은메달 1000 · 금메달 1400
--         은왕관 = 금메달(1400점 이상) 중 2·3위 · 금왕관 = 1위
--   한 판 점수(엘로): 이길 가능성 E = 1 / (1 + 10^((상대 - 나) / 400)) → 이기면 +40×(1-E) · 지면 -40×E (최소 2점) · 0점 밑으로 안 내려감
--   레벨 100 이상(서버에 저장된 캐릭터 data.lv 기준)만 점수가 바뀜. 100 미만은 '연습 대전' (100 미만끼리만 만남, 점수 없음)
--   대결자 찾기: rpg_rank_find() 를 1.5초마다 부름 → 내 점수 ±(50 + 20×기다린 초) 안에서 가장 가까운 사람 · 60초가 지나면 아무나
--   결과: rpg_rank_end(판 번호, 내가 이겼나) — 한 판은 한 번만 계산 (두 사람이 모두 알려도 처음 것만)
--   표: rpg_rank(점수·승패) · rpg_rank_q(기다리는 줄) · rpg_rank_match(판 기록)
--   Supabase 대시보드 → SQL Editor → 이 파일 전체를 붙여 넣고 Run. 여러 번 실행해도 괜찮음 (지우는 내용 없음)
-- =====================================================================

create table if not exists public.rpg_rank (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  nick       text not null default '',
  pts        integer not null default 0 check (pts >= 0),
  w          integer not null default 0,
  l          integer not null default 0,
  best       integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists rpg_rank_pts on public.rpg_rank (pts desc, updated_at);
alter table public.rpg_rank enable row level security;
drop policy if exists "rpg_rank_read" on public.rpg_rank;
create policy "rpg_rank_read" on public.rpg_rank for select using (true);
grant select on public.rpg_rank to anon, authenticated;

create table if not exists public.rpg_rank_q (
  user_id  uuid primary key references public.profiles(id) on delete cascade,
  nick     text not null default '',
  lv       integer not null default 1,
  pts      integer not null default 0,
  ranked   boolean not null default false,
  since    timestamptz not null default now(),
  seen     timestamptz not null default now(),
  match_id text,
  side     text
);
alter table public.rpg_rank_q enable row level security;   -- 함수로만 읽고 씀

create table if not exists public.rpg_rank_match (
  id         text primary key check (char_length(id) between 4 and 40),
  created_at timestamptz not null default now(),
  ranked     boolean not null default false,
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  a_nick text not null default '', b_nick text not null default '',
  a_lv int not null default 1, b_lv int not null default 1,
  a_pts int not null default 0, b_pts int not null default 0,
  winner uuid, done_at timestamptz,
  a_delta int not null default 0, b_delta int not null default 0,
  reason text not null default ''
);
create index if not exists rpg_rank_match_a on public.rpg_rank_match (a, created_at desc);
create index if not exists rpg_rank_match_b on public.rpg_rank_match (b, created_at desc);
alter table public.rpg_rank_match enable row level security;
drop policy if exists "rpg_rank_match_read" on public.rpg_rank_match;
create policy "rpg_rank_match_read" on public.rpg_rank_match for select using (true);
grant select on public.rpg_rank_match to anon, authenticated;

-- 내 계급 정보 (점수·승패·금메달 이상이면 순위)
create or replace function public.rpg_rank_me() returns json
language plpgsql security definer set search_path = public stable as $$
declare uid uuid := auth.uid(); r public.rpg_rank%rowtype; pos int := 0;
begin
  if uid is null then return json_build_object('pts', 0, 'w', 0, 'l', 0, 'pos', 0); end if;
  select * into r from public.rpg_rank where user_id = uid;
  if r.user_id is null then return json_build_object('pts', 0, 'w', 0, 'l', 0, 'pos', 0); end if;
  if r.pts >= 1400 then select count(*) + 1 into pos from public.rpg_rank where pts > r.pts or (pts = r.pts and updated_at < r.updated_at); end if;
  return json_build_object('pts', r.pts, 'w', r.w, 'l', r.l, 'best', r.best, 'pos', pos);
end; $$;

-- 계급 순위 (점수 높은 순)
create or replace function public.rpg_rank_top(p_n int default 10) returns table(user_id uuid, nick text, pts int, w int, l int)
language sql security definer set search_path = public stable as $$
  select user_id, nick, pts, w, l from public.rpg_rank where w + l > 0 order by pts desc, updated_at asc limit least(greatest(coalesce(p_n, 10), 1), 50);
$$;

-- 대결자 찾기 (기다리는 동안 1.5초마다 부름)
create or replace function public.rpg_rank_find(p_nick text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); me public.rpg_rank_q%rowtype; o public.rpg_rank_q%rowtype; m public.rpg_rank_match%rowtype;
  mylv int; mypts int; rk boolean; waited numeric; rng numeric; mid text;
begin
  if uid is null then raise exception '로그인이 필요해요'; end if;
  if exists (select 1 from public.profiles where id = uid and banned) then raise exception '이용이 정지된 계정이에요'; end if;
  perform pg_advisory_xact_lock(724245);   -- 짝짓기는 한 번에 한 사람씩
  delete from public.rpg_rank_q where seen < now() - interval '8 seconds' and match_id is null;   -- 창을 닫고 떠난 사람
  delete from public.rpg_rank_q where seen < now() - interval '60 seconds';
  select * into me from public.rpg_rank_q where user_id = uid;
  if me.user_id is not null and me.match_id is not null then   -- 다른 사람이 나를 골라 둠
    select * into m from public.rpg_rank_match where id = me.match_id;
    delete from public.rpg_rank_q where user_id = uid;
    if m.id is null then return json_build_object('wait', true, 'waited', 0, 'range', 50, 'n', 0); end if;
    return json_build_object('match', m.id, 'side', me.side, 'ranked', m.ranked,
      'opp', json_build_object('uid', m.a, 'nick', m.a_nick, 'lv', m.a_lv, 'pts', m.a_pts),
      'me', json_build_object('nick', m.b_nick, 'lv', m.b_lv, 'pts', m.b_pts));
  end if;
  select coalesce((data->>'lv')::int, 1) into mylv from public.game_saves where user_id = uid and game_id = 'rpg';
  mylv := coalesce(mylv, 1); rk := mylv >= 100;
  select pts into mypts from public.rpg_rank where user_id = uid; mypts := coalesce(mypts, 0);
  insert into public.rpg_rank_q (user_id, nick, lv, pts, ranked, since, seen) values (uid, left(coalesce(p_nick, ''), 20), mylv, mypts, rk, now(), now())
    on conflict (user_id) do update set seen = now(), nick = excluded.nick, lv = excluded.lv, pts = excluded.pts, ranked = excluded.ranked;
  select * into me from public.rpg_rank_q where user_id = uid;
  waited := extract(epoch from now() - me.since);
  rng := case when waited >= 60 then 100000 else 50 + 20 * waited end;
  select * into o from public.rpg_rank_q q
    where q.user_id <> uid and q.match_id is null and q.ranked = rk and q.seen > now() - interval '6 seconds'
      and abs(q.pts - mypts) <= greatest(rng, case when extract(epoch from now() - q.since) >= 60 then 100000 else 50 + 20 * extract(epoch from now() - q.since) end)
    order by abs(q.pts - mypts), q.since limit 1;
  if o.user_id is null then
    return json_build_object('wait', true, 'waited', round(waited), 'range', case when waited >= 60 then -1 else round(rng) end,
      'n', (select count(*) from public.rpg_rank_q where ranked = rk and match_id is null and seen > now() - interval '6 seconds'));
  end if;
  mid := 'r' || to_char(now(), 'YYMMDDHH24MISS') || substr(md5(random()::text), 1, 6);
  insert into public.rpg_rank_match (id, ranked, a, b, a_nick, b_nick, a_lv, b_lv, a_pts, b_pts)
    values (mid, rk, uid, o.user_id, me.nick, o.nick, me.lv, o.lv, mypts, o.pts);
  update public.rpg_rank_q set match_id = mid, side = 'R' where user_id = o.user_id;
  delete from public.rpg_rank_q where user_id = uid;
  return json_build_object('match', mid, 'side', 'L', 'ranked', rk,
    'opp', json_build_object('uid', o.user_id, 'nick', o.nick, 'lv', o.lv, 'pts', o.pts),
    'me', json_build_object('nick', me.nick, 'lv', me.lv, 'pts', mypts));
end; $$;

-- 그만 찾기 (이미 짝이 정해졌으면 그 판을 돌려줌 → 게임이 그 판으로 감)
create or replace function public.rpg_rank_cancel() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); me public.rpg_rank_q%rowtype;
begin
  if uid is null then return json_build_object('ok', true); end if;
  perform pg_advisory_xact_lock(724245);
  select * into me from public.rpg_rank_q where user_id = uid;
  if me.match_id is not null then return json_build_object('ok', false, 'match', me.match_id); end if;
  delete from public.rpg_rank_q where user_id = uid;
  return json_build_object('ok', true);
end; $$;

-- 결과 (p_win = 내가 이겼나) · 한 판은 한 번만 계산
create or replace function public.rpg_rank_end(p_match text, p_win boolean, p_reason text default 'ko') returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); m public.rpg_rank_match%rowtype; win uuid; los uuid; wp int; lp int; e numeric; gain int; lose int;
  wnick text; lnick text;
begin
  if uid is null then raise exception '로그인이 필요해요'; end if;
  select * into m from public.rpg_rank_match where id = p_match for update;
  if m.id is null then raise exception '없는 판이에요'; end if;
  if uid <> m.a and uid <> m.b then raise exception '이 판의 선수가 아니에요'; end if;
  if m.winner is null then
    if m.created_at < now() - interval '30 minutes' then raise exception '너무 오래된 판이에요'; end if;
    win := case when p_win then uid else (case when uid = m.a then m.b else m.a end) end;
    los := case when win = m.a then m.b else m.a end;
    wnick := case when win = m.a then m.a_nick else m.b_nick end; lnick := case when win = m.a then m.b_nick else m.a_nick end;
    if m.ranked then
      insert into public.rpg_rank (user_id, nick) values (win, wnick) on conflict (user_id) do nothing;
      insert into public.rpg_rank (user_id, nick) values (los, lnick) on conflict (user_id) do nothing;
      select pts into wp from public.rpg_rank where user_id = win for update;
      select pts into lp from public.rpg_rank where user_id = los for update;
      e := 1.0 / (1.0 + power(10.0, (lp - wp) / 400.0));          -- 이긴 사람이 이길 가능성
      gain := greatest(2, round(40 * (1 - e)));
      lose := least(lp, greatest(2, round(40 * (1 - e))));          -- 진 사람: 40 × (진 사람이 이길 가능성) = 40 × (1 - e) · 0 밑으로 안 감
      update public.rpg_rank set pts = pts + gain, w = w + 1, best = greatest(best, pts + gain), nick = wnick, updated_at = now() where user_id = win;
      update public.rpg_rank set pts = pts - lose, l = l + 1, nick = lnick, updated_at = now() where user_id = los;
    else gain := 0; lose := 0;
    end if;
    update public.rpg_rank_match set winner = win, done_at = now(), reason = left(coalesce(p_reason, ''), 10),
      a_delta = case when win = a then gain else -lose end, b_delta = case when win = b then gain else -lose end
      where id = m.id;
    select * into m from public.rpg_rank_match where id = p_match;
  end if;
  return json_build_object('ranked', m.ranked, 'win', m.winner = uid,
    'delta', case when uid = m.a then m.a_delta else m.b_delta end,
    'pts', coalesce((select pts from public.rpg_rank where user_id = uid), 0));
end; $$;

revoke execute on function public.rpg_rank_find(text) from public, anon;
revoke execute on function public.rpg_rank_cancel() from public, anon;
revoke execute on function public.rpg_rank_end(text, boolean, text) from public, anon;
grant execute on function public.rpg_rank_find(text) to authenticated;
grant execute on function public.rpg_rank_cancel() to authenticated;
grant execute on function public.rpg_rank_end(text, boolean, text) to authenticated;
grant execute on function public.rpg_rank_me() to anon, authenticated;
grant execute on function public.rpg_rank_top(int) to anon, authenticated;

select 'rpg_rank 준비 완료' as ok, (select count(*) from public.rpg_rank) as players;
