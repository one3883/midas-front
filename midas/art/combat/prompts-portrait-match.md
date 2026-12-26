# 초상화와 전투 그림 맞추기 (36장)

대화창 초상화와 싸울 때 모습이 다른 사람들의 대기 그림이다. 이 파일은 `node scripts/gen-battle-prompts.mjs`가 만든다(목록은 그 안의 `MISMATCH`). 비슷하게 생긴 초상화는 한 장을 함께 쓴다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 초상화와 스타일 그림의 주소가 글 끝에 있으므로 스타일·편집 칸은 비워 둔다. 그림이 안 들어가면 적힌 초상화를 편집 칸에 끌어 넣고 글에서 `--edit 주소`만 지운다.
2. 고른 그림은 **이름을 바꾸지 말고** `art/combat/idle/`에 넣는다. 이름 속 번호로 공격·맞는 모습 프롬프트에 그 그림 주소가 저절로 들어간다.
3. 받은 사람을 `src/game/battle/cast.json`에 더하고 `node scripts/gen-attack-prompts.mjs`를 돌리면 그 사람의 공격·맞는 모습 프롬프트가 나온다(운반꾼·공방 장인은 그 생성기의 `JOB`에도 한 줄 더한다).
4. 지금 게임은 초상화와 전투 그림을 따로 고른다(`ui/portrait.ts`, `battle/cast.ts castFor`). 그림을 다 받아도 둘을 짝짓는 코드가 있어야 맞는다.

## A. 그 직업의 남자 그림이 없어 **여자 그림으로 싸우는** 사람 (12장)

가장 급하다. 남학생이 가장 많다.

**1. 같은 반 친구 남 · 긴 갈색 머리** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_2742ca86-9619-4975-ab59-816bb6ab90a0_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/2742ca86-9619-4975-ab59-816bb6ab90a0/0_0.png --v 8.2
```

**2. 같은 반 친구 남 · 긴 검은 머리** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_a6978730-7db2-4fed-b7d1-fe9067d9419c_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a6978730-7db2-4fed-b7d1-fe9067d9419c/0_2.png --v 8.2
```

**3. 같은 반 친구 남 · 옅은 갈색 곱슬** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_short_laye_c6b323b0-0cab-4425-80b8-ce1c5ef2e2e0_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/c6b323b0-0cab-4425-80b8-ce1c5ef2e2e0/0_2.png --v 8.2
```

**4. 같은 반 친구 남 · 짧은 검은 머리** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_short_laye_cece1e86-33aa-4a03-a4dd-1a0f988ea67b_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cece1e86-33aa-4a03-a4dd-1a0f988ea67b/0_2.png --v 8.2
```

**5. 같은 반 친구 남 · 검은 곱슬, 두건** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_710c6d91-388b-418c-bbe2-29b6b04a2848_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/710c6d91-388b-418c-bbe2-29b6b04a2848/0_1.png --v 8.2
```

**6. 같은 반 친구 남 · 흰 곱슬** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_ee1e9a51-dc8b-402c-9dc6-31c997fc83f2_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/ee1e9a51-dc8b-402c-9dc6-31c997fc83f2/0_2.png --v 8.2
```

**7. 경비병 남 · 묶은 갈색 머리** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_2500946b-d320-430f-98ed-37fdc5f350ae_1.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/2500946b-d320-430f-98ed-37fdc5f350ae/0_1.png --v 8.2
```

**8. 경비병 남 · 검은 바가지 머리** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_87833e61-1f10-4a79-9b8e-cbe076a2fa5e_0.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/87833e61-1f10-4a79-9b8e-cbe076a2fa5e/0_0.png --v 8.2
```

**9. 성벽 파수꾼 남 · 민머리 활잡이** · 초상화 `궁수,성 벽파수꾼/sdf_young_man_archer_shaved_head_ochre_quilted_collar_three_w_62289942-2d2d-4540-9a23-3cec6e96cb18_3.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man archer shaved head ochre quilted collar, longbow held at the side, leather bracer, quilted jacket, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/62289942-2d2d-4540-9a23-3cec6e96cb18/0_3.png --v 8.2
```

**10. 의원 남 · 긴 갈색 머리** · 초상화 `sdf_handsome_young_man_village_physician_looks_about_20_elega_2ca705e9-7ba6-4d0e-8fa7-1254765af7de_1.png`

