# 초상화마다 전투 대기 그림 프롬프트 (188장)

`art/portraits/`의 초상화 하나마다 한 줄이다. 게임이 초상화를 고르는 분류(`ui/portrait.ts`)와 같게 나눴다.
구도(머리부터 신발까지)를 맨 앞에 못 박고, 초상화 파일 이름에 남은 생김새 한 줄과 그 직업의 자세·연장, 화풍을 붙였다. 생김새는 편집 칸의 초상화가 맡으므로 글은 짧게 둔다.
이 파일은 `node scripts/gen-battle-prompts.mjs`가 만든다. 초상화가 바뀌면 다시 돌린다.

## 쓰는 법 (미드저니 웹)

1. 한 번만: 입력창 왼쪽 그림 칸에 `art/combat/heroine-idle.png`(여주 대기 그림 한 장)를 **스타일**로 두고, 설정에서 **raw**를 켠다. 숲 거인 그림은 사람을 뽑을 때 넣지 않는다(이끼·돌결이 묻어난다). 지우지 않으면 다음 생성에도 그대로 남는다.
2. 한 줄마다: 그 줄의 **초상화 파일**을 끌어다 **편집** 칸에 두고("영감으로 사용"은 끈다, 앞 사람 초상화는 뺀다), 아래 프롬프트를 그대로 붙여 넣는다. `--iw`·`--ow`는 넣지 않는다.
3. 넷 가운데 하나를 골라 `직업-성별-번호-idle.png`로 받는다 (예: `farmer-m-03-idle.png`). 마음에 드는 게 없으면 같은 줄을 한 번 더 돌린다.
4. 공격·피격은 고른 대기 그림을 편집 칸에 넣고 `midjourney-prompts.md` 2장의 자세 문장으로 뽑는다.


## 영주 (남 1 · 여 0)

**1. 남** · 초상화 `마을 영주 남작.png`

```
full body standing illustration from head to black boots, three-quarter side profile facing right, calm still pose with one hand resting on a sheathed sword at his hip, old bald village lord with crossed scars on the forehead and a long white beard, black robe under a dark plum mantle, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 옛 세대 (남 2 · 여 2)

**2. 여** · 초상화 `옛 세대 (늙은 몸, 몇 장만)/sdf_old_woman_deep_wrinkles_white_hair_in_a_bun_faded_brown_w_7785bd81-96ae-45f7-9b55-cd638d70339d_0.png`

```
full body standing illustration from head to worn leather shoes, three-quarter side profile facing right, old woman deep wrinkles white hair in a bun, slightly bent back, a gnarled walking stick in one hand, faded wool coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**3. 여** · 초상화 `옛 세대 (늙은 몸, 몇 장만)/sdf_old_woman_deep_wrinkles_white_hair_in_a_bun_faded_brown_w_7785bd81-96ae-45f7-9b55-cd638d70339d_3.png`

```
full body standing illustration from head to worn leather shoes, three-quarter side profile facing right, old woman deep wrinkles white hair in a bun, slightly bent back, a gnarled walking stick in one hand, faded wool coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**4. 남** · 초상화 `옛 세대 (늙은 몸, 몇 장만)/sdf_old_man_deep_wrinkles_grey_beard_faded_brown_wool_coat_sh_17589a23-7d99-4cc4-869a-e32ef5b1c669_0.png`

```
full body standing illustration from head to worn leather shoes, three-quarter side profile facing right, old man deep wrinkles grey beard faded brown wool coat, slightly bent back, a gnarled walking stick in one hand, faded wool coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**5. 남** · 초상화 `옛 세대 (늙은 몸, 몇 장만)/sdf_old_man_deep_wrinkles_grey_beard_faded_brown_wool_coat_sh_17589a23-7d99-4cc4-869a-e32ef5b1c669_3.png`

```
full body standing illustration from head to worn leather shoes, three-quarter side profile facing right, old man deep wrinkles grey beard faded brown wool coat, slightly bent back, a gnarled walking stick in one hand, faded wool coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 대장장이 (남 1 · 여 1)

**6. 여** · 초상화 `sdf_beautiful_young_woman_blacksmith_looks_about_20_sculpted__e1d4805d-185f-4882-bc58-bbb5856c5fc1_2.png`

```
full body standing illustration from head to heavy work boots, three-quarter side profile facing right, beautiful young woman blacksmith looks about 20, a heavy forging hammer hanging from one hand, scorched leather apron, muscular forearms, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**7. 남** · 초상화 `sdf_beautiful_young_man_blacksmith_looks_about_20_sculpted_ch_7a05e170-6541-4e41-821c-3a4fb89f8b56_3.png`

```
full body standing illustration from head to heavy work boots, three-quarter side profile facing right, beautiful young man blacksmith looks about 20, a heavy forging hammer hanging from one hand, scorched leather apron, muscular forearms, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 재봉사 (남 1 · 여 2)

**8. 여** · 초상화 `sdf_beautiful_young_woman_village_tailor_looks_about_20_heart_4f9ac618-4880-4d7a-af70-e5b64aedc89d_0.png`

```
full body standing illustration from head to soft cloth shoes, three-quarter side profile facing right, beautiful young woman village tailor looks about 20, large iron shears held open in one hand, measuring tape around the neck, tidy vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**9. 여** · 초상화 `sdf_beautiful_young_woman_village_tailor_looks_about_20_heart_4f9ac618-4880-4d7a-af70-e5b64aedc89d_1.png`

