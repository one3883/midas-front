# 전투 출연진 피격 그림 프롬프트 (64장)

전투에서 맞는 순간 잠깐 보이는 그림이다. 출연진(`src/game/battle/cast.json`)과 농부(생성기의 `PENDING`)마다 한 줄이다.
이 파일은 `node scripts/gen-attack-prompts.mjs`가 공격 프롬프트와 함께 만든다. 남자 주인공 피격 그림은 이미 있어서(`art/combat/hero/hero-m-01-hit.png`) 뺐다.
맞는 자세는 남자 주인공 피격 그림과 같다: 오른쪽에서 크게 맞아 왼쪽 뒤로 휘청이고, 얼굴은 여전히 오른쪽(적)을 본다. 손에 든 것은 놓지 않는다.

## 쓰는 법 (공격 그림 뽑을 때와 같다)

1. 한 번만: **스타일** 칸에 `art/combat/heroine-attack.png`를 두고 **raw**를 켠다.
2. 한 줄마다: 그 사람의 **대기 원본**을 **편집** 칸에 둔다(공격 그림이 아니라 대기 그림. 옷·생김새를 대기 그림에서 가져온다). "영감으로 사용"은 끄고, 앞 사람 그림은 뺀다. 프롬프트를 그대로 붙여 넣는다.
3. 넷 가운데 하나를 골라 `<id>-hit.png`로 받아 `art/combat/attack/`에 둔다(공격 원본과 같은 폴더. 예: `guard-f-01-hit.png`). 왼쪽을 보면 다시 뽑지 말고 이름 끝에 `_L`을 붙인다.
4. `node scripts/build-cast.mjs`를 돌리면 `art/combat/cast-hit/<id>.png`가 생기고, 전투에서 그 사람이 맞을 때 바로 쓰인다(주인공 자리든 2번 칸 동료든).

## 고를 때

- 대기 그림과 같은 사람인가: 얼굴, 머리, 옷 색, 키
- 얼굴이 오른쪽을 보는가(몸은 뒤로 젖혀도 시선은 적 쪽). 등을 보이면 다시 뽑는다
- 피·상처를 그리지 않았는가. 맞는 순간만이고, 다친 정도는 게임이 숫자로 보여 준다
- 빛나는 데가 없는가, 발끝까지 나왔는가, 발밑에 그림자·먹물이 없는가
- 강꾼은 돌 팔이 한쪽뿐이고 돌 손이 아무것도 쥐지 않는가(규칙 5·42)


## 영주 (1장)

**1. `lord-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_black_boots__4e4f870e-a075-4439-9791-546387cbf447_1.png`

```
full body action illustration from head to black boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the sword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 옛 세대 (2장)

**2. `elder-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_leather_70329caa-0ffb-4620-9936-5de53cde0e99_2.png`

```
full body action illustration from head to worn leather shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the gnarled walking stick still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**3. `elder-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_leather_49a3bb28-b390-4a5e-979d-87d016a43b1f_2.png`

```
full body action illustration from head to worn leather shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the gnarled walking stick still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 대장장이 (2장)

**4. `blacksmith-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_work_b_d47d8e0d-57ae-4c03-b0bb-ca33aea0a2c4_1.png`

```
full body action illustration from head to heavy work boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the heavy forging hammer still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**5. `blacksmith-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_work_b_891dc900-613e-4bcc-b15f-fa3f4ed8c7a1_0.png`

```
full body action illustration from head to heavy work boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the heavy forging hammer still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 재봉사 (2장)

**6. `tailor-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_cloth_s_4eb243ea-b123-4f43-ae5b-3b6b04c03183_1.png`

```
full body action illustration from head to soft cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short belt knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**7. `tailor-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_cloth_s_f3d7ebc3-46f1-4bc8-bcb6-06dba761cc1b_1.png`

```
full body action illustration from head to soft cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short belt knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 여관 주인 (2장)

**8. `innkeeper-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_wooden_clogs_1896eb80-c921-4faf-8afd-f8bbb563443e_2.png`

```
full body action illustration from head to wooden clogs, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short kitchen knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**9. `innkeeper-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_wooden_clogs_2b3d46f1-8128-4b41-85b4-acaa42257527_2.png`

