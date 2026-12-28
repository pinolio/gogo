-- v529 로그인 아이디·역할·포인트를 남에게 안 보이게 (두 번에 나눠 실행)

-- ① 먼저: 본인 정보만 돌려주는 함수. 더하기만 하므로 지금 사이트에 영향 없음
create or replace function public.my_profile()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', id, 'username', username, 'nickname', nickname, 'points', points, 'earned', earned,
                            'avatar', avatar, 'owned', owned, 'role', role, 'banned', banned)
    from public.profiles where id = auth.uid();
$$;
revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- ② 사이트 v529 가 올라간 뒤: 표를 통째로 읽는 권한을 거두고, 화면에 필요한 칸만 엶
--    (username·role·points 는 닫힘. banned 는 RPG 저장 규칙이 읽으므로 그대로 둠)
begin;
revoke select on public.profiles from public, anon, authenticated;
grant select (id, nickname, avatar, earned, owned, room, created_at) on public.profiles to anon;
grant select (id, nickname, avatar, earned, owned, room, created_at, banned, outfits) on public.profiles to authenticated;
commit;

-- 되돌리기: grant select on public.profiles to anon, authenticated;