```
full body standing illustration from head to soft cloth shoes, three-quarter side profile facing right, beautiful young woman village tailor looks about 20, large iron shears held open in one hand, measuring tape around the neck, tidy vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**10. 남** · 초상화 `sdf_beautiful_young_man_village_tailor_looks_about_20_heart-s_84d5b970-4fe8-41e8-9649-1371998fd78d_2.png`

```
full body standing illustration from head to soft cloth shoes, three-quarter side profile facing right, beautiful young man village tailor looks about 20, large iron shears held open in one hand, measuring tape around the neck, tidy vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 여관 주인 (남 0 · 여 2)

**11. 여** · 초상화 `sdf_beautiful_young_woman_innkeeper_looks_about_20_warm_olive_1d91f6d8-a04a-4e9c-aced-ad5857872556_0.png`

```
full body standing illustration from head to wooden clogs, three-quarter side profile facing right, beautiful young woman innkeeper looks about 20, a meat cleaver in one hand and a wooden tray in the other, long stained apron, rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**12. 여** · 초상화 `sdf_beautiful_young_woman_innkeeper_looks_about_20_warm_olive_1d91f6d8-a04a-4e9c-aced-ad5857872556_3.png`

```
full body standing illustration from head to wooden clogs, three-quarter side profile facing right, beautiful young woman innkeeper looks about 20, a meat cleaver in one hand and a wooden tray in the other, long stained apron, rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 기사 출신 교사 (남 1 · 여 0)

**13. 남** · 초상화 `sdf_handsome_young_man_knight_turned_schoolteacher_looks_abou_089ac7d6-8670-49d7-b117-6cc3b1156469_2.png`

```
full body standing illustration from head to worn riding boots, three-quarter side profile facing right, handsome young man knight turned schoolteacher, a book in one hand, an old sheathed sword at the hip, plain teacher robe over an old padded gambeson, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 기사 (남 2 · 여 2)

**14. 여** · 초상화 `sdf_handsome_young_woman_knight_looks_about_20_wavy_black_hai_e52f05d3-c513-435d-b40d-0895cab58274_3.png`

```
full body standing illustration from head to armored steel boots, three-quarter side profile facing right, handsome young woman knight looks about 20, longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**15. 여** · 초상화 `sdf_strikingly_beautiful_young_woman_knight_looks_about_20_sh_84df01b8-86d4-4324-a9bf-4d15168b9623_1.png`

```
full body standing illustration from head to armored steel boots, three-quarter side profile facing right, strikingly beautiful young woman knight looks about 20, longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**16. 남** · 초상화 `sdf_handsome_young_man_knight_looks_about_20_wavy_black_hair__d67d4f0e-4a10-4c50-8760-40ff453fff4d_0.png`

```
full body standing illustration from head to armored steel boots, three-quarter side profile facing right, handsome young man knight looks about 20, longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**17. 남** · 초상화 `sdf_strikingly_beautiful_young_man_knight_looks_about_20_shor_98a1ac89-caba-4586-b46b-d35624019725_2.png`

```
full body standing illustration from head to armored steel boots, three-quarter side profile facing right, strikingly beautiful young man knight looks about 20, longsword held point-down in front with both hands on the pommel, battered steel breastplate and slate blue tabard, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 의원 (남 1 · 여 2)

**18. 여** · 초상화 `sdf_handsome_young_woman_village_physician_looks_about_20_ele_1a717696-fbbd-4593-b481-dd8facb07873_0.png`

```
full body standing illustration from head to neat leather boots, three-quarter side profile facing right, handsome young woman village physician looks about 20, rolled bandage in one hand, medicine satchel at the hip, long dark coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**19. 여** · 초상화 `sdf_handsome_young_woman_village_physician_looks_about_20_ele_1a717696-fbbd-4593-b481-dd8facb07873_2.png`

```
full body standing illustration from head to neat leather boots, three-quarter side profile facing right, handsome young woman village physician looks about 20, rolled bandage in one hand, medicine satchel at the hip, long dark coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**20. 남** · 초상화 `sdf_handsome_young_man_village_physician_looks_about_20_elega_2ca705e9-7ba6-4d0e-8fa7-1254765af7de_1.png`

```
full body standing illustration from head to neat leather boots, three-quarter side profile facing right, handsome young man village physician looks about 20, rolled bandage in one hand, medicine satchel at the hip, long dark coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 방앗간 (남 1 · 여 1)

**21. 여** · 초상화 `sdf_handsome_young_woman_miller_looks_about_20_warm_hazel_eye_b0384e60-0b4b-440f-95ad-8a2d0b46dc06_1.png`

