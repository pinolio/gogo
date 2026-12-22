-- =====================================================================
-- AI 자동 플레이 의심 알림 → 선생님 카카오톡 (2026-12-21 선생님 요청)
--   선생님: "한 아이디로 창이 4개 이상 띄우면 나한테 카톡 보내줘"
--           "AI로 플레이하는 사람 찾기 위해서야 … 의심이 되면 제재하기보다 나한테 카톡으로 어떤 상황인지 보내줘"
--
--   ■ 하는 일 (제재 없음 · 알림만)
--     1) 사이트 창(js/botwatch.js)이 2분마다 "이상한 신호"를 bot_report() 로 보냄
--        - 자동 조종 브라우저 표시(navigator.webdriver) · 창이 숨겨졌거나 다른 창을 보는데 들어오는 키 입력
--        - 너무 일정한 키·클릭 간격 · 마우스 움직임 없이 순간이동하는 클릭 · 쉬지 않고 오래 하기
--     2) 서버가 1분마다 bot_check() 로 점검 (pg_cron 'gogo-botwatch')
--        - 한 아이디로 창 4개 이상 (이미 있는 '실시간 접속자' site_online 표 · 3분 넘게 열린 창만 셈)
--        - RPG 너무 빠른 성장 (최근 1시간 처치 수가 같은 시간 다른 학생 가운데값의 3배 넘고 3,000 넘음)
--        - 위 신호 점수를 더해 60점 이상이면 bot_alerts 에 한 줄 → 카톡 보내는 함수(kakao-alert)를 부름
--     3) 같은 학생은 60분에 한 번만 (그 사이 점수가 20점 넘게 오르면 다시)
--     · 관리자 계정(role='admin')은 빼고 셈
--
--   ■ 점수 (60점 이상이면 카톡)
--     창 4개 이상 60 (5개 이상 70) · 자동 조종 브라우저 60 · 숨긴/다른 창 키 입력 50
--     손놀림 일정(간격) 40 · 키 누르는 길이 일정 20 · 순간이동 클릭 40
--     쉬지 않고 3시간 25 (5시간 40) · RPG 빠른 성장 40
--
--   ■ 카톡 보내는 함수 (Supabase Edge Function 'kakao-alert', supabase/functions/kakao-alert/index.ts)
--     · 다른 작업(예: 주 3회 피드백 정리)도 아무 글이나 보낼 수 있음: select public.kakao_send('보낼 글');
--
--   여러 번 실행해도 괜찮음. 기존 자료를 지우지 않음. 표는 직접 읽거나 쓸 수 없고(RLS · 정책 없음) 함수로만 다룸.
-- =====================================================================
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- 1) 창마다 보낸 신호 (창 하나 = 한 줄 · 30분 지나면 지움) -----------------------------
create table if not exists public.bot_signals (
  client_id  text primary key check (client_id ~ '^[a-z0-9]{6,24}$'),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  sig        jsonb not null default '{}'::jsonb check (pg_column_size(sig) <= 4000),
  game       text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists bot_signals_user on public.bot_signals (user_id, updated_at desc);
alter table public.bot_signals enable row level security;
revoke all on public.bot_signals from anon, authenticated;

-- 2) RPG 성장 기록 (game_saves 가 저장될 때 10분에 한 번 · 2일 지나면 지움) ---------------
create table if not exists public.bot_rpg_snap (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at      timestamptz not null default now(),
  kills   bigint not null default 0,
  play    double precision not null default 0,   -- 게임 안 플레이 시간(초)
  lv      int not null default 0,
  reb     int not null default 0,
  gold    bigint not null default 0,
  primary key (user_id, at)
);
alter table public.bot_rpg_snap enable row level security;
revoke all on public.bot_rpg_snap from anon, authenticated;

create or replace function public.bot_rpg_snap_tg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.game_id <> 'rpg' then return new; end if;
  if exists (select 1 from public.bot_rpg_snap s where s.user_id = new.user_id and s.at > now() - interval '10 minutes') then
    return new;
  end if;
  begin
    insert into public.bot_rpg_snap (user_id, kills, play, lv, reb, gold)
    values (new.user_id,
            coalesce((new.data->>'kills')::numeric, 0)::bigint,
            coalesce((new.data->>'play')::numeric, 0)::double precision,
            coalesce((new.data->>'lv')::numeric, 0)::int,
            coalesce((new.data->>'reb')::numeric, 0)::int,
            coalesce((new.data->>'gold')::numeric, 0)::bigint)
    on conflict do nothing;
  exception when others then null;   -- 기록이 실패해도 저장은 꼭 되게
  end;
  return new;