```
full body standing illustration from head to neat leather boots, three-quarter side profile facing right, handsome young man village physician looks about 20, rolled bandage in one hand, medicine satchel at the hip, long dark coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/2ca705e9-7ba6-4d0e-8fa7-1254765af7de/0_1.png --v 8.2
```

**11. 재봉사 남 · 회색빛 곱슬** · 초상화 `sdf_beautiful_young_man_village_tailor_looks_about_20_heart-s_84d5b970-4fe8-41e8-9649-1371998fd78d_2.png`

```
full body standing illustration from head to soft cloth shoes, three-quarter side profile facing right, beautiful young man village tailor looks about 20, large iron shears held open in one hand, measuring tape around the neck, tidy vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/84d5b970-4fe8-41e8-9649-1371998fd78d/0_2.png --v 8.2
```

**12. 마법사 · 유물 팔찌 남 · 땋은 붉은 머리** · 초상화 `마법사,유물팔찌/sdf_young_man_mage_deep_brown_skin_copper_braids_indigo_hood__8abe6a9b-577b-4ea7-9655-66ccf1066d5f_2.png`

```
full body standing illustration from head to sandals, three-quarter side profile facing right, young man mage deep brown skin copper braids, broad engraved relic bracelet on the right wrist, not glowing, layered travel robes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/8abe6a9b-577b-4ea7-9655-66ccf1066d5f/0_2.png --v 8.2
```

## B. 그 직업의 그림이 없어 **다른 직업 그림으로 싸우는** 사람 (5장)

운반꾼은 활 든 길잡이, 목수는 대장장이 그림으로 나온다.

**13. 운반꾼 남 · 짧은 갈색 머리** · 초상화 `npc/sdf_young_man_about_20_years_old_olive_skin_short_messy_dark__7922401f-7bef-48d0-8e85-fcfa0fad7e16_3.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, young man about 20 years old olive skin, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7922401f-7bef-48d0-8e85-fcfa0fad7e16/0_3.png --v 8.2
```

**14. 운반꾼 여 · 갈색 단발** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__62ed4a3f-f4bd-4c93-a986-cf800026fbf6_1.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, 20-year-old woman olive skin, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/62ed4a3f-f4bd-4c93-a986-cf800026fbf6/0_1.png --v 8.2
```

**15. 공방 장인 남 · 갈색 바가지 머리** · 초상화 `npc/sdf_20-year-old_man_olive_skin_neat_short_dark_brown_hair_pla_0ec967f4-ec14-4658-8a10-155c9937e7c3_3.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man olive skin neat short dark brown hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/0ec967f4-ec14-4658-8a10-155c9937e7c3/0_3.png --v 8.2
```

**16. 공방 장인 남 · 묶은 검은 머리, 흉터** · 초상화 `npc/sdf_20-year-old_man_pale_skin_tied_back_black_hair_small_scar_b805e5fa-84bc-4dbd-9869-d67bd3823c33_0.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man pale skin tied back black hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/b805e5fa-84bc-4dbd-9869-d67bd3823c33/0_0.png --v 8.2
```

**17. 공방 장인 여 · 묶은 검은 머리, 흉터** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_8f9f5501-a006-4dc7-9023-50ffc009baf4_2.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/8f9f5501-a006-4dc7-9023-50ffc009baf4/0_2.png --v 8.2
```

## C. 직업과 성별은 맞지만 **머리 모양이나 머리색이 다른** 사람 (19장)

**18. 상인 남 · 머릿수건** · 초상화 `npc/sdf_20-year-old_man_dark_brown_skin_cloth_headscarf_wavy_dark_a1e1c93f-8e75-47ef-b160-a9582d4f02d9_0.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old man dark brown skin cloth headscarf, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a1e1c93f-8e75-47ef-b160-a9582d4f02d9/0_0.png --v 8.2
```

**19. 상인 여 · 짧은 갈색 머리** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_neat_short_dark_brown_hair_p_25829fb4-df9f-4193-9b30-8419b66a57db_0.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old woman olive skin neat short dark brown hair, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/25829fb4-df9f-4193-9b30-8419b66a57db/0_0.png --v 8.2
```

**20. 기사 남 · 은빛 머리** · 초상화 `sdf_strikingly_beautiful_young_man_knight_looks_about_20_shor_98a1ac89-caba-4586-b46b-d35624019725_2.png`

```
full body standing illustration from head to armored steel boots, three-quarter side profile facing right, strikingly beautiful young man knight looks about 20, longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/98a1ac89-caba-4586-b46b-d35624019725/0_2.png --v 8.2
```

**21. 상인 남 · 주황 곱슬** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_yellow_wool_doublet_coin_pou_40b07945-9756-4437-b2ce-eaa1a7c834e8_2.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old yellow wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/40b07945-9756-4437-b2ce-eaa1a7c834e8/0_2.png --v 8.2
```