```
full body standing illustration from head to heavy wooden clogs, three-quarter side profile facing right, handsome young woman miller looks about 20, a sack of grain slung over one shoulder, flour-dusted work clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**22. 남** · 초상화 `sdf_young_man_miller_looks_about_20_broad_round_face_thick_da_c1c2817f-0f6f-48d4-b155-54cd1f55ad34_1.png`

```
full body standing illustration from head to heavy wooden clogs, three-quarter side profile facing right, young man miller looks about 20 broad round face, a sack of grain slung over one shoulder, flour-dusted work clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 경비병 (남 4 · 여 5)

**23. 여** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_1f09100d-a0a6-4f11-9078-ca6967056c02_0.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**24. 여** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_1f09100d-a0a6-4f11-9078-ca6967056c02_1.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**25. 여** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_1f09100d-a0a6-4f11-9078-ca6967056c02_2.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**26. 여** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_1f09100d-a0a6-4f11-9078-ca6967056c02_3.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**27. 여** · 초상화 `경비병/sdf_young_woman_about_20_years_old_dented_iron_breastplate_ov_a8df4b6a-8ab9-4174-9b20-51c67e07ace6_2.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**28. 남** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_2500946b-d320-430f-98ed-37fdc5f350ae_0.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**29. 남** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_2500946b-d320-430f-98ed-37fdc5f350ae_1.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**30. 남** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_2500946b-d320-430f-98ed-37fdc5f350ae_3.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**31. 남** · 초상화 `경비병/sdf_young_man_about_20_years_old_dented_iron_breastplate_over_87833e61-1f10-4a79-9b8e-cbe076a2fa5e_0.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man about 20 years old dented iron breastplate, short spear held upright, round wooden shield on the other arm, grey padded clothes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 성벽 파수꾼 (남 1 · 여 2)

**32. 여** · 초상화 `궁수,성 벽파수꾼/sdf_young_woman_archer_shaved_head_ochre_quilted_collar_three_177a6372-ef8d-437e-b3aa-01d77ccb1d84_0.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman archer shaved head ochre quilted collar, longbow held at the side, leather bracer, quilted jacket, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**33. 여** · 초상화 `궁수,성 벽파수꾼/sdf_young_woman_archer_shaved_head_ochre_quilted_collar_three_177a6372-ef8d-437e-b3aa-01d77ccb1d84_2.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young woman archer shaved head ochre quilted collar, longbow held at the side, leather bracer, quilted jacket, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**34. 남** · 초상화 `궁수,성 벽파수꾼/sdf_young_man_archer_shaved_head_ochre_quilted_collar_three_w_62289942-2d2d-4540-9a23-3cec6e96cb18_3.png`

```
full body standing illustration from head to plain leather boots, three-quarter side profile facing right, young man archer shaved head ochre quilted collar, longbow held at the side, leather bracer, quilted jacket, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 보온석 관리인 (남 4 · 여 0)

**35. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_orange_e97a90d6-7cce-4f95-9d1a-215c1144ec0c_0.png`

```
full body standing illustration from head to thick-soled work shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, long iron tongs held at the side, heavy fireproof gloves, soot on the cheek, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**36. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_orange_e97a90d6-7cce-4f95-9d1a-215c1144ec0c_1.png`

```
full body standing illustration from head to thick-soled work shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, long iron tongs held at the side, heavy fireproof gloves, soot on the cheek, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**37. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_orange_e97a90d6-7cce-4f95-9d1a-215c1144ec0c_2.png`

```
full body standing illustration from head to thick-soled work shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, long iron tongs held at the side, heavy fireproof gloves, soot on the cheek, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**38. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_orange_e97a90d6-7cce-4f95-9d1a-215c1144ec0c_3.png`

```
full body standing illustration from head to thick-soled work shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, long iron tongs held at the side, heavy fireproof gloves, soot on the cheek, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 교사·징세관 (남 5 · 여 10)

**39. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_oran_6fa93a32-6a5e-4932-8027-f55ce2284e83_2.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**40. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_oran_6fa93a32-6a5e-4932-8027-f55ce2284e83_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**41. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_4eadbdc6-a462-44e1-9844-dd986fc161d7_0.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**42. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_4eadbdc6-a462-44e1-9844-dd986fc161d7_1.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**43. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_4eadbdc6-a462-44e1-9844-dd986fc161d7_2.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**44. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_4eadbdc6-a462-44e1-9844-dd986fc161d7_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**45. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_b118e954-c7c1-40fa-b78e-f3c96afe9046_0.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**46. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_b118e954-c7c1-40fa-b78e-f3c96afe9046_1.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**47. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_b118e954-c7c1-40fa-b78e-f3c96afe9046_2.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**48. 여** · 초상화 `교사·보온석 관리인·징세관/sdf_young_woman_about_20_years_old_calm_experienced_eyes_purp_b118e954-c7c1-40fa-b78e-f3c96afe9046_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young woman about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**49. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_purple_1a269840-1581-4e2a-9424-657269eb739c_1.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**50. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_purple_1a269840-1581-4e2a-9424-657269eb739c_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**51. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_purple_84cb0737-5405-4928-a286-fbcc00209eec_0.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**52. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_purple_84cb0737-5405-4928-a286-fbcc00209eec_1.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**53. 남** · 초상화 `교사·보온석 관리인·징세관/sdf_young_man_about_20_years_old_calm_experienced_eyes_purple_84cb0737-5405-4928-a286-fbcc00209eec_3.png`

