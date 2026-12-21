-- gogo?gogo! v392 레고식 새 아바타 상품 (선생님 12/21 "지금 올려줘 · 상점도 다시 열자")
-- 헤어 11 (짧은 머리 2·단발 무료) · 상의 흰 티 + 10 · 하의 청바지 + 8. 두 번 실행해도 괜찮음 (있으면 이름·가격·부위만 맞춤)
-- 옛 아바타 상품(피부·모자·얼굴·신발·등·옛 옷)은 지우지 않음 — 사이트 상점에서만 숨김 (12/4 v277 에 모두 환불)
insert into public.shop_items (id, slot, name, price) values
  ('h_short', 'hair', '짧은 머리 (검정)', 0),
  ('h_short_brown', 'hair', '짧은 머리 (갈색)', 0),
  ('h_bob', 'hair', '단발', 0),
  ('h_ponytail', 'hair', '포니테일', 10),
  ('h_curly', 'hair', '뽀글머리', 10),
  ('h_bun', 'hair', '똥머리', 10),
  ('h_spiky', 'hair', '뾰족머리', 12),
  ('h_topknot', 'hair', '상투', 12),
  ('h_twin', 'hair', '양갈래', 12),
  ('h_twotone', 'hair', '투톤 머리', 15),
  ('h_mohawk', 'hair', '모히칸', 15),
  ('t_basic', 'top', '흰 티 (기본)', 0),
  ('tl_hoodie', 'top', '보라 후드티', 10),
  ('tl_stripe', 'top', '줄무늬 긴팔티', 10),
  ('tl_track', 'top', '체육복 상의', 10),
  ('tl_blazer', 'top', '교복 재킷', 15),
  ('tl_padding', 'top', '패딩 점퍼', 15),
  ('tl_hanbok', 'top', '한복 저고리', 20),
  ('tl_doctor', 'top', '의사 가운', 20),
  ('tl_chef', 'top', '요리사 옷', 20),
  ('tl_robe', 'top', '마법사 로브', 30),
  ('tl_armor', 'top', '기사 갑옷', 30),
  ('b_jeans', 'bottom', '청바지 (기본)', 0),
  ('bl_shorts', 'bottom', '반바지', 8),
  ('bl_track', 'bottom', '체육복 바지', 8),
  ('bl_school', 'bottom', '교복 바지', 10),
  ('bl_schskirt', 'bottom', '교복 치마', 10),
  ('bl_cargo', 'bottom', '카고 바지', 10),
  ('bl_denim', 'bottom', '청치마', 10),
  ('bl_redskirt', 'bottom', '빨강 주름치마', 12),
  ('bl_hanbokp', 'bottom', '한복 바지', 15)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, price = excluded.price;

select slot, count(*) as n, sum(price) as total from public.shop_items where id in ('h_short', 'h_short_brown', 'h_bob', 'h_ponytail', 'h_curly', 'h_bun', 'h_spiky', 'h_topknot', 'h_twin', 'h_twotone', 'h_mohawk', 't_basic', 'tl_hoodie', 'tl_stripe', 'tl_track', 'tl_blazer', 'tl_padding', 'tl_hanbok', 'tl_doctor', 'tl_chef', 'tl_robe', 'tl_armor', 'b_jeans', 'bl_shorts', 'bl_track', 'bl_school', 'bl_schskirt', 'bl_cargo', 'bl_denim', 'bl_redskirt', 'bl_hanbokp') group by slot order by slot;