**22. 경비병 여 · 갈색 단발** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_a8df4b6a-8ab9-4174-9b20-51c67e07ace6_2.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a8df4b6a-8ab9-4174-9b20-51c67e07ace6/0_2.png --v 8.2
```

**23. 성벽 파수꾼 여 · 민머리 활잡이** · 초상화 `궁수,성 벽파수꾼/sdf_young_woman_archer_shaved_head_ochre_quilted_collar_three_177a6372-ef8d-437e-b3aa-01d77ccb1d84_2.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman archer shaved head ochre quilted collar, longbow held at the side, leather bracer, quilted jacket, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/177a6372-ef8d-437e-b3aa-01d77ccb1d84/0_2.png --v 8.2
```

**24. 헌터 여 · 묶은 검은 머리, 흰 셔츠** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_cdbf0b0a-20f6-4a34-b79f-907d793d9319_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cdbf0b0a-20f6-4a34-b79f-907d793d9319/0_0.png --v 8.2
```

**25. 헌터 여 · 붉은 두건** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_a203cc79-c4a3-479a-929b-1e180e465977_1.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a203cc79-c4a3-479a-929b-1e180e465977/0_1.png --v 8.2
```

**26. 교사·징세관 여 · 검은 단발, 주황 조끼** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_oran_6fa93a32-6a5e-4932-8027-f55ce2284e83_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/6fa93a32-6a5e-4932-8027-f55ce2284e83/0_3.png --v 8.2
```

**27. 교사·징세관 여 · 갈색 단발** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_4eadbdc6-a462-44e1-9844-dd986fc161d7_2.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/4eadbdc6-a462-44e1-9844-dd986fc161d7/0_2.png --v 8.2
```

**28. 같은 반 친구 여 · 긴 남색 머리, 흰 두건** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_ec43d765-8e91-44de-b563-e3a455d6b505_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/ec43d765-8e91-44de-b563-e3a455d6b505/0_2.png --v 8.2
```

**29. 같은 반 친구 여 · 흰 머리, 짙은 피부, 두건** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_3b713ce0-88a4-4419-bcd8-ea210274bc87_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/3b713ce0-88a4-4419-bcd8-ea210274bc87/0_0.png --v 8.2
```

**30. 같은 반 친구 여 · 검은 단발** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_9f2a7126-a8a7-48a8-adb6-c950fae9aa58_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/9f2a7126-a8a7-48a8-adb6-c950fae9aa58/0_0.png --v 8.2
```

**31. 강꾼 여 · 짧게 민 검은 머리** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/581a9ef3-8f98-48ba-96a0-b2d9941bf4b2/0_1.png --v 8.2
```

**32. 강꾼 여 · 짧게 민 밝은 머리** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_656d5f7e-20b8-4de5-be31-965700281bb8_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/656d5f7e-20b8-4de5-be31-965700281bb8/0_2.png --v 8.2
```

**33. 강꾼 여 · 검은 단발** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_a2b367e1-02f8-45a8-a48c-d1e89b27c70e_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a2b367e1-02f8-45a8-a48c-d1e89b27c70e/0_3.png --v 8.2
```

**34. 강꾼 남 · 짧게 민 검은 머리** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_0d222c53-0b6a-48e3-bb08-a7fc96ef85f4_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/0d222c53-0b6a-48e3-bb08-a7fc96ef85f4/0_2.png --v 8.2
```

**35. 강꾼 남 · 검은 앞머리** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc/0_0.png --v 8.2
```

**36. 옛 세대 남 · 넘긴 회색 머리** · 초상화 `옛 세대 (늙은 몸, 몇 장만)/sdf_old_man_deep_wrinkles_grey_beard_faded_brown_wool_coat_sh_17589a23-7d99-4cc4-869a-e32ef5b1c669_3.png`

```
full body standing illustration from head to worn leather shoes, three-quarter side profile facing right, old man deep wrinkles grey beard faded brown wool coat, slightly bent back, a gnarled walking stick in one hand, faded wool coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/17589a23-7d99-4cc4-869a-e32ef5b1c669/0_3.png --v 8.2
```