```
full body standing illustration from head to polished shoes, three-quarter side profile facing right, young man about 20 years old calm experienced eyes, a ledger held against the chest, long robe or official doublet, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 숲 사냥꾼 (남 3 · 여 3)

**54. 여** · 초상화 `궁수.숲 사냥꾼/sdf_young_woman_archer_chestnut_braid_moss_green_hood_folded__14f6e2e1-da86-4d4b-b300-03530d60ed81_0.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young woman archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**55. 여** · 초상화 `궁수.숲 사냥꾼/sdf_young_woman_archer_chestnut_braid_moss_green_hood_folded__14f6e2e1-da86-4d4b-b300-03530d60ed81_1.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young woman archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**56. 여** · 초상화 `궁수.숲 사냥꾼/sdf_young_woman_archer_chestnut_braid_moss_green_hood_folded__14f6e2e1-da86-4d4b-b300-03530d60ed81_3.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young woman archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**57. 남** · 초상화 `궁수.숲 사냥꾼/sdf_young_man_archer_chestnut_braid_moss_green_hood_folded_ba_4bbbdc64-9b49-497a-adb6-d25d77c38242_0.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young man archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**58. 남** · 초상화 `궁수.숲 사냥꾼/sdf_young_man_archer_chestnut_braid_moss_green_hood_folded_ba_4bbbdc64-9b49-497a-adb6-d25d77c38242_1.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young man archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**59. 남** · 초상화 `궁수.숲 사냥꾼/sdf_young_man_archer_chestnut_braid_moss_green_hood_folded_ba_4bbbdc64-9b49-497a-adb6-d25d77c38242_3.png`

```
full body standing illustration from head to fur-trimmed boots, three-quarter side profile facing right, young man archer chestnut braid moss green hood, curved yew bow held loosely in the left hand, quiver of arrows, quilted vest, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 길잡이 (남 4 · 여 4)

**60. 여** · 초상화 `궁수,길잡이/sdf_young_woman_scout_archer_windburned_cheeks_short_ash_blon_9ddc4446-dd7d-4496-b276-fab5ff085602_0.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young woman scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**61. 여** · 초상화 `궁수,길잡이/sdf_young_woman_scout_archer_windburned_cheeks_short_ash_blon_9ddc4446-dd7d-4496-b276-fab5ff085602_1.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young woman scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**62. 여** · 초상화 `궁수,길잡이/sdf_young_woman_scout_archer_windburned_cheeks_short_ash_blon_9ddc4446-dd7d-4496-b276-fab5ff085602_2.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young woman scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**63. 여** · 초상화 `궁수,길잡이/sdf_young_woman_scout_archer_windburned_cheeks_short_ash_blon_9ddc4446-dd7d-4496-b276-fab5ff085602_3.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young woman scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**64. 남** · 초상화 `궁수,길잡이/sdf_young_man_scout_archer_windburned_cheeks_short_ash_blond__3898eaa2-dff3-46af-9049-6952acabd939_0.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young man scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**65. 남** · 초상화 `궁수,길잡이/sdf_young_man_scout_archer_windburned_cheeks_short_ash_blond__3898eaa2-dff3-46af-9049-6952acabd939_1.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young man scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**66. 남** · 초상화 `궁수,길잡이/sdf_young_man_scout_archer_windburned_cheeks_short_ash_blond__3898eaa2-dff3-46af-9049-6952acabd939_2.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young man scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**67. 남** · 초상화 `궁수,길잡이/sdf_young_man_scout_archer_windburned_cheeks_short_ash_blond__3898eaa2-dff3-46af-9049-6952acabd939_3.png`