end; $$;
drop trigger if exists after_save_botwatch on public.game_saves;
create trigger after_save_botwatch after insert or update on public.game_saves
  for each row execute function public.bot_rpg_snap_tg();

-- 3) 보낸 알림 기록 (관리자가 나중에 볼 수 있게 남겨 둠) -------------------------------------
create table if not exists public.bot_alerts (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles(id) on delete set null,
  score      int not null default 0,
  reasons    jsonb not null default '[]'::jsonb,
  text       text not null,
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  send_error text,
  tries      int not null default 0
);
create index if not exists bot_alerts_user on public.bot_alerts (user_id, created_at desc);
create index if not exists bot_alerts_unsent on public.bot_alerts (created_at) where sent_at is null;
alter table public.bot_alerts enable row level security;
revoke all on public.bot_alerts from anon, authenticated;

-- 4) 카카오 토큰 (kakao-alert 함수만 씀 · 서비스 키로만 읽힘) ----------------------------------
create table if not exists public.kakao_auth (
  id               int primary key default 1 check (id = 1),
  access_token     text,
  access_expires   timestamptz,
  refresh_token    text,
  refresh_expires  timestamptz,
  updated_at       timestamptz not null default now()
);
alter table public.kakao_auth add column if not exists rest_key      text;   -- 카카오 REST API 키
alter table public.kakao_auth add column if not exists client_secret text;   -- 카카오 로그인 클라이언트 시크릿
alter table public.kakao_auth add column if not exists alert_key     text;   -- 이 서버 안에서만 쓰는 연결 키 (함수 부를 때 · 연결 주소)
-- ※ 세 값은 SQL 편집기에서 한 번만 넣음 (이 파일에는 적지 않음):
--   insert into public.kakao_auth (id, rest_key, client_secret, alert_key) values (1, '…', '…', '…')
--   on conflict (id) do update set rest_key = excluded.rest_key, client_secret = excluded.client_secret, alert_key = excluded.alert_key;
alter table public.kakao_auth enable row level security;
revoke all on public.kakao_auth from anon, authenticated;

-- 5) 사이트 창이 2분마다 부름 ---------------------------------------------------------------
create or replace function public.bot_report(p_client text, p_sig jsonb, p_game text)
returns void language plpgsql security definer set search_path = public as $$
declare g text := coalesce(p_game, '');
begin
  if auth.uid() is null then return; end if;                                   -- 손님은 기록 안 함
  if p_client is null or p_client !~ '^[a-z0-9]{6,24}$' then return; end if;
  if p_sig is null or jsonb_typeof(p_sig) <> 'object' or pg_column_size(p_sig) > 4000 then return; end if;
  if g <> '' and g !~ '^[a-z0-9_-]{2,30}$' then g := ''; end if;
  insert into public.bot_signals as b (client_id, user_id, sig, game, updated_at)
  values (p_client, auth.uid(), p_sig, g, now())
  on conflict (client_id) do update
     set user_id = auth.uid(), sig = excluded.sig, game = excluded.game, updated_at = now()
   where b.updated_at < now() - interval '20 seconds';                        -- 너무 잦은 호출은 무시
end; $$;
revoke all on function public.bot_report(text, jsonb, text) from public;
grant execute on function public.bot_report(text, jsonb, text) to authenticated;

-- 6) 숫자 꺼내기 도우미 (이상한 값이면 0) ----------------------------------------------------
create or replace function public.bot_num(j jsonb, k text)
returns double precision language sql immutable as $$
  select case when jsonb_typeof(j->k) = 'number' then least(greatest((j->>k)::double precision, -1e9), 1e9) else 0 end;
$$;

-- 7) 카톡 보내기: 보낼 글을 bot_alerts 에 넣고 kakao-alert 함수를 부름 --------------------------
--    다른 작업도 이렇게 씀:  select public.kakao_send('보낼 글');   (글은 1,000자까지 · 카톡 한 통에 200자씩 나눠 보냄)
create or replace function public.kakao_kick()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  select alert_key into k from public.kakao_auth where id = 1 and refresh_token is not null;
  if k is null then return; end if;   -- 아직 카카오 연결 전
  perform net.http_post(
    url     := 'https://kpsxnpfsnkbrbcqkzett.supabase.co/functions/v1/kakao-alert',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-alert-key', k),
    body    := '{"mode":"flush"}'::jsonb,
    timeout_milliseconds := 20000);
end; $$;
revoke all on function public.kakao_kick() from public, anon, authenticated;

