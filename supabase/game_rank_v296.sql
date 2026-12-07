-- =====================================================================
-- gogo?gogo! 대전 게임 8종 계급 (2판) — ✅ 2026-12-06 22:22 KST Supabase 실행 완료 (선생님 허락). 검토·실행 기록: gogo-work 프로젝트문서/계급시스템_SQL검토_20261206.md
--   2판에서 고친 것 (1판 검토 결과):
--     ① 한 사람만 '이김' 을 알리고 2분 뒤 다시 부르면, 상대가 아직 두는 중이어도 점수가 들어가던 구멍
--        → 상대가 아직 '살아 있음'(game_rank_start 를 20초마다 다시 부름, seen)이면 기다림. 단 15분 넘으면 정산
--     ② 이미 끝난 판에 상대가 반대 결과를 늦게 알려도 아무 표시가 없던 것 → reason 'late_mismatch' 로 관리자 의심 목록에
--     ③ 컴퓨터 판 점수를 콘솔에서 '이김' 만 보내 얻을 수 있던 것 → 최근 3분 안 실제 전적(play_records, 10단계/어려움 승리)이
--        있어야 하고, 전적 한 줄에 한 번만 (game_rank.ai_rec)
--     ④ 판 기록(game_rank_seat)의 기기 번호(dev)가 누구에게나 보이던 것 → dev 칸만 숨김
--     ⑤ 결과 알리기에서 선수인지 먼저 확인
--   대상: omok · janggi · chess · alkkagi · volley · tennis · fight · mecha
--   계획서: gogo-work 프로젝트문서/대전게임_계급시스템_계획_20261206.md (2판)
--   선생님 결정 (12/6): 계급은 게임마다 · 방 코드 대전 점수 1/2 · 컴퓨터는 10단계(스포츠·액션은 어려움)만
--                       · 컴퓨터 상한(금별 450 · 하루 +30) · 2:2 포함 · 같은 상대 하루 5판 · 상점 P 는 그대로
--   점수(엘로): E = 1/(1+10^((상대 팀 평균 − 우리 팀 평균)/400))
--     사람: 이기면 +40×(1−E) (최소 2) · 지면 −40×E (최소 2) · 비기면 40×(0.5−E) · 0 밑으로 안 감
--     컴퓨터: 이기면 +8×(1−E) · 지면 −4×E (10단계 = 가상 900점, 어려움 = 가상 500점)
--   계급 구간은 RPG 와 같음 (해골 0 · 동별 100 · 은별 250 · 금별 450 · 동메달 700 · 은메달 1000 · 금메달 1400 · 왕관)
--   RPG 계급 표(rpg_rank*)·상점 포인트(profiles.points)는 건드리지 않음. 여러 번 실행해도 안전 (지우는 내용 없음)
-- =====================================================================

-- ---------- 1) 표 ----------
create table if not exists public.game_rank (          -- 한 사람 × 한 게임
  user_id    uuid not null references public.profiles(id) on delete cascade,
  game_id    text not null check (game_id in ('omok','janggi','chess','alkkagi','volley','tennis','fight','mecha')),
  nick       text not null default '',
  pts        integer not null default 0 check (pts >= 0),
  w          integer not null default 0,
  l          integer not null default 0,
  d          integer not null default 0,
  best       integer not null default 0,
  ai_day     date,                                       -- 컴퓨터 점수를 센 날 (한국 날짜)
  ai_gain    integer not null default 0,                 -- 그날 컴퓨터로 얻은 점수 (최대 30)
  ai_rec     bigint not null default 0,                  -- (2판) 마지막으로 쓴 컴퓨터 판 전적 번호 (같은 전적 두 번 못 씀)
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);
alter table public.game_rank add column if not exists ai_rec bigint not null default 0;   -- 1판을 이미 실행했을 때 대비
create index if not exists game_rank_top on public.game_rank (game_id, pts desc, updated_at);
alter table public.game_rank enable row level security;
drop policy if exists "game_rank_read" on public.game_rank;
create policy "game_rank_read" on public.game_rank for select using (true);
grant select on public.game_rank to anon, authenticated;