```
full body standing illustration from head to soft wrapped boots, three-quarter side profile facing right, young man scout archer windburned cheeks, short recurve bow in hand, arrows over one shoulder, light leather jerkin, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 상인 (남 6 · 여 6)

**68. 여** · 초상화 `상인,행상/sdf_young_woman_about_20_years_old_yellow_wool_doublet_coin_p_406f063b-4782-4132-a180-d56dcc387f3a_1.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young woman about 20 years old yellow wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**69. 여** · 초상화 `상인,행상/sdf_young_woman_about_20_years_old_yellow_wool_doublet_coin_p_406f063b-4782-4132-a180-d56dcc387f3a_2.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young woman about 20 years old yellow wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**70. 여** · 초상화 `상인,행상/sdf_young_woman_about_20_years_old_yellow_wool_doublet_coin_p_406f063b-4782-4132-a180-d56dcc387f3a_3.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young woman about 20 years old yellow wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**71. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_neat_short_dark_brown_hair_p_25829fb4-df9f-4193-9b30-8419b66a57db_0.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old woman olive skin neat short dark brown hair, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**72. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_neat_short_dark_brown_hair_p_25829fb4-df9f-4193-9b30-8419b66a57db_3.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old woman olive skin neat short dark brown hair, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**73. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_neat_short_dark_brown_hair_p_b92f79aa-bfda-4625-9f56-daa54e106bcd_3.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old woman olive skin neat short dark brown hair, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**74. 남** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_faded_red_wool_doublet_coin__a8ff5056-4c04-4e77-8eb0-f2af2cdf4d88_0.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old faded red wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**75. 남** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_faded_red_wool_doublet_coin__a8ff5056-4c04-4e77-8eb0-f2af2cdf4d88_1.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old faded red wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**76. 남** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_faded_red_wool_doublet_coin__a8ff5056-4c04-4e77-8eb0-f2af2cdf4d88_2.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old faded red wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**77. 남** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_faded_red_wool_doublet_coin__a8ff5056-4c04-4e77-8eb0-f2af2cdf4d88_3.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old faded red wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**78. 남** · 초상화 `상인,행상/sdf_young_man_about_20_years_old_yellow_wool_doublet_coin_pou_40b07945-9756-4437-b2ce-eaa1a7c834e8_2.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, young man about 20 years old yellow wool doublet, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**79. 남** · 초상화 `npc/sdf_20-year-old_man_dark_brown_skin_cloth_headscarf_wavy_dark_a1e1c93f-8e75-47ef-b160-a9582d4f02d9_0.png`

```
full body standing illustration from head to buckled shoes, three-quarter side profile facing right, 20-year-old man dark brown skin cloth headscarf, a brass hand scale in one hand, coin pouch on a strap, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 헌터 (남 6 · 여 10)

**80. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_a203cc79-c4a3-479a-929b-1e180e465977_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**81. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_a203cc79-c4a3-479a-929b-1e180e465977_1.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**82. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_a203cc79-c4a3-479a-929b-1e180e465977_2.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**83. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_a203cc79-c4a3-479a-929b-1e180e465977_3.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**84. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_b4d2e027-c6af-422e-9229-f6aded766b99_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**85. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_b4d2e027-c6af-422e-9229-f6aded766b99_1.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**86. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_b4d2e027-c6af-422e-9229-f6aded766b99_2.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**87. 여** · 초상화 `헌터,호위/sdf_young_woman_about_20_years_old_scarred_cheek_worn_red_lea_b4d2e027-c6af-422e-9229-f6aded766b99_3.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young woman about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**88. 여** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_cdbf0b0a-20f6-4a34-b79f-907d793d9319_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**89. 여** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_cdbf0b0a-20f6-4a34-b79f-907d793d9319_2.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**90. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_cb426aa3-0a2d-4dfd-b94e-9a93025baf60_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**91. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_cb426aa3-0a2d-4dfd-b94e-9a93025baf60_1.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**92. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_cb426aa3-0a2d-4dfd-b94e-9a93025baf60_2.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**93. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_d9f22eb3-3e2e-4d76-bcf6-2ca58b54aafb_0.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**94. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_d9f22eb3-3e2e-4d76-bcf6-2ca58b54aafb_1.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**95. 남** · 초상화 `헌터,호위/sdf_young_man_about_20_years_old_scarred_cheek_worn_red_leath_d9f22eb3-3e2e-4d76-bcf6-2ca58b54aafb_2.png`

```
full body standing illustration from head to soft leather boots, three-quarter side profile facing right, young man about 20 years old scarred cheek, a serrated short blade held low, worn leather armor, hooded travel cloak thrown back, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 마법사 · 유물 팔찌 (남 2 · 여 2)

**96. 여** · 초상화 `마법사,유물팔찌/sdf_young_woman_mage_deep_brown_skin_copper_braids_indigo_hoo_f7ad22ca-4655-4da3-a232-20c1590a9a76_0.png`

```
full body standing illustration from head to sandals, three-quarter side profile facing right, young woman mage deep brown skin copper braids, broad engraved relic bracelet on the right wrist, not glowing, layered travel robes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**97. 여** · 초상화 `마법사,유물팔찌/sdf_young_woman_mage_deep_brown_skin_copper_braids_indigo_hoo_f7ad22ca-4655-4da3-a232-20c1590a9a76_1.png`

```
full body standing illustration from head to sandals, three-quarter side profile facing right, young woman mage deep brown skin copper braids, broad engraved relic bracelet on the right wrist, not glowing, layered travel robes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**98. 남** · 초상화 `마법사,유물팔찌/sdf_young_man_mage_deep_brown_skin_copper_braids_indigo_hood__8abe6a9b-577b-4ea7-9655-66ccf1066d5f_0.png`

```
full body standing illustration from head to sandals, three-quarter side profile facing right, young man mage deep brown skin copper braids, broad engraved relic bracelet on the right wrist, not glowing, layered travel robes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**99. 남** · 초상화 `마법사,유물팔찌/sdf_young_man_mage_deep_brown_skin_copper_braids_indigo_hood__8abe6a9b-577b-4ea7-9655-66ccf1066d5f_2.png`

```
full body standing illustration from head to sandals, three-quarter side profile facing right, young man mage deep brown skin copper braids, broad engraved relic bracelet on the right wrist, not glowing, layered travel robes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 마법사 · 유물 지팡이 (남 2 · 여 4)

