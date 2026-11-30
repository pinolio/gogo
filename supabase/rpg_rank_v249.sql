-- gogo?gogo! skillcom RPG 계급 대전 v249 (2026-11-30 선생님): 같은 상대와는 하루에 최대 5판
--   rpg_rank_find 만 바꿈 (표는 그대로) · 한국 시간 0시에 다시 5판 · 짝이 정해진 판(끝까지 안 한 판 포함)을 셈
--   Supabase → SQL Editor 에 붙여 넣고 Run (여러 번 Run 해도 안전)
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
      and (select count(*) from public.rpg_rank_match x
             where ((x.a = uid and x.b = q.user_id) or (x.a = q.user_id and x.b = uid))
               and x.created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')) < 5   -- v249 같은 상대는 하루(한국 시간 0시 기준) 5판까지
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

revoke execute on function public.rpg_rank_find(text) from public, anon;
grant execute on function public.rpg_rank_find(text) to authenticated;
select 'rpg_rank v249 준비 완료 (같은 상대 하루 5판)' as result;