create or replace function public.kakao_send(p_text text)
returns bigint language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  if p_text is null or btrim(p_text) = '' then return null; end if;
  insert into public.bot_alerts (user_id, score, reasons, text)
  values (null, 0, '["직접 보냄"]'::jsonb, left(p_text, 1000)) returning id into nid;
  perform public.kakao_kick();
  return nid;
end; $$;
revoke all on function public.kakao_send(text) from public, anon, authenticated;   -- 서버(SQL 편집기·예약 작업)에서만

-- 8) 1분마다 점검 -----------------------------------------------------------------------------
create or replace function public.bot_check()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record; reasons jsonb; score int; parts text[]; msg text; last_a record; n_new int := 0;
  med double precision;
begin
  -- 오래된 기록 정리
  delete from public.bot_signals  where updated_at < now() - interval '30 minutes';
  delete from public.bot_rpg_snap where at < now() - interval '2 days';

  -- RPG 최근 1시간 처치 수의 가운데값 (비교할 학생이 5명 이상일 때만)
  with g as (
    select s.user_id, max(s.kills) - min(s.kills) as dk
      from public.bot_rpg_snap s where s.at > now() - interval '65 minutes'
     group by s.user_id having count(*) >= 2 and max(s.at) - min(s.at) > interval '40 minutes')
  select case when count(*) >= 5 then percentile_cont(0.5) within group (order by dk) end into med from g;

  for r in
    with cand as (
      select user_id from public.site_online where user_id is not null and last_seen > now() - interval '130 seconds'
      union select user_id from public.bot_signals where updated_at > now() - interval '5 minutes'
    ),
    win0 as (
      select o.user_id, coalesce(nullif(o.game, ''), '메인') || case when o.mobile then '(폰)' else '' end g, count(*) n
        from public.site_online o
       where o.user_id is not null and o.last_seen > now() - interval '130 seconds' and o.started_at < now() - interval '3 minutes'
       group by 1, 2
    ),
    win as (
      select user_id, sum(n)::int n, string_agg(g || ' ' || n, ', ' order by n desc, g) games from win0 group by user_id
    ),
    sig as (
      select b.user_id,
             max(public.bot_num(b.sig, 'wd'))     wd,      -- 자동 조종 브라우저 (1/0)
             max(public.bot_num(b.sig, 'hk'))     hk,      -- 숨긴/다른 창에서 들어온 키 입력 수
             min(nullif(public.bot_num(b.sig, 'cv'), 0)) cv,   -- 입력 간격 흩어짐 정도 (작을수록 기계 같음)
             max(public.bot_num(b.sig, 'cvn'))    cvn,     -- 그때 센 입력 수
             min(nullif(public.bot_num(b.sig, 'hcv'), 0)) hcv, -- 키 누르는 길이 흩어짐
             max(public.bot_num(b.sig, 'hcvn'))   hcvn,
             max(public.bot_num(b.sig, 'tp'))     tp,      -- 순간이동 클릭 수
             max(public.bot_num(b.sig, 'tpn'))    tpn,     -- 마우스 클릭 수
             max(public.bot_num(b.sig, 'st'))     st,      -- 쉬지 않고 한 시간(분)
             string_agg(distinct nullif(b.game, ''), ', ') games
        from public.bot_signals b where b.updated_at > now() - interval '5 minutes'
       group by b.user_id
    ),
    grow as (
      select s.user_id, max(s.kills) - min(s.kills) dk, max(s.lv) lv, max(s.reb) reb
        from public.bot_rpg_snap s where s.at > now() - interval '65 minutes'
       group by s.user_id having count(*) >= 2 and max(s.at) - min(s.at) > interval '40 minutes'
    )
    select c.user_id, p.username, p.nickname, coalesce(w.n, 0) wn, w.games wgames,
           s.wd, s.hk, s.cv, s.cvn, s.hcv, s.hcvn, s.tp, s.tpn, s.st, s.games sgames,
           g.dk, g.lv, g.reb
      from cand c
      join public.profiles p on p.id = c.user_id and p.role <> 'admin'
      left join win w on w.user_id = c.user_id
      left join sig s on s.user_id = c.user_id
      left join grow g on g.user_id = c.user_id
  loop
    score := 0; reasons := '[]'::jsonb; parts := '{}';
    if r.wn >= 4 then
      score := score + case when r.wn >= 5 then 70 else 60 end;
      parts := parts || format('창 %s개 동시 (%s)', r.wn, r.wgames);
    end if;
    if coalesce(r.wd, 0) >= 1 then
      score := score + 60; parts := parts || '자동 조종 브라우저 표시(webdriver)';
    end if;
    if coalesce(r.hk, 0) >= 30 then
      score := score + 50; parts := parts || format('안 보는 창에 키 입력 %s번', r.hk::int);
    end if;
    if r.cv is not null and r.cv < 0.12 and coalesce(r.cvn, 0) >= 60 then
      score := score + 40; parts := parts || format('입력 간격이 기계처럼 일정 (흔들림 %s%%, %s번)', round((r.cv * 100)::numeric, 1), r.cvn::int);
    end if;
    if r.hcv is not null and r.hcv < 0.08 and coalesce(r.hcvn, 0) >= 60 then
      score := score + 20; parts := parts || format('키 누르는 길이가 일정 (흔들림 %s%%)', round((r.hcv * 100)::numeric, 1));
    end if;
    if coalesce(r.tpn, 0) >= 40 and coalesce(r.tp, 0) >= 0.8 * r.tpn then
      score := score + 40; parts := parts || format('마우스 움직임 없는 클릭 %s/%s번', r.tp::int, r.tpn::int);
    end if;
    if coalesce(r.st, 0) >= 180 then
      score := score + case when r.st >= 300 then 40 else 25 end;
      parts := parts || format('쉬지 않고 %s시간 %s분째', (r.st::int) / 60, (r.st::int) % 60);
    end if;
    if r.dk is not null and r.dk >= 3000 and med is not null and r.dk > 3 * greatest(med, 1) then
      score := score + 40; parts := parts || format('RPG 1시간 처치 %s (다른 학생 가운데값 %s)', r.dk, round(med::numeric));
    end if;

    continue when score < 60;

    select a.score, a.created_at into last_a from public.bot_alerts a
     where a.user_id = r.user_id order by a.created_at desc limit 1;
    continue when last_a.created_at is not null and last_a.created_at > now() - interval '60 minutes'
                  and score < last_a.score + 20;

    msg := format(E'[gogo 자동플레이 의심] %s점\n%s (%s)\n• %s\n%s%s',
                  score, r.nickname, r.username, array_to_string(parts, E'\n• '),
                  case when r.wn < 4 and r.sgames is not null then '게임: ' || r.sgames || E'\n' else '' end,
                  to_char(now() at time zone 'Asia/Seoul', 'MM/DD HH24:MI'));
    insert into public.bot_alerts (user_id, score, reasons, text)
    values (r.user_id, score, to_jsonb(parts), msg);
    n_new := n_new + 1;
  end loop;

  -- 새 알림이 있거나, 못 보낸 것(5번 미만 시도)이 있으면 보내기 함수를 부름
  if n_new > 0 or exists (select 1 from public.bot_alerts where sent_at is null and tries < 5 and created_at > now() - interval '1 day') then
    perform public.kakao_kick();
  end if;
  return n_new;