**100. 여** · 초상화 `마법사,유물지팡이/sdf_young_woman_mage_short_black_curls_crooked_felt_hat_faded_1c4d9836-c340-4d46-9873-b335fa9ba492_1.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young woman mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**101. 여** · 초상화 `마법사,유물지팡이/sdf_young_woman_mage_short_black_curls_crooked_felt_hat_faded_1c4d9836-c340-4d46-9873-b335fa9ba492_2.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young woman mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**102. 여** · 초상화 `마법사,유물지팡이/sdf_young_woman_mage_short_black_curls_crooked_felt_hat_faded_6ea4f2c0-41fc-4b1e-b3b7-b2e46e2f54bb_1.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young woman mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**103. 여** · 초상화 `마법사,유물지팡이/sdf_young_woman_mage_short_black_curls_crooked_felt_hat_faded_6ea4f2c0-41fc-4b1e-b3b7-b2e46e2f54bb_2.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young woman mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**104. 남** · 초상화 `마법사,유물지팡이/sdf_young_man_mage_short_black_curls_crooked_felt_hat_faded_p_7c4421ce-dca9-4fda-be23-c636e2521a3f_0.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young man mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**105. 남** · 초상화 `마법사,유물지팡이/sdf_young_man_mage_short_black_curls_crooked_felt_hat_faded_p_7c4421ce-dca9-4fda-be23-c636e2521a3f_1.png`

```
full body standing illustration from head to soft boots, three-quarter side profile facing right, young man mage short black curls crooked felt hat, a carved relic staff held upright, not glowing, faded mantle over a long tunic, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 마법사 · 냉기 (남 2 · 여 2)

**106. 여** · 초상화 `마법사 · 냉기 변환/sdf_young_woman_frost_mage_sandy_undercut_high_blue_wool_coll_d64446e2-c8f0-4037-ae8f-97f2c9ff0af4_0.png`

```
full body standing illustration from head to long boots, three-quarter side profile facing right, young woman frost mage sandy undercut, one fingertip turned to cloudy ice, not glowing, long coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**107. 여** · 초상화 `마법사 · 냉기 변환/sdf_young_woman_frost_mage_sandy_undercut_high_blue_wool_coll_d64446e2-c8f0-4037-ae8f-97f2c9ff0af4_2.png`

```
full body standing illustration from head to long boots, three-quarter side profile facing right, young woman frost mage sandy undercut, one fingertip turned to cloudy ice, not glowing, long coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**108. 남** · 초상화 `마법사 · 냉기 변환/sdf_young_man_frost_mage_sandy_undercut_high_blue_wool_collar_b35d87da-edce-476c-b110-bd61e132cf1c_1.png`

```
full body standing illustration from head to long boots, three-quarter side profile facing right, young man frost mage sandy undercut, one fingertip turned to cloudy ice, not glowing, long coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**109. 남** · 초상화 `마법사 · 냉기 변환/sdf_young_man_frost_mage_sandy_undercut_high_blue_wool_collar_b35d87da-edce-476c-b110-bd61e132cf1c_2.png`

```
full body standing illustration from head to long boots, three-quarter side profile facing right, young man frost mage sandy undercut, one fingertip turned to cloudy ice, not glowing, long coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 같은 반 친구 (남 12 · 여 14)

**110. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_97209d3f-eb2d-4503-b2f2-66a5fbeb35e0_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**111. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_97209d3f-eb2d-4503-b2f2-66a5fbeb35e0_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**112. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_97209d3f-eb2d-4503-b2f2-66a5fbeb35e0_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**113. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_97209d3f-eb2d-4503-b2f2-66a5fbeb35e0_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**114. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_ec43d765-8e91-44de-b563-e3a455d6b505_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**115. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_ec43d765-8e91-44de-b563-e3a455d6b505_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**116. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_long_str_ec43d765-8e91-44de-b563-e3a455d6b505_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**117. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_3b713ce0-88a4-4419-bcd8-ea210274bc87_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**118. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_3b713ce0-88a4-4419-bcd8-ea210274bc87_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**119. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_9f2a7126-a8a7-48a8-adb6-c950fae9aa58_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**120. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_short_la_9f2a7126-a8a7-48a8-adb6-c950fae9aa58_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**121. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_wavy_sho_d3b11e2b-2d1e-4b10-ba58-6c123a51b49c_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**122. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_wavy_sho_e0211097-4c1d-47d5-a49b-6ee24b6e66ac_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**123. 여** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_woman_19_years_old_delicate_face_wavy_sho_e0211097-4c1d-47d5-a49b-6ee24b6e66ac_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young woman 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**124. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_2742ca86-9619-4975-ab59-816bb6ab90a0_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**125. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_a6978730-7db2-4fed-b7d1-fe9067d9419c_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**126. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_a6978730-7db2-4fed-b7d1-fe9067d9419c_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**127. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_long_strai_a6978730-7db2-4fed-b7d1-fe9067d9419c_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**128. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_short_laye_c6b323b0-0cab-4425-80b8-ce1c5ef2e2e0_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**129. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_short_laye_c6b323b0-0cab-4425-80b8-ce1c5ef2e2e0_3.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**130. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_short_laye_cece1e86-33aa-4a03-a4dd-1a0f988ea67b_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**131. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_710c6d91-388b-418c-bbe2-29b6b04a2848_0.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**132. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_710c6d91-388b-418c-bbe2-29b6b04a2848_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**133. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_710c6d91-388b-418c-bbe2-29b6b04a2848_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**134. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_ee1e9a51-dc8b-402c-9dc6-31c997fc83f2_1.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**135. 남** · 초상화 `미형 캐릭터 (같은 반 친구, 주요 인물)/sdf_beautiful_young_man_19_years_old_delicate_face_wavy_shoul_ee1e9a51-dc8b-402c-9dc6-31c997fc83f2_2.png`

