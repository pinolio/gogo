-- gogo?gogo! v277 새 아바타(레고식) 준비: 아바타 유료 물건 전부 환불 (선생님 12/4 "상점 물품들 다 환불해줘. 그리고 소유목록에서 빼자")
-- 대상 칸: 피부·헤어·모자·얼굴·상의·하의·신발·등 (가격 > 0). 배경·가구·음악·변경권은 그대로.
-- ① 산 값만큼 포인트 환불 ② 가진 목록(owned)에서 빼기 ③ 입고 있던 것·옷장 코디는 기본(s1·h_short·t_basic·b_jeans·sh_basic, 모자·얼굴·등은 벗기)
-- ④ 쪽지(user_notes) ⑤ shop_items 는 지우지 않음 (상점은 잠금 · 새 그림이 나오면 다시 정리)
-- 두 번 실행해도 환불은 한 번 (두 번째에는 가진 사람이 없음)
do $$
declare
  v_ids text[]; r record; v_names text; v_sum int; v_n int; v_o jsonb; v_out jsonb; v_new jsonb; v_av jsonb;
  defs constant jsonb := '{"skin":"s1","hair":"h_short","top":"t_basic","bottom":"b_jeans","shoes":"sh_basic"}';
  k text;
begin
  select coalesce(array_agg(id), '{}') into v_ids from public.shop_items
   where slot in ('skin','hair','hat','face','top','bottom','shoes','back') and price > 0;

  for r in select p.id, p.owned from public.profiles p where p.owned && v_ids loop
    select string_agg(s.name, ', ' order by s.slot, s.price), coalesce(sum(s.price),0), count(*)
      into v_names, v_sum, v_n
      from public.shop_items s where s.id = any(r.owned) and s.id = any(v_ids);
    update public.profiles
       set points = points + v_sum,
           owned = array(select x from unnest(owned) x where not (x = any(v_ids)))
     where id = r.id;
    insert into public.user_notes (user_id, title, body, points)
    values (r.id, '상점 업데이트 안내',
            '아바타를 새 그림으로 바꾸기 위해 상점을 잠시 닫았어요. 가지고 있던 ' || v_n || '개(' || v_names || ')를 산 값 그대로 포인트로 돌려드렸어요. 새 아바타와 새 옷이 나오면 다시 사 주세요!',
            v_sum);
  end loop;

  for r in select id, avatar, outfits from public.profiles loop
    v_av := r.avatar;
    if jsonb_typeof(v_av) = 'object' then
      foreach k in array array['skin','hair','top','bottom','shoes'] loop
        if v_av->>k = any(v_ids) then v_av := jsonb_set(v_av, array[k], defs->k); end if;
      end loop;
      foreach k in array array['hat','face','back'] loop
        if v_av->>k = any(v_ids) then v_av := v_av - k; end if;
      end loop;
    end if;
    v_new := '[]'::jsonb;
    if jsonb_typeof(r.outfits) = 'array' then
      for v_o in select value from jsonb_array_elements(r.outfits) loop
        v_out := v_o;
        if jsonb_typeof(v_out) = 'object' then
          foreach k in array array['skin','hair','top','bottom','shoes'] loop
            if v_out->>k = any(v_ids) then v_out := jsonb_set(v_out, array[k], defs->k); end if;
          end loop;
          foreach k in array array['hat','face','back'] loop
            if v_out->>k = any(v_ids) then v_out := v_out - k; end if;
          end loop;
          if jsonb_typeof(v_out->'avatar') = 'object' then
            v_o := v_out->'avatar';
            foreach k in array array['skin','hair','top','bottom','shoes'] loop
              if v_o->>k = any(v_ids) then v_o := jsonb_set(v_o, array[k], defs->k); end if;
            end loop;
            foreach k in array array['hat','face','back'] loop
              if v_o->>k = any(v_ids) then v_o := v_o - k; end if;
            end loop;
            v_out := jsonb_set(v_out, '{avatar}', v_o);
          end if;
        end if;
        v_new := v_new || jsonb_build_array(v_out);
      end loop;
    else v_new := r.outfits;
    end if;
    if v_av is distinct from r.avatar or v_new is distinct from r.outfits then
      update public.profiles set avatar = v_av, outfits = v_new where id = r.id;
    end if;
  end loop;
end $$;

-- 확인: 아직 가진 사람 수(0이어야 함) · 쪽지 수 · 환불 합계
select (select count(*) from public.profiles p, public.shop_items s where s.id = any(p.owned) and s.price > 0
          and s.slot in ('skin','hair','hat','face','top','bottom','shoes','back')) as still_owned,
       (select count(*) from public.user_notes where title = '상점 업데이트 안내') as notes,
       (select coalesce(sum(points),0) from public.user_notes where title = '상점 업데이트 안내') as refunded;