create table if not exists public.game_rank_match (    -- 사람 대전 한 판
  id         text primary key check (char_length(id) between 4 and 40),
  game_id    text not null,
  via        text not null check (via in ('queue','room')),   -- 자동 짝짓기 / 방 코드
  size       integer not null check (size in (2, 4)),         -- 1:1 / 2:2
  created_at timestamptz not null default now(),
  started_at timestamptz,                                     -- 모두 '시작' 을 알린 때
  first_rep  timestamptz,                                     -- 처음 결과가 온 때
  done_at    timestamptz,
  win_team   integer,                                         -- 0 · 1 · -1(비김)
  void       boolean not null default false,
  reason     text not null default ''
);
create index if not exists game_rank_match_time on public.game_rank_match (game_id, created_at desc);
alter table public.game_rank_match enable row level security;
drop policy if exists "game_rank_match_read" on public.game_rank_match;
create policy "game_rank_match_read" on public.game_rank_match for select using (true);
grant select on public.game_rank_match to anon, authenticated;

create table if not exists public.game_rank_seat (     -- 한 판의 한 사람 (1:1 = 2줄 · 2:2 = 4줄)
  match_id   text not null references public.game_rank_match(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  team       integer not null check (team in (0, 1)),
  nick       text not null default '',
  pts_before integer not null default 0,
  dev        text not null default '',                        -- 기기 번호 (Hub.clientId)
  joined     boolean not null default false,
  seen       timestamptz,                                  -- (2판) 마지막으로 '아직 하는 중' 을 알린 때
  rep        text check (rep in ('win','lose','draw')),
  delta      integer not null default 0,
  mul        numeric not null default 1,                      -- 1 · 0.5(방 코드) · 0(같은 상대 6판째 등)
  note       text not null default '',
  primary key (match_id, user_id)
);
create index if not exists game_rank_seat_user on public.game_rank_seat (user_id);
alter table public.game_rank_seat enable row level security;
drop policy if exists "game_rank_seat_read" on public.game_rank_seat;
create policy "game_rank_seat_read" on public.game_rank_seat for select using (true);
alter table public.game_rank_seat add column if not exists seen timestamptz;
revoke select on public.game_rank_seat from anon, authenticated;   -- (2판) 기기 번호(dev)는 숨김
grant select (match_id, user_id, team, nick, pts_before, joined, rep, delta, mul, note) on public.game_rank_seat to anon, authenticated;

create table if not exists public.game_rank_q (        -- 자동 짝짓기 기다리는 줄 (한 사람은 한 줄만)
  user_id  uuid primary key references public.profiles(id) on delete cascade,
  game_id  text not null,
  size     integer not null default 2,
  nick     text not null default '',
  pts      integer not null default 0,
  dev      text not null default '',
  since    timestamptz not null default now(),
  seen     timestamptz not null default now(),
  match_id text
);
alter table public.game_rank_q enable row level security;   -- 함수로만 읽고 씀

-- ---------- 2) 도움 함수 (밖에서 못 부름) ----------
create or replace function public.gr_today() returns timestamptz language sql stable as $$
  select (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') $$;

-- 계급전 자격: 가입 3일 이상 + 그 게임 컴퓨터 3단계(보드, 점수 300↑)·보통(스포츠, 200↑) 1승
create or replace function public.gr_ok(p_uid uuid, p_game text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = p_uid and not p.banned and p.created_at < now() - interval '3 days')
     and exists (select 1 from public.play_records r where r.user_id = p_uid and r.game_id = p_game and r.result = 'win'
                   and r.extra->>'mode' = 'ai'
                   and r.score >= case when p_game in ('omok','janggi','chess','alkkagi') then 300 else 200 end) $$;

-- 오늘(한국 0시부터) 두 사람이 같은 판(서로 상대 팀)에서 끝낸 판 수
create or replace function public.gr_pair_today(p_a uuid, p_b uuid, p_game text, p_not text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.game_rank_match m
    join public.game_rank_seat x on x.match_id = m.id and x.user_id = p_a
    join public.game_rank_seat y on y.match_id = m.id and y.user_id = p_b and y.team <> x.team
   where m.game_id = p_game and m.done_at is not null and not m.void and m.id <> p_not and m.created_at >= public.gr_today() $$;

-- 최근 7일 p_a 가 p_b 를 상대로 얻은 점수 합 (2:2 는 그 판 점수를 그대로 셈)
create or replace function public.gr_pair_week(p_a uuid, p_b uuid, p_game text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(greatest(x.delta, 0)), 0)::int from public.game_rank_match m
    join public.game_rank_seat x on x.match_id = m.id and x.user_id = p_a
    join public.game_rank_seat y on y.match_id = m.id and y.user_id = p_b and y.team <> x.team
   where m.game_id = p_game and m.done_at is not null and not m.void and m.created_at >= now() - interval '7 days' $$;

-- 오늘 이 게임에서 점수가 붙은 사람 판 수 (하루 15판)
create or replace function public.gr_day_count(p_uid uuid, p_game text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.game_rank_match m join public.game_rank_seat s on s.match_id = m.id and s.user_id = p_uid
   where m.game_id = p_game and m.done_at is not null and not m.void and s.mul > 0 and m.created_at >= public.gr_today() $$;

create or replace function public.gr_min_sec(p_game text) returns integer language sql immutable as $$
  select case when p_game = 'alkkagi' then 20 else 30 end $$;

-- 판 정산 (결과 모으기 → 점수). 이미 끝났으면 아무것도 안 함
create or replace function public.gr_settle(p_match text, p_force boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  m public.game_rank_match%rowtype; s record; o record; nrep int; n0 int; n1 int; nd int; nall int; wt int;
  avg0 numeric; avg1 numeric; e numeric; raw numeric; v_mul numeric; dlt int; cur int; why text;
begin
  select * into m from public.game_rank_match where id = p_match for update;
  if m.id is null or m.done_at is not null then return; end if;
  -- 각 사람의 보고를 '이긴 팀' 으로 바꿔 셈
  select count(*) filter (where rep is not null),
         count(*) filter (where (rep = 'win' and team = 0) or (rep = 'lose' and team = 1)),
         count(*) filter (where (rep = 'win' and team = 1) or (rep = 'lose' and team = 0)),
         count(*) filter (where rep = 'draw'), count(*)
    into nrep, n0, n1, nd, nall from public.game_rank_seat where match_id = m.id;
  if nrep = 0 then return; end if;
  -- 모두 알리면 바로. 아니면 첫 결과 뒤 2분 + 안 알린 사람이 1분 넘게 조용할 때(창 닫음) · 아무리 늦어도 15분이면 정산 (2판)
  if nrep < nall and not (p_force and (
       (m.first_rep < now() - interval '2 minutes'
        and not exists (select 1 from public.game_rank_seat z where z.match_id = m.id and z.rep is null and z.seen > now() - interval '60 seconds'))
       or m.first_rep < now() - interval '15 minutes')) then return; end if;
  wt := case when n0 = nrep then 0 when n1 = nrep then 1 when nd = nrep then -1
             when m.size = 4 and n0 >= 3 then 0 when m.size = 4 and n1 >= 3 then 1 when m.size = 4 and nd >= 3 then -1 else null end;
  why := case when wt is null then 'mismatch'                                    -- 결과가 서로 다름 → 무효
              when m.started_at is null then 'nostart'                             -- 모두 시작을 알리지 않음 → 무효
              when m.first_rep < m.started_at + make_interval(secs => public.gr_min_sec(m.game_id)) then 'short'   -- 너무 짧음 → 무효
              else '' end;
  if why <> '' then
    update public.game_rank_match set done_at = now(), void = true, reason = why where id = m.id;
    return;
  end if;
  select avg(pts_before) into avg0 from public.game_rank_seat where match_id = m.id and team = 0;
  select avg(pts_before) into avg1 from public.game_rank_seat where match_id = m.id and team = 1;
  for s in select * from public.game_rank_seat where match_id = m.id loop
    e := 1.0 / (1.0 + power(10.0, ((case when s.team = 0 then avg1 else avg0 end) - (case when s.team = 0 then avg0 else avg1 end)) / 400.0));
    raw := case when wt = -1 then 40 * (0.5 - e) when wt = s.team then greatest(2, 40 * (1 - e)) else -greatest(2, 40 * e) end;
    v_mul := case when m.via = 'room' then 0.5 else 1 end;
    for o in select user_id from public.game_rank_seat where match_id = m.id and team <> s.team loop
      if public.gr_pair_today(s.user_id, o.user_id, m.game_id, m.id) >= 5 then v_mul := 0; s.note := 'pair5'; end if;     -- 같은 상대 하루 5판
      if raw > 0 and public.gr_pair_week(s.user_id, o.user_id, m.game_id) >= 100 then v_mul := 0; s.note := 'pair7d'; end if;   -- 7일 같은 상대 +100
    end loop;
    if public.gr_day_count(s.user_id, m.game_id) >= 15 then v_mul := 0; s.note := 'day15'; end if;                         -- 하루 15판
    dlt := case when v_mul = 0 or raw = 0 then 0 when raw > 0 then greatest(1, round(raw * v_mul)) else least(-1, round(raw * v_mul)) end;
    insert into public.game_rank (user_id, game_id, nick) values (s.user_id, m.game_id, s.nick) on conflict (user_id, game_id) do nothing;
    select pts into cur from public.game_rank where user_id = s.user_id and game_id = m.game_id for update;
    dlt := greatest(dlt, -cur);   -- 0 밑으로 안 감
    update public.game_rank set
        pts = pts + dlt, best = greatest(best, pts + dlt), nick = s.nick, updated_at = now(),
        w = w + (case when wt = s.team then 1 else 0 end), l = l + (case when wt >= 0 and wt <> s.team then 1 else 0 end), d = d + (case when wt = -1 then 1 else 0 end)
      where user_id = s.user_id and game_id = m.game_id;
    update public.game_rank_seat set delta = dlt, mul = v_mul, note = coalesce(s.note, '') where match_id = m.id and user_id = s.user_id;
  end loop;
  update public.game_rank_match set done_at = now(), win_team = wt where id = m.id;
end; $$;

-- ---------- 3) 부르는 함수 ----------
-- 자동 짝짓기 (1.5초마다). p_size 2 = 1:1 · 4 = 2:2
create or replace function public.game_rank_find(p_game text, p_size int, p_nick text, p_dev text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); me public.game_rank_q%rowtype; mypts int; waited numeric; rng numeric; mid text; pick uuid[]; t int; r record; i int := 0;
begin
  if uid is null then raise exception '로그인이 필요해요'; end if;
  if p_game not in ('omok','janggi','chess','alkkagi','volley','tennis','fight','mecha') then raise exception '계급전이 없는 게임이에요'; end if;
  if p_size not in (2, 4) or (p_size = 4 and p_game not in ('volley','fight','mecha')) then raise exception '인원이 맞지 않아요'; end if;
  if not public.gr_ok(uid, p_game) then raise exception '계급전 자격이 아직 없어요 (가입 3일 + 컴퓨터 3단계·보통 1승)'; end if;
  perform pg_advisory_xact_lock(729900);
  delete from public.game_rank_q where (seen < now() - interval '8 seconds' and match_id is null) or seen < now() - interval '60 seconds';
  select * into me from public.game_rank_q where user_id = uid;
  if me.user_id is not null and me.match_id is not null then   -- 다른 사람이 나를 골라 둠
    delete from public.game_rank_q where user_id = uid;
    return json_build_object('match', me.match_id);
  end if;
  select pts into mypts from public.game_rank where user_id = uid and game_id = p_game; mypts := coalesce(mypts, 0);
  insert into public.game_rank_q (user_id, game_id, size, nick, pts, dev) values (uid, p_game, p_size, left(coalesce(p_nick, ''), 20), mypts, left(coalesce(p_dev, ''), 40))
    on conflict (user_id) do update set seen = now(), game_id = excluded.game_id, size = excluded.size, nick = excluded.nick, pts = excluded.pts, dev = excluded.dev,
      since = case when public.game_rank_q.game_id = excluded.game_id and public.game_rank_q.size = excluded.size then public.game_rank_q.since else now() end;
  select * into me from public.game_rank_q where user_id = uid;
  waited := extract(epoch from now() - me.since);
  rng := case when waited >= 60 then 100000 else 50 + 20 * waited end;
  -- 같은 게임·인원 · 다른 기기 · 점수 범위 안 · 오늘 5판 채운 상대는 뒤로
  select array_agg(user_id) into pick from (
    select q.user_id from public.game_rank_q q
     where q.user_id <> uid and q.match_id is null and q.game_id = p_game and q.size = p_size and q.dev <> me.dev and q.seen > now() - interval '6 seconds'
       and abs(q.pts - mypts) <= rng
     order by (public.gr_pair_today(uid, q.user_id, p_game, '') >= 5), abs(q.pts - mypts), q.since
     limit p_size - 1) z;
  if coalesce(array_length(pick, 1), 0) < p_size - 1 then
    return json_build_object('wait', true, 'waited', round(waited), 'range', case when waited >= 60 then -1 else round(rng) end,
      'n', (select count(*) from public.game_rank_q where game_id = p_game and size = p_size and match_id is null and seen > now() - interval '6 seconds'));
  end if;
  mid := 'g' || to_char(now(), 'YYMMDDHH24MISS') || substr(md5(random()::text), 1, 6);
  insert into public.game_rank_match (id, game_id, via, size) values (mid, p_game, 'queue', p_size);
  -- 팀 나누기: 점수 순 1·4등 vs 2·3등 (1:1 은 나 vs 상대)
  for r in select q.* from public.game_rank_q q where q.user_id = uid or q.user_id = any(pick) order by q.pts desc, q.user_id loop
    i := i + 1; t := case when p_size = 2 then (case when r.user_id = uid then 0 else 1 end) when i in (1, 4) then 0 else 1 end;
    insert into public.game_rank_seat (match_id, user_id, team, nick, pts_before, dev) values (mid, r.user_id, t, r.nick, r.pts, r.dev);
  end loop;
  update public.game_rank_q set match_id = mid where user_id = any(pick);
  delete from public.game_rank_q where user_id = uid;
  return json_build_object('match', mid);
end; $$;

create or replace function public.game_rank_cancel() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); me public.game_rank_q%rowtype;
begin
  if uid is null then return json_build_object('ok', true); end if;
  perform pg_advisory_xact_lock(729900);
  select * into me from public.game_rank_q where user_id = uid;
  if me.match_id is not null then return json_build_object('ok', false, 'match', me.match_id); end if;
  delete from public.game_rank_q where user_id = uid;
  return json_build_object('ok', true);
end; $$;

-- 방 코드 대전을 계급전으로 등록 (방장이 부름 · 점수 1/2). 모든 사람이 game_rank_start 로 '시작' 을 알려야 점수가 걸림
create or replace function public.game_rank_room(p_game text, p_uids uuid[], p_teams int[], p_nicks text[], p_devs text[]) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int := coalesce(array_length(p_uids, 1), 0); mid text; i int; bad text;
begin
  if uid is null then raise exception '로그인이 필요해요'; end if;
  if not (uid = any(p_uids)) then raise exception '이 판의 선수가 아니에요'; end if;
  if n not in (2, 4) or (n = 4 and p_game not in ('volley','fight','mecha')) then raise exception '인원이 맞지 않아요'; end if;
  if array_length(p_teams, 1) <> n or array_length(p_devs, 1) <> n then raise exception '정보가 모자라요'; end if;
  if (select count(distinct u) from unnest(p_uids) u) <> n then raise exception '같은 사람이 두 자리에 있어요'; end if;
  if (select count(distinct d) from unnest(p_devs) d) <> n then raise exception '같은 기기에서는 계급전을 할 수 없어요'; end if;
  if (select count(*) from unnest(p_teams) t where t = 0) <> n / 2 then raise exception '팀 인원이 맞지 않아요'; end if;
  select string_agg(coalesce(p.nickname, '?'), ', ') into bad from unnest(p_uids) u left join public.profiles p on p.id = u where not public.gr_ok(u, p_game);
  if bad is not null then return json_build_object('ok', false, 'why', 'noqual', 'who', bad); end if;   -- 자격 없는 사람이 있으면 친선으로
  mid := 'g' || to_char(now(), 'YYMMDDHH24MISS') || substr(md5(random()::text), 1, 6);
  insert into public.game_rank_match (id, game_id, via, size) values (mid, p_game, 'room', n);
  for i in 1..n loop
    insert into public.game_rank_seat (match_id, user_id, team, nick, pts_before, dev)
      values (mid, p_uids[i], p_teams[i], left(coalesce(p_nicks[i], ''), 20),
              coalesce((select pts from public.game_rank where user_id = p_uids[i] and game_id = p_game), 0), left(p_devs[i], 40));
  end loop;
  return json_build_object('ok', true, 'match', mid);
end; $$;

-- 각자 '시작' 알림 (모두 알린 때 = started_at). 30초 안에 모두 안 알리면 그 판은 결과가 와도 무효
create or replace function public.game_rank_start(p_match text) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m public.game_rank_match%rowtype; was boolean;
begin
  select * into m from public.game_rank_match where id = p_match for update;
  if m.id is null then raise exception '없는 판이에요'; end if;
  select joined into was from public.game_rank_seat where match_id = p_match and user_id = uid;
  if was is null then raise exception '이 판의 선수가 아니에요'; end if;
  -- (2판) 판 하는 동안 20초마다 다시 불러 '아직 하는 중' 을 알림 (seen). 처음 부를 때만 30초 늦음 검사
  if not was and m.created_at < now() - interval '30 seconds' and m.started_at is null then return json_build_object('ok', false, 'why', 'late'); end if;
  update public.game_rank_seat set joined = true, seen = now() where match_id = p_match and user_id = uid;
  if m.started_at is null and not exists (select 1 from public.game_rank_seat where match_id = p_match and not joined) then
    update public.game_rank_match set started_at = now() where id = p_match;
  end if;
  return json_build_object('ok', true, 'teams', (select json_agg(json_build_object('uid', user_id, 'team', team, 'nick', nick, 'pts', pts_before)) from public.game_rank_seat where match_id = p_match));
end; $$;

-- 결과 알리기 (내 쪽에서 본 결과). 모두 알리면 바로, 아니면 2분 뒤 정산
create or replace function public.game_rank_report(p_match text, p_result text) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m public.game_rank_match%rowtype; me public.game_rank_seat%rowtype;
begin
  if p_result not in ('win','lose','draw') then raise exception '결과가 이상해요'; end if;
  select * into me from public.game_rank_seat where match_id = p_match and user_id = uid;
  if me.user_id is null then raise exception '이 판의 선수가 아니에요'; end if;          -- (2판) 선수인지 먼저
  update public.game_rank_seat set rep = p_result, seen = now() where match_id = p_match and user_id = uid and rep is null;
  update public.game_rank_match set first_rep = coalesce(first_rep, now()) where id = p_match and done_at is null;
  perform public.gr_settle(p_match, true);
  select * into m from public.game_rank_match where id = p_match;
  -- (2판) 이미 끝난 판에 반대 결과가 늦게 오면 관리자 의심 목록에 (점수는 그대로, 관리자가 보고 되돌림)
  if me.rep is null and m.done_at is not null and not m.void and m.reason = '' and m.win_team is not null
     and not ((p_result = 'draw' and m.win_team = -1) or (p_result = 'win' and m.win_team = me.team) or (p_result = 'lose' and m.win_team >= 0 and m.win_team <> me.team)) then
    update public.game_rank_match set reason = 'late_mismatch' where id = p_match;
    m.reason := 'late_mismatch';
  end if;
  select * into me from public.game_rank_seat where match_id = p_match and user_id = uid;
  return json_build_object('done', m.done_at is not null, 'void', m.void, 'reason', m.reason, 'delta', me.delta, 'mul', me.mul, 'note', me.note,
    'pts', coalesce((select pts from public.game_rank where user_id = uid and game_id = m.game_id), 0));
end; $$;

-- 컴퓨터 판 (10단계 'l10' · 스포츠·액션 'hard' 만 점수) · 금별 450 상한 · 하루 +30
create or replace function public.game_rank_ai(p_game text, p_level text, p_result text, p_sec int) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r public.game_rank%rowtype; ai int; e numeric; dlt int := 0; today date := (now() at time zone 'Asia/Seoul')::date; why text := ''; rec bigint;
begin
  if uid is null then return json_build_object('delta', 0, 'why', 'guest'); end if;
  if exists (select 1 from public.profiles where id = uid and banned) then raise exception '이용이 정지된 계정이에요'; end if;
  ai := case when p_game in ('omok','janggi','chess','alkkagi') and p_level = 'l10' then 900
             when p_game in ('volley','tennis','fight','mecha') and p_level = 'hard' then 500 else null end;
  if ai is null then return json_build_object('delta', 0, 'why', 'level'); end if;                  -- 9단계 이하·쉬움·보통 = 0점
  if coalesce(p_sec, 0) < public.gr_min_sec(p_game) then return json_build_object('delta', 0, 'why', 'short'); end if;
  insert into public.game_rank (user_id, game_id, nick) values (uid, p_game, coalesce((select nickname from public.profiles where id = uid), ''))
    on conflict (user_id, game_id) do nothing;
  select * into r from public.game_rank where user_id = uid and game_id = p_game for update;
  if p_result = 'win' then   -- (2판) 최근 3분 안 실제 승리 전적이 있어야 · 전적 한 줄에 한 번만
    select max(pr.id) into rec from public.play_records pr
     where pr.user_id = uid and pr.game_id = p_game and pr.result = 'win' and pr.extra->>'mode' = 'ai' and pr.extra->>'level' = p_level
       and pr.played_at > now() - interval '3 minutes' and pr.id > r.ai_rec and pr.duration_sec >= public.gr_min_sec(p_game);
    if rec is null then return json_build_object('delta', 0, 'why', 'norecord'); end if;
    update public.game_rank set ai_rec = rec where user_id = uid and game_id = p_game;
  end if;
  if r.ai_day is distinct from today then r.ai_gain := 0; end if;
  e := 1.0 / (1.0 + power(10.0, (ai - r.pts) / 400.0));
  if p_result = 'win' then
    dlt := round(8 * (1 - e));
    if r.pts >= 450 then dlt := 0; why := 'cap450'; else dlt := least(dlt, 450 - r.pts); end if;   -- 금별에서 멈춤
    if dlt > 30 - r.ai_gain then dlt := greatest(0, 30 - r.ai_gain); why := 'day30'; end if;        -- 하루 +30
  elsif p_result = 'lose' then dlt := -least(r.pts, round(4 * e)::int);
  end if;
  update public.game_rank set pts = pts + dlt, best = greatest(best, pts + dlt), ai_day = today, ai_gain = r.ai_gain + greatest(dlt, 0),
    w = w + (case when p_result = 'win' then 1 else 0 end), l = l + (case when p_result = 'lose' then 1 else 0 end), d = d + (case when p_result = 'draw' then 1 else 0 end),
    updated_at = now() where user_id = uid and game_id = p_game;
  return json_build_object('delta', dlt, 'why', why, 'pts', r.pts + dlt, 'ai_left', greatest(0, 30 - r.ai_gain - greatest(dlt, 0)));
end; $$;

-- 내 8게임 계급 (금메달 이상이면 순위 → 왕관)
create or replace function public.game_rank_me() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(r.game_id, json_build_object('pts', r.pts, 'w', r.w, 'l', r.l, 'd', r.d, 'best', r.best,
           'pos', case when r.pts >= 1400 then (select count(*) + 1 from public.game_rank x where x.game_id = r.game_id and (x.pts > r.pts or (x.pts = r.pts and x.updated_at < r.updated_at))) else 0 end,
           'ok', public.gr_ok(r.user_id, r.game_id))), '{}'::json)
    from public.game_rank r where r.user_id = auth.uid() $$;

create or replace function public.game_rank_top(p_game text, p_n int default 10) returns table(user_id uuid, nick text, pts int, w int, l int, d int)
language sql stable security definer set search_path = public as $$
  select user_id, nick, pts, w, l, d from public.game_rank where game_id = p_game and w + l + d > 0
   order by pts desc, updated_at asc limit least(greatest(coalesce(p_n, 10), 1), 50) $$;

-- 관리자: 의심 목록 (최근 7일 · 같은 쌍 하루 3판 이상 / 결과 불일치 / 짧은 판)
create or replace function public.game_rank_suspect() returns table(day date, game_id text, a text, b text, n bigint, kind text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있어요'; end if;
  return query
    select (m.created_at at time zone 'Asia/Seoul')::date, m.game_id, x.nick, y.nick, count(*), 'same_pair'::text
      from public.game_rank_match m join public.game_rank_seat x on x.match_id = m.id join public.game_rank_seat y on y.match_id = m.id and y.team > x.team
     where m.created_at > now() - interval '7 days' and not m.void
     group by 1, 2, 3, 4 having count(*) >= 3
    union all
    select (m.created_at at time zone 'Asia/Seoul')::date, m.game_id, string_agg(s.nick, ', '), m.reason, 1::bigint, 'void'::text
      from public.game_rank_match m join public.game_rank_seat s on s.match_id = m.id
     where m.created_at > now() - interval '7 days' and m.reason in ('mismatch', 'short', 'late_mismatch')
     group by m.id, 1, 2, 4
    order by 1 desc;
end; $$;

-- ---------- 4) 권한 ----------
revoke execute on function public.gr_settle(text, boolean) from public, anon, authenticated;
revoke execute on function public.gr_ok(uuid, text) from public, anon, authenticated;
revoke execute on function public.gr_pair_today(uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.gr_pair_week(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.gr_day_count(uuid, text) from public, anon, authenticated;
revoke execute on function public.game_rank_find(text, int, text, text) from public, anon;
revoke execute on function public.game_rank_cancel() from public, anon;
revoke execute on function public.game_rank_room(text, uuid[], int[], text[], text[]) from public, anon;
revoke execute on function public.game_rank_start(text) from public, anon;
revoke execute on function public.game_rank_report(text, text) from public, anon;
revoke execute on function public.game_rank_ai(text, text, text, int) from public, anon;
revoke execute on function public.game_rank_suspect() from public, anon;
grant execute on function public.game_rank_find(text, int, text, text) to authenticated;
grant execute on function public.game_rank_cancel() to authenticated;
grant execute on function public.game_rank_room(text, uuid[], int[], text[], text[]) to authenticated;
grant execute on function public.game_rank_start(text) to authenticated;
grant execute on function public.game_rank_report(text, text) to authenticated;
grant execute on function public.game_rank_ai(text, text, text, int) to authenticated;
grant execute on function public.game_rank_suspect() to authenticated;
grant execute on function public.game_rank_me() to anon, authenticated;
grant execute on function public.game_rank_top(text, int) to anon, authenticated;

select 'game_rank 초안 준비 완료' as ok, (select count(*) from public.game_rank) as rows;