```
full body standing illustration from head to simple shoes, three-quarter side profile facing right, beautiful young man 19 years old delicate face, school satchel on one shoulder, a wooden practice staff held loosely, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 강꾼 (남 11 · 여 13)

**136. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_2df5640a-cacb-4f8a-b2d9-585e82a97a29_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**137. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_2df5640a-cacb-4f8a-b2d9-585e82a97a29_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**138. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_2df5640a-cacb-4f8a-b2d9-585e82a97a29_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**139. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_2df5640a-cacb-4f8a-b2d9-585e82a97a29_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**140. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**141. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**142. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**143. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_581a9ef3-8f98-48ba-96a0-b2d9941bf4b2_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**144. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_656d5f7e-20b8-4de5-be31-965700281bb8_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**145. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_656d5f7e-20b8-4de5-be31-965700281bb8_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**146. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_656d5f7e-20b8-4de5-be31-965700281bb8_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**147. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_a2b367e1-02f8-45a8-a48c-d1e89b27c70e_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**148. 여** · 초상화 `npc/sdf_20-year-old_woman_broad_shoulders_one_forearm_and_hand_tu_a2b367e1-02f8-45a8-a48c-d1e89b27c70e_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old woman broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**149. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_0d222c53-0b6a-48e3-bb08-a7fc96ef85f4_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**150. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_0d222c53-0b6a-48e3-bb08-a7fc96ef85f4_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**151. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_0d222c53-0b6a-48e3-bb08-a7fc96ef85f4_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**152. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_5582a5ec-9306-4542-aa79-822ba7fef9f7_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**153. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_5582a5ec-9306-4542-aa79-822ba7fef9f7_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**154. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_5582a5ec-9306-4542-aa79-822ba7fef9f7_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**155. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_5582a5ec-9306-4542-aa79-822ba7fef9f7_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**156. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_0.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**157. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_1.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**158. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_2.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**159. 남** · 초상화 `npc/sdf_20-year-old_man_broad_shoulders_one_forearm_and_hand_turn_7a0b45b9-8f76-4397-b10c-7a16f5e0d9cc_3.png`

```
full body standing illustration from head to tall wading boots, three-quarter side profile facing right, 20-year-old man broad shoulders, only one forearm and hand turned to rough grey stone, frozen in a cupped scooping shape that cannot grip, the other hand normal flesh, wet grey work coat, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 학자 (남 1 · 여 1)

**160. 여** · 초상화 `npc/sdf_20-year-old_woman_sunburned_skin_messy_sandy_hair_round_g_d3bba67f-ca94-4757-b848-d2e624dc9282_2.png`

```
full body standing illustration from head to cloth shoes, three-quarter side profile facing right, 20-year-old woman sunburned skin messy sandy hair, a book and a quill in hand, satchel full of papers, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**161. 남** · 초상화 `npc/sdf_20-year-old_man_sunburned_skin_messy_sandy_hair_round_gla_bbdf89ed-5ff9-4db2-be91-3f5e2e6b7283_2.png`

```
full body standing illustration from head to cloth shoes, three-quarter side profile facing right, 20-year-old man sunburned skin messy sandy hair, a book and a quill in hand, satchel full of papers, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 흙꾼 (남 2 · 여 2)

**162. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__53aa4ec4-c3cc-426f-b0bd-85f2da412259_3.png`

```
full body standing illustration from head to straw sandals, three-quarter side profile facing right, 20-year-old woman olive skin, a square spade planted in front with both hands on the handle, sweat-stained shirt with rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**163. 여** · 초상화 `npc/sdf_young_woman_about_20_years_old_olive_skin_short_messy_dar_afb9b1c2-51c9-4d2e-8590-4ca2be8a9a42_0.png`

```
full body standing illustration from head to straw sandals, three-quarter side profile facing right, young woman about 20 years old olive skin, a square spade planted in front with both hands on the handle, sweat-stained shirt with rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**164. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_1.png`

```
full body standing illustration from head to straw sandals, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a square spade planted in front with both hands on the handle, sweat-stained shirt with rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**165. 남** · 초상화 `npc/sdf_young_man_about_20_years_old_olive_skin_short_messy_dark__58bc7d13-0d4d-4774-97e5-b738e9d24fe9_1.png`

