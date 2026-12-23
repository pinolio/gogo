-- v405 상점 새 상품 19가지 (헤어 6 · 상의 6 · 하의 4 · 배경 3). 이미 있으면 이름·가격만 맞춤. 지우는 것은 없음.
insert into public.shop_items (id, slot, name, price) values
  ('h_lowtwin', 'hair', '낮은 양갈래', 0),
  ('h_side', 'hair', '가르마 머리', 10),
  ('h_long', 'hair', '긴 생머리', 12),
  ('h_braid', 'hair', '땋은 머리', 12),
  ('h_wave', 'hair', '웨이브 긴 머리', 15),
  ('h_wolf', 'hair', '은빛 울프컷', 15),
  ('tl_check', 'top', '체크 셔츠', 10),
  ('tl_knit', 'top', '꽈배기 니트', 12),
  ('tl_soccer', 'top', '축구 유니폼', 12),
  ('tl_denim', 'top', '청재킷', 15),
  ('tl_varsity', 'top', '야구 점퍼', 15),
  ('tl_rain', 'top', '노란 우비', 15),
  ('bl_jogger', 'bottom', '검정 조거 바지', 8),
  ('bl_check', 'bottom', '체크 바지', 10),
  ('bl_slacks', 'bottom', '베이지 면바지', 10),
  ('bl_rollup', 'bottom', '롤업 연청바지', 10),
  ('bg_cafe', 'bg', '아늑한 카페', 10),
  ('bg_palace', 'bg', '고궁의 가을', 12),
  ('bg_castle', 'bg', '구름 위의 성', 15)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price;