```
full body action illustration from head to wooden clogs, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short kitchen knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 기사 출신 교사 (1장)

**10. `teacherKnight-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_riding__a239866a-d5a6-413f-a2bf-2a60be6d7cfb_2.png`

```
full body action illustration from head to worn riding boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the sword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 기사 (4장)

**11. `knight-f-01`** · 여 · 왼쪽을 봄 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_002c7d0f-01ee-429f-aa4c-53d786556d0a_2_L.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the longsword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**12. `knight-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_b93bae98-686e-43e8-8dbd-2eaed118c177_1.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the longsword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**13. `knight-f-03`** · 여 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_e3199784-2291-4906-8c64-737184feb309_0.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the longsword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**14. `knight-m-01`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_e7d43d9d-51da-45a6-8e5b-e943a0be4afc_0.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the longsword still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 의원 (2장)

**15. `physician-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_neat_leather_334b5f4c-c39c-443b-9231-b2836db1149e_2.png`

```
full body action illustration from head to neat leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small sharp knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**16. `physician-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_neat_leather_8955bfb9-cce9-4893-95fc-c00b5c4498ff_1.png`

```
full body action illustration from head to neat leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small sharp knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 방앗간 (2장)

**17. `miller-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_wooden_b3de1c0f-e28d-4c08-90e9-1c5eadadcdcd_2.png`

```
full body action illustration from head to heavy wooden clogs, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long wooden mill pole still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**18. `miller-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_wooden_10f3a2d3-5097-4cb5-9bdb-68255f710e50_0.png`

```
full body action illustration from head to heavy wooden clogs, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long wooden mill pole still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 경비병 (2장)

**19. `guard-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_plain_leathe_5514de64-8af2-44dc-9714-5945cebbc16d_0.png`

```
full body action illustration from head to plain leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short spear, the round wooden shield arm knocked aside still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**20. `guard-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_plain_leathe_55c06836-a67f-456a-af99-94e9f3e003a1_0.png`

```
full body action illustration from head to plain leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short spear, the round wooden shield arm knocked aside still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 보온석 관리인 (2장)

**21. `stoneKeeper-m-01`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_thick-soled__8aa7119d-feeb-4f1a-a540-7aafd9515652_2.png`

```
full body action illustration from head to thick-soled work shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short work knife in the heavy fireproof glove still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**22. `stoneKeeper-m-02`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_thick-soled__a9463eb2-713c-48c2-890d-03f9c5ea4951_3.png`

```
full body action illustration from head to thick-soled work shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short work knife in the heavy fireproof glove still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 교사·징세관 (2장)

**23. `official-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_polished_sho_e0373102-0828-4516-b93d-895aa770dd2c_0.png`

```
full body action illustration from head to polished shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short knife, the ledger clutched to the chest still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**24. `official-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_polished_sho_9a0cb883-688b-473d-b3c3-da40f8236db0_1.png`

```
full body action illustration from head to polished shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short knife, the ledger clutched to the chest still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 숲 사냥꾼 (5장)

**25. `forestHunter-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__349fa422-f5a5-4025-b951-8517bd32fd8d_0.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the curved yew bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**26. `forestHunter-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__349fa422-f5a5-4025-b951-8517bd32fd8d_1.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the curved yew bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**27. `forestHunter-f-03`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__d7c50d5b-f9a0-4cfe-82a2-185df789a5a1_0.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the curved yew bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**28. `forestHunter-f-04`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__df292d5e-0bfa-4e1e-9252-e9c5a48d01a4_2.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the curved yew bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**29. `forestHunter-m-01`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__ad973197-66e3-47d1-b078-a3935ccc56b6_3.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the curved yew bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 길잡이 (7장)

**30. `scout-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**31. `scout-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_2.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**32. `scout-f-03`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_3.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**33. `scout-f-04`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_c1605a9a-f03c-45b9-a77f-333e9598c3e3_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**34. `scout-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**35. `scout-m-02`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_1.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**36. `scout-m-03`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_2.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short recurve bow still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 상인 (4장)