```
full body standing illustration from head to straw sandals, three-quarter side profile facing right, young man about 20 years old olive skin, a square spade planted in front with both hands on the handle, sweat-stained shirt with rolled sleeves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 운반꾼 (남 2 · 여 2)

**166. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_neat_short_dark_brown_hair_p_b92f79aa-bfda-4625-9f56-daa54e106bcd_2.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, 20-year-old woman olive skin neat short dark brown hair, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**167. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__62ed4a3f-f4bd-4c93-a986-cf800026fbf6_1.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, 20-year-old woman olive skin, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**168. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_neat_short_dark_brown_hair_pla_bcd94e88-be65-4aae-97ed-c5890e146f1a_3.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, 20-year-old man olive skin neat short dark brown hair, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**169. 남** · 초상화 `npc/sdf_young_man_about_20_years_old_olive_skin_short_messy_dark__7922401f-7bef-48d0-8e85-fcfa0fad7e16_3.png`

```
full body standing illustration from head to sturdy short boots, three-quarter side profile facing right, young man about 20 years old olive skin, wooden carrying pole across the shoulders, thick padded leather gloves, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 공방 장인 (남 4 · 여 6)

**170. 여** · 초상화 `npc/sdf_20-year-old_woman_dark_brown_skin_cloth_headscarf_wavy_da_15e79c67-b300-4ca5-a100-492b6ebc0e7c_0.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman dark brown skin cloth headscarf, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**171. 여** · 초상화 `npc/sdf_20-year-old_woman_dark_brown_skin_cloth_headscarf_wavy_da_ae65abe5-edbb-4c09-94db-7054040c351a_3.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman dark brown skin cloth headscarf, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**172. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__53aa4ec4-c3cc-426f-b0bd-85f2da412259_1.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman olive skin, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**173. 여** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_8f9f5501-a006-4dc7-9023-50ffc009baf4_2.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**174. 여** · 초상화 `npc/sdf_20-year-old_woman_pale_skin_tied_back_black_hair_small_sc_8f9f5501-a006-4dc7-9023-50ffc009baf4_3.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old woman pale skin tied back black hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**175. 여** · 초상화 `npc/sdf_young_woman_about_20_years_old_olive_skin_short_messy_dar_58e55043-39e9-4dca-b30e-5ff5c71c74a5_0.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, young woman about 20 years old olive skin, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**176. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_neat_short_dark_brown_hair_pla_0ec967f4-ec14-4658-8a10-155c9937e7c3_3.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man olive skin neat short dark brown hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**177. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_0.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**178. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_3e02dfa3-c106-4fb2-bf6d-f8ef0ab420bc_2.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**179. 남** · 초상화 `npc/sdf_20-year-old_man_pale_skin_tied_back_black_hair_small_scar_b805e5fa-84bc-4dbd-9869-d67bd3823c33_0.png`

```
full body standing illustration from head to work shoes, three-quarter side profile facing right, 20-year-old man pale skin tied back black hair, a wooden mallet in one hand and a chisel in the other, stained workshop apron, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```


## 농부 (남 5 · 여 4)

**180. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__53aa4ec4-c3cc-426f-b0bd-85f2da412259_2.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old woman olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**181. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__62ed4a3f-f4bd-4c93-a986-cf800026fbf6_2.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old woman olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**182. 여** · 초상화 `npc/sdf_20-year-old_woman_olive_skin_short_messy_dark_brown_hair__62ed4a3f-f4bd-4c93-a986-cf800026fbf6_3.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old woman olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**183. 여** · 초상화 `npc/sdf_young_woman_about_20_years_old_olive_skin_short_messy_dar_8a1f5175-e980-448d-b40b-7e5ff6ce2de7_1.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, young woman about 20 years old olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**184. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_af690a91-02b8-43c9-8ede-c9c1fee77c6f_0.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**185. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_af690a91-02b8-43c9-8ede-c9c1fee77c6f_2.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**186. 남** · 초상화 `npc/sdf_20-year-old_man_olive_skin_short_messy_dark_brown_hair_pl_af690a91-02b8-43c9-8ede-c9c1fee77c6f_3.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, 20-year-old man olive skin short messy dark brown hair, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**187. 남** · 초상화 `npc/sdf_young_man_about_20_years_old_olive_skin_short_messy_dark__4257f1f8-bdd5-4694-8cad-1aa46e03c422_2.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, young man about 20 years old olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

**188. 남** · 초상화 `npc/sdf_young_man_about_20_years_old_olive_skin_short_messy_dark__7922401f-7bef-48d0-8e85-fcfa0fad7e16_2.png`

```
full body standing illustration from head to worn cloth shoes, three-quarter side profile facing right, young man about 20 years old olive skin, a long iron hoe resting on one shoulder, rolled-up trousers, relaxed stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art
```