end; $$;
revoke all on function public.bot_check() from public, anon, authenticated;

-- 9) 관리자: 최근 알림 보기 (나중에 관리자 화면용) ---------------------------------------------
create or replace function public.admin_bot_alerts(p_limit int default 50)
returns table (id bigint, user_id uuid, nickname text, username text, score int, reasons jsonb, text text, created_at timestamptz, sent_at timestamptz, send_error text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 볼 수 있어요'; end if;
  return query
    select a.id, a.user_id, p.nickname, p.username, a.score, a.reasons, a.text, a.created_at, a.sent_at, a.send_error
      from public.bot_alerts a left join public.profiles p on p.id = a.user_id
     order by a.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200);
end; $$;
revoke all on function public.admin_bot_alerts(int) from public, anon;
grant execute on function public.admin_bot_alerts(int) to authenticated;

-- 10) 예약: 1분마다 점검 · 매일 새벽 4시(한국) 카카오 토큰 새로 받기 -----------------------------
select cron.unschedule(jobid) from cron.job where jobname in ('gogo-botwatch', 'gogo-kakao-keepalive');
select cron.schedule('gogo-botwatch', '* * * * *', $$select public.bot_check()$$);
select cron.schedule('gogo-kakao-keepalive', '0 19 * * *', $cron$
  select net.http_post(
    url := 'https://kpsxnpfsnkbrbcqkzett.supabase.co/functions/v1/kakao-alert',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-alert-key', a.alert_key),
    body := '{"mode":"keepalive"}'::jsonb)
  from public.kakao_auth a where a.id = 1 and a.alert_key is not null and a.refresh_token is not null
$cron$);

-- 확인
select (select count(*) from cron.job where jobname in ('gogo-botwatch', 'gogo-kakao-keepalive')) as "예약 2개",
       (select count(*) from public.bot_alerts) as "알림 기록";