**37. `merchant-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_22a80d7c-e227-4606-beec-03f5398200b9_1.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small ornate knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**38. `merchant-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_22a80d7c-e227-4606-beec-03f5398200b9_3.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small ornate knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**39. `merchant-f-03`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_a4ea5394-3614-44cd-bb8d-18f3c91a7c84_0.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small ornate knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**40. `merchant-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_534a8784-02b7-4719-be66-2f399e466ea3_2.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the small ornate knife still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 헌터 (7장)

**41. `hunter-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_174f027d-099a-41a8-b999-8a5f1f2c9eea_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**42. `hunter-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_174f027d-099a-41a8-b999-8a5f1f2c9eea_2.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**43. `hunter-f-03`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_677a7625-29bb-4254-b9a3-15c517d3c186_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**44. `hunter-f-04`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_677a7625-29bb-4254-b9a3-15c517d3c186_3.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**45. `hunter-m-01`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_962e5555-3b35-482c-92d9-de09cbe337ee_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**46. `hunter-m-02`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_baa5f431-41ba-45c4-9b55-da9e45ca2b77_1.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**47. `hunter-m-03`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_baa5f431-41ba-45c4-9b55-da9e45ca2b77_2.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the serrated short blade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 유물 팔찌 (1장)

**48. `braceletMage-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_sandals_thre_47235714-e27c-4f4e-a8eb-6e315e0936a8_2.png`

```
full body action illustration from head to sandals, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the arm wearing the relic bracelet flung out to the side, the bracelet does not glow, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 유물 지팡이 (2장)

**49. `wandMage-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_boots_t_e3b44e02-fd18-4232-beba-020d8aa5bb1b_2.png`

```
full body action illustration from head to soft boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the carved relic staff still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**50. `wandMage-m-01`** · 남 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_boots_t_2f64c551-ae15-4220-a17c-80b67f0dcb32_2.png`

```
full body action illustration from head to soft boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the carved relic staff still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 냉기 (2장)

**51. `frostMage-f-01`** · 여 · 성별 확인 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_long_boots_t_807a9881-39b8-49b9-b8fa-9d16c9c0cfa9_2.png`

```
full body action illustration from head to long boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, both hands empty and flung up, no glow on the hands, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**52. `frostMage-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_long_boots_t_e6ebffab-97f1-4632-90c6-ef469f48f9d3_0.png`

```
full body action illustration from head to long boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, both hands empty and flung up, no glow on the hands, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 같은 반 친구 (3장)

**53. `youth-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_09f961d6-a786-4356-967b-f46198633aad_0.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the wooden practice staff still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**54. `youth-f-02`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_0ee11365-1808-4f69-a17a-6192321e5ab4_2.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the wooden practice staff still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**55. `youth-f-03`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_13837f23-ff46-4a26-9bc4-3090519e1617_2.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the wooden practice staff still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 강꾼 (2장)

**56. `riverWorker-f-01`** · 여 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_tall_wading__964aca88-2dca-449f-b03e-7d2f81ada753_2.png`

```
full body action illustration from head to tall wading boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the stone forearm flung out to the side, the stone hand keeps its fixed cupped shape and holds nothing, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**57. `riverWorker-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_tall_wading__f313c7a3-787c-4b5e-b937-b37771cebcb3_3.png`

```
full body action illustration from head to tall wading boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the stone forearm flung out to the side, the stone hand keeps its fixed cupped shape and holds nothing, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 흙꾼 (3장)

**58. `earthWorker-f-01`** · 여 · 왼쪽을 봄 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_7122017a-3366-4668-bf12-664253695e25_0_L.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the square spade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**59. `earthWorker-f-02`** · 여 · 왼쪽을 봄 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_b238c65a-f57a-4e57-a175-8e8172bbb4b4__L.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the square spade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**60. `earthWorker-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_de0f83e9-9c27-4eb3-968f-f4b8ef34746d_1.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the square spade still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 농부 (4장)

**61. `farmer-f-01`** · 여 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_878f6342-4160-466a-9339-584593afaabe_2.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long iron hoe still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**62. `farmer-f-02`** · 여 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_c579bc80-eff2-49b8-b5f0-8f243111e045_2.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long iron hoe still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**63. `farmer-m-01`** · 남 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_42be4c33-998a-4771-89b8-846e8910e25c_0.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long iron hoe still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**64. `farmer-m-02`** · 남 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_42be4c33-998a-4771-89b8-846e8910e25c_1.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the long iron hoe still gripped but swung wide, the free hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```
