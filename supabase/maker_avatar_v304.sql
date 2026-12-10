-- =====================================================================
-- v304 메이커 등급 · 아바타 작업실 (2026-12-10)
--  1) 등급 3가지: 'admin' 관리자 · 'maker' 메이커 · 'user' 회원
--  2) 관리자가 회원 관리에서 메이커 지정/해제 (admin_update_member: make_maker / remove_maker)
--  3) 아바타 작업실 저장 표 avatar_studio (메이커마다 자기 작업본 1개)
--  4) 반영 기록 표 avatar_applied (관리자가 작업본 하나를 '확정본'으로 반영 · 기록이 쌓임)
--  5) 아이디 chpu048 을 메이커로 (선생님 12/10 요청)
-- 여러 번 실행해도 괜찮게 작성함.
-- =====================================================================

-- 1) 등급
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'maker', 'admin'));

-- 메이커 또는 관리자이면 true
create or replace function public.is_maker() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('maker', 'admin') from public.profiles where id = auth.uid()), false);
$$;
grant execute on function public.is_maker() to anon, authenticated;

-- 2) 회원 관리 (기존 동작 그대로 + 메이커 지정/해제)
create or replace function public.admin_update_member(p_uid uuid, p_action text, p_value text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  if p_action = 'ban' then
    if p_uid = auth.uid() then raise exception '자기 자신은 정지할 수 없어요'; end if;
    update public.profiles set banned = true where id = p_uid;
  elsif p_action = 'unban' then
    update public.profiles set banned = false where id = p_uid;
  elsif p_action = 'points' then
    update public.profiles set points = greatest(0, points + p_value::int),
                               earned = earned + greatest(p_value::int, 0) where id = p_uid;
  elsif p_action = 'nickname' then
    if char_length(coalesce(p_value, '')) not between 2 and 10 then raise exception '닉네임은 2~10자'; end if;
    update public.profiles set nickname = p_value where id = p_uid;
  elsif p_action = 'reset_records' then
    delete from public.play_records where user_id = p_uid;
  elsif p_action = 'make_admin' then
    update public.profiles set role = 'admin' where id = p_uid;
  elsif p_action = 'remove_admin' then
    if p_uid = auth.uid() then raise exception '자기 자신의 관리자 권한은 뺄 수 없어요'; end if;
    update public.profiles set role = 'user' where id = p_uid;
  elsif p_action = 'make_maker' then
    if p_uid = auth.uid() then raise exception '자기 자신은 메이커로 바꿀 수 없어요'; end if;
    update public.profiles set role = 'maker' where id = p_uid and role <> 'admin';
  elsif p_action = 'remove_maker' then
    update public.profiles set role = 'user' where id = p_uid and role = 'maker';
  else
    raise exception '알 수 없는 작업: %', p_action;
  end if;
end; $$;
revoke execute on function public.admin_update_member(uuid, text, text) from public, anon;
grant  execute on function public.admin_update_member(uuid, text, text) to authenticated;

-- 3) 아바타 작업실 작업본 (메이커 1명당 1개)
create table if not exists public.avatar_studio (
  owner      uuid primary key references public.profiles(id) on delete cascade,
  base       text not null,                       -- 부품 묶음 이름 (예: 20261206-2)
  moves      jsonb not null default '{}'::jsonb,  -- { "hair_h_bob_1": [dx, dy, 크기, 뒤집기], ... }
  note       text,
  updated_at timestamptz not null default now(),
  constraint avatar_studio_moves_size check (pg_column_size(moves) < 200000)
);
alter table public.avatar_studio enable row level security;
drop policy if exists "avs_select" on public.avatar_studio;
drop policy if exists "avs_insert" on public.avatar_studio;
drop policy if exists "avs_update" on public.avatar_studio;
drop policy if exists "avs_delete" on public.avatar_studio;
create policy "avs_select" on public.avatar_studio for select to authenticated using (owner = auth.uid() or public.is_admin());
create policy "avs_insert" on public.avatar_studio for insert to authenticated with check (owner = auth.uid() and public.is_maker());
create policy "avs_update" on public.avatar_studio for update to authenticated using (owner = auth.uid() and public.is_maker()) with check (owner = auth.uid() and public.is_maker());
create policy "avs_delete" on public.avatar_studio for delete to authenticated using (owner = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.avatar_studio to authenticated;

-- 4) 반영 기록 (맨 마지막 줄 = 지금 확정본 · 누구나 읽기 · 관리자만 쓰기)
create table if not exists public.avatar_applied (
  id          bigint generated always as identity primary key,
  base        text not null,
  moves       jsonb not null,
  from_owner  uuid references public.profiles(id) on delete set null,
  from_nick   text,
  applied_by  uuid references public.profiles(id) on delete set null,
  applied_at  timestamptz not null default now(),
  constraint avatar_applied_moves_size check (pg_column_size(moves) < 200000)
);
alter table public.avatar_applied enable row level security;
drop policy if exists "ava_select" on public.avatar_applied;
drop policy if exists "ava_insert" on public.avatar_applied;
create policy "ava_select" on public.avatar_applied for select using (true);
create policy "ava_insert" on public.avatar_applied for insert to authenticated with check (public.is_admin() and applied_by = auth.uid());
grant select on public.avatar_applied to anon, authenticated;
grant insert on public.avatar_applied to authenticated;

-- 5) 메이커 지정 (아이디 chpu048)
update public.profiles set role = 'maker' where username = 'chpu048' and role = 'user';

-- 확인
select username, nickname, role from public.profiles where role <> 'user' order by role, username;
