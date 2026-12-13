# 전투 출연진 공격 그림 프롬프트 (65장)

남은 것 16장: `lord-m-01`, `tailor-f-02`, `knight-f-01`, `forestHunter-m-01`, `scout-f-02`, `scout-f-03`, `scout-f-04`, `scout-m-02`, `scout-m-03`, `merchant-f-03`, `hunter-f-02`, `hunter-f-04`, `hunter-m-01`, `hunter-m-02`, `earthWorker-f-02`, `farmer-m-02`. 받은 줄에는 ✅가 붙는다(남자 주인공 공격 그림은 `art/combat/hero/`에 따로 있다). 🔁는 제 그림이 없어 같은 직업의 닮은 사람 그림을 빌려 쓰는 중이라는 뜻이다(`cast.json`의 `poseFrom`). 제 그림을 받으면 그쪽을 쓴다.

전투 출연진(`src/game/battle/cast.json`) 한 사람마다 한 줄이다. 공격 동작은 게임에서 그 직업이 쓰는 기술(`battle/fighters.ts`)에 맞췄다.
이 파일은 `node scripts/gen-attack-prompts.mjs`가 만든다. 출연진이 늘면 다시 돌린다.
농부처럼 출연진에 아직 없지만 대기 그림을 먼저 뽑아 둔 사람은 맨 끝에 둔다(생성기의 `PENDING`). 편집 칸 경로가 `art/portraits/` 쪽이다.

## 쓰는 법 (미드저니 웹, 대기 그림 뽑을 때와 같은 v9 방식)

1. 한 번만: **스타일** 칸에 `art/combat/heroine-attack.png`(여주 공격 그림 한 장)를 두고, 설정에서 **raw**를 켠다. 대기 그림을 뽑을 때 넣어 둔 여주 대기 그림은 뺀다. 숲 거인 그림은 넣지 않는다.
2. 한 줄마다: 그 사람의 **대기 원본**(`art/combat/idle/` 아래 적힌 파일)을 **편집** 칸에 둔다. "영감으로 사용"은 끄고, 앞 사람 그림은 뺀다. 아래 프롬프트를 그대로 붙여 넣는다. `--iw`·`--ow`는 넣지 않는다.
3. 넷 가운데 하나를 골라 `<id>-attack.png`로 받는다(예: `guard-f-01-attack.png`). 받은 그림은 `art/combat/attack/`에 모은다.
4. 결과가 **왼쪽을 보면 다시 뽑지 말고** 이름 끝에 `_L`을 붙인다(`guard-f-01-attack_L.png`). 오릴 때 뒤집는다. "왼쪽을 봄"이라고 적힌 사람은 대기 원본이 왼쪽을 보고 있어 공격도 왼쪽으로 나오기 쉽다.

## 고를 때

- 대기 그림과 같은 사람인가: 얼굴, 머리, 옷 색, 키(7등신)
- 연장이 화면 밖으로 잘리지 않았는가. 잘리면 같은 줄을 `--ar 11:16` 대신 `--ar 4:5`로 한 번 더 돌린다
- 빛나는 데가 없는가. 유물(팔찌·지팡이)은 쓸 때도 빛나지 않는다(규칙 30). 냉기 마법사는 손톱이 이미 얼음으로 바뀐 뒤 튕기는 순간이라 손이 빛나지 않는다(바뀌는 동안의 빛은 게임이 따로 그린다)
- 강꾼은 돌 팔이 한쪽뿐이고 돌 손이 아무것도 쥐지 않는가(규칙 5·42)
- 발끝까지 나왔는가, 발밑에 그림자·먹물이 없는가


## 주인공 (1장 · 기술 베기)

**1. `hero-m-01`** · 남 · 편집 칸 `idle/주인공.png`

```
full body action illustration from head to simple boots, three-quarter side profile facing right, lunging forward to the right with a long diagonal sword slash, sword arm fully extended, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 영주 (1장 · 기술 베기)

**2. `lord-m-01`** · 남 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_black_boots__4e4f870e-a075-4439-9791-546387cbf447_1.png`

```
full body action illustration from head to black boots, three-quarter side profile facing right, drawing the sword from the hip in one fast horizontal slash to the right, robe and mantle swept by the motion, calm face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 옛 세대 (2장 · 기술 지팡이 휘두르기)

**3. `elder-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_leather_70329caa-0ffb-4620-9936-5de53cde0e99_2.png`

```
full body action illustration from head to worn leather shoes, three-quarter side profile facing right, swinging the gnarled walking stick down toward the right with both hands, bent back, gritted teeth, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**4. `elder-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_leather_49a3bb28-b390-4a5e-979d-87d016a43b1f_2.png`

```
full body action illustration from head to worn leather shoes, three-quarter side profile facing right, swinging the gnarled walking stick down toward the right with both hands, bent back, gritted teeth, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 대장장이 (2장 · 기술 망치 내려치기)

**5. `blacksmith-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_work_b_d47d8e0d-57ae-4c03-b0bb-ca33aea0a2c4_1.png`

```
full body action illustration from head to heavy work boots, three-quarter side profile facing right, swinging the heavy forging hammer down from high overhead toward the right with both hands, whole body twisting into the blow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**6. `blacksmith-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_work_b_891dc900-613e-4bcc-b15f-fa3f4ed8c7a1_0.png`

```
full body action illustration from head to heavy work boots, three-quarter side profile facing right, swinging the heavy forging hammer down from high overhead toward the right with both hands, whole body twisting into the blow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 재봉사 (2장 · 기술 단검 긋기)

**7. `tailor-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_cloth_s_4eb243ea-b123-4f43-ae5b-3b6b04c03183_1.png`

```
full body action illustration from head to soft cloth shoes, three-quarter side profile facing right, slashing forward to the right with a short belt knife held low, other arm back for balance, nervous determined face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**8. `tailor-f-02`** · 여 · 🔁 지금은 `tailor-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_cloth_s_f3d7ebc3-46f1-4bc8-bcb6-06dba761cc1b_1.png`

```
full body action illustration from head to soft cloth shoes, three-quarter side profile facing right, slashing forward to the right with a short belt knife held low, other arm back for balance, nervous determined face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 여관 주인 (2장 · 기술 단검 긋기)

**9. `innkeeper-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_wooden_clogs_1896eb80-c921-4faf-8afd-f8bbb563443e_2.png`

```
full body action illustration from head to wooden clogs, three-quarter side profile facing right, slashing forward to the right with a short kitchen knife, apron flaring, other arm back for balance, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**10. `innkeeper-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_wooden_clogs_2b3d46f1-8128-4b41-85b4-acaa42257527_2.png`

```
full body action illustration from head to wooden clogs, three-quarter side profile facing right, slashing forward to the right with a short kitchen knife, apron flaring, other arm back for balance, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 기사 출신 교사 (1장 · 기술 베기)

**11. `teacherKnight-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_worn_riding__a239866a-d5a6-413f-a2bf-2a60be6d7cfb_2.png`

```
full body action illustration from head to worn riding boots, three-quarter side profile facing right, stepping in with a clean trained sword thrust to the right, robe flaring over the old gambeson, steady eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 기사 (4장 · 기술 베기·내려베기)

**12. `knight-f-01`** · 여 · 왼쪽을 봄 · 🔁 지금은 `knight-f-02` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_002c7d0f-01ee-429f-aa4c-53d786556d0a_2_L.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, swinging the longsword in a huge two-handed diagonal slash toward the right, tabard flaring, armored weight on the front foot, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**13. `knight-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_b93bae98-686e-43e8-8dbd-2eaed118c177_1.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, swinging the longsword in a huge two-handed diagonal slash toward the right, tabard flaring, armored weight on the front foot, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**14. `knight-f-03`** · 여 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_e3199784-2291-4906-8c64-737184feb309_0.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, swinging the longsword in a huge two-handed diagonal slash toward the right, tabard flaring, armored weight on the front foot, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**15. `knight-m-01`** · 남 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_armored_stee_e7d43d9d-51da-45a6-8e5b-e943a0be4afc_0.png`

```
full body action illustration from head to armored steel boots, three-quarter side profile facing right, swinging the longsword in a huge two-handed diagonal slash toward the right, tabard flaring, armored weight on the front foot, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 의원 (2장 · 기술 단검 긋기)

**16. `physician-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_neat_leather_334b5f4c-c39c-443b-9231-b2836db1149e_2.png`

```
full body action illustration from head to neat leather boots, three-quarter side profile facing right, slashing forward to the right with a small sharp knife held low, coat swinging, cold careful face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**17. `physician-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_neat_leather_8955bfb9-cce9-4893-95fc-c00b5c4498ff_1.png`

```
full body action illustration from head to neat leather boots, three-quarter side profile facing right, slashing forward to the right with a small sharp knife held low, coat swinging, cold careful face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 방앗간 (2장 · 기술 방앗간 막대 휘두르기)

**18. `miller-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_wooden_b3de1c0f-e28d-4c08-90e9-1c5eadadcdcd_2.png`

```
full body action illustration from head to heavy wooden clogs, three-quarter side profile facing right, swinging a long heavy wooden mill pole toward the right with both hands like a club, flour dust shaking off the clothes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**19. `miller-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_heavy_wooden_10f3a2d3-5097-4cb5-9bdb-68255f710e50_0.png`

```
full body action illustration from head to heavy wooden clogs, three-quarter side profile facing right, swinging a long heavy wooden mill pole toward the right with both hands like a club, flour dust shaking off the clothes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 경비병 (2장 · 기술 창 찌르기)

**20. `guard-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_plain_leathe_5514de64-8af2-44dc-9714-5945cebbc16d_0.png`

```
full body action illustration from head to plain leather boots, three-quarter side profile facing right, thrusting the short spear straight forward to the right, round wooden shield raised on the other arm, braced stance, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**21. `guard-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_plain_leathe_55c06836-a67f-456a-af99-94e9f3e003a1_0.png`

```
full body action illustration from head to plain leather boots, three-quarter side profile facing right, thrusting the short spear straight forward to the right, round wooden shield raised on the other arm, braced stance, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 보온석 관리인 (2장 · 기술 단검 긋기)

**22. `stoneKeeper-m-01`** · 남 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_thick-soled__8aa7119d-feeb-4f1a-a540-7aafd9515652_2.png`

```
full body action illustration from head to thick-soled work shoes, three-quarter side profile facing right, slashing forward to the right with a short work knife held in a heavy fireproof glove, other arm back, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**23. `stoneKeeper-m-02`** · 남 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_thick-soled__a9463eb2-713c-48c2-890d-03f9c5ea4951_3.png`

```
full body action illustration from head to thick-soled work shoes, three-quarter side profile facing right, slashing forward to the right with a short work knife held in a heavy fireproof glove, other arm back, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 교사·징세관 (2장 · 기술 단검 긋기)

**24. `official-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_polished_sho_e0373102-0828-4516-b93d-895aa770dd2c_0.png`

```
full body action illustration from head to polished shoes, three-quarter side profile facing right, slashing forward to the right with a short knife, awkward untrained stance, other hand clutching the ledger, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**25. `official-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_polished_sho_9a0cb883-688b-473d-b3c3-da40f8236db0_1.png`

```
full body action illustration from head to polished shoes, three-quarter side profile facing right, slashing forward to the right with a short knife, awkward untrained stance, other hand clutching the ledger, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 숲 사냥꾼 (5장 · 기술 활 쏘기)

**26. `forestHunter-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__349fa422-f5a5-4025-b951-8517bd32fd8d_0.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**27. `forestHunter-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__349fa422-f5a5-4025-b951-8517bd32fd8d_1.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**28. `forestHunter-f-03`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__d7c50d5b-f9a0-4cfe-82a2-185df789a5a1_0.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**29. `forestHunter-f-04`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__df292d5e-0bfa-4e1e-9252-e9c5a48d01a4_2.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**30. `forestHunter-m-01`** · 남 · 성별 확인 · 🔁 지금은 `forestHunter-f-02` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__ad973197-66e3-47d1-b078-a3935ccc56b6_3.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 길잡이 (7장 · 기술 활 쏘기)

**31. `scout-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**32. `scout-f-02`** · 여 · 🔁 지금은 `scout-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_2.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**33. `scout-f-03`** · 여 · 🔁 지금은 `scout-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_36b63aec-8aa6-4bca-9d7a-4e90ace7f3ad_3.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**34. `scout-f-04`** · 여 · 🔁 지금은 `scout-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_c1605a9a-f03c-45b9-a77f-333e9598c3e3_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**35. `scout-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_0.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**36. `scout-m-02`** · 남 · 🔁 지금은 `scout-m-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_1.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**37. `scout-m-03`** · 남 · 🔁 지금은 `scout-m-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_wrapped_5cb3a1f7-c906-428e-94de-e24a996c9aed_2.png`

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 상인 (4장 · 기술 단검 긋기)

**38. `merchant-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_22a80d7c-e227-4606-beec-03f5398200b9_1.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, slashing forward to the right with a small ornate knife, untrained stance, coin pouch swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**39. `merchant-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_22a80d7c-e227-4606-beec-03f5398200b9_3.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, slashing forward to the right with a small ornate knife, untrained stance, coin pouch swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**40. `merchant-f-03`** · 여 · 🔁 지금은 `merchant-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_a4ea5394-3614-44cd-bb8d-18f3c91a7c84_0.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, slashing forward to the right with a small ornate knife, untrained stance, coin pouch swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**41. `merchant-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_buckled_shoe_534a8784-02b7-4719-be66-2f399e466ea3_2.png`

```
full body action illustration from head to buckled shoes, three-quarter side profile facing right, slashing forward to the right with a small ornate knife, untrained stance, coin pouch swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 헌터 (7장 · 기술 톱니 칼 베기)

**42. `hunter-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_174f027d-099a-41a8-b999-8a5f1f2c9eea_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**43. `hunter-f-02`** · 여 · 🔁 지금은 `hunter-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_174f027d-099a-41a8-b999-8a5f1f2c9eea_2.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**44. `hunter-f-03`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_677a7625-29bb-4254-b9a3-15c517d3c186_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**45. `hunter-f-04`** · 여 · 🔁 지금은 `hunter-f-03` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_677a7625-29bb-4254-b9a3-15c517d3c186_3.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**46. `hunter-m-01`** · 남 · 성별 확인 · 🔁 지금은 `hunter-m-03` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_962e5555-3b35-482c-92d9-de09cbe337ee_0.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**47. `hunter-m-02`** · 남 · 🔁 지금은 `hunter-m-03` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_baa5f431-41ba-45c4-9b55-da9e45ca2b77_1.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**48. `hunter-m-03`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_leather_baa5f431-41ba-45c4-9b55-da9e45ca2b77_2.png`

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated short blade, cloak whipping behind, hard eyes, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 유물 팔찌 (1장 · 기술 바람통 팔찌)

**49. `braceletMage-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_sandals_thre_47235714-e27c-4f4e-a8eb-6e315e0936a8_2.png`

```
full body action illustration from head to sandals, three-quarter side profile facing right, punching forward to the right with the arm wearing the relic bracelet, a ring of rippling compressed air bursting from the fist, the bracelet does not glow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 유물 지팡이 (2장 · 기술 유물 지팡이)

**50. `wandMage-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_boots_t_e3b44e02-fd18-4232-beba-020d8aa5bb1b_2.png`

```
full body action illustration from head to soft boots, three-quarter side profile facing right, thrusting the carved relic staff forward to the right with both hands, robe blown back by the force, the staff does not glow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**51. `wandMage-m-01`** · 남 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_soft_boots_t_2f64c551-ae15-4220-a17c-80b67f0dcb32_2.png`

```
full body action illustration from head to soft boots, three-quarter side profile facing right, thrusting the carved relic staff forward to the right with both hands, robe blown back by the force, the staff does not glow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 마법사 · 냉기 (2장 · 기술 얼음 손톱)

**52. `frostMage-f-01`** · 여 · 성별 확인 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_long_boots_t_807a9881-39b8-49b9-b8fa-9d16c9c0cfa9_2.png`

```
full body action illustration from head to long boots, three-quarter side profile facing right, flicking a small sharp shard of ice from one fingertip toward the right, arm snapped forward, coat flaring, no glow on the hand, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**53. `frostMage-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_long_boots_t_e6ebffab-97f1-4632-90c6-ef469f48f9d3_0.png`

```
full body action illustration from head to long boots, three-quarter side profile facing right, flicking a small sharp shard of ice from one fingertip toward the right, arm snapped forward, coat flaring, no glow on the hand, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 같은 반 친구 (3장 · 기술 막대 휘두르기)

**54. `youth-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_09f961d6-a786-4356-967b-f46198633aad_0.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, swinging the wooden practice staff toward the right with both hands, clumsy but fierce, satchel swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**55. `youth-f-02`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_0ee11365-1808-4f69-a17a-6192321e5ab4_2.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, swinging the wooden practice staff toward the right with both hands, clumsy but fierce, satchel swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**56. `youth-f-03`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_simple_shoes_13837f23-ff46-4a26-9bc4-3090519e1617_2.png`

```
full body action illustration from head to simple shoes, three-quarter side profile facing right, swinging the wooden practice staff toward the right with both hands, clumsy but fierce, satchel swinging, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 강꾼 (2장 · 기술 돌 팔뚝 내려치기)

**57. `riverWorker-f-01`** · 여 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_tall_wading__964aca88-2dca-449f-b03e-7d2f81ada753_2.png`

```
full body action illustration from head to tall wading boots, three-quarter side profile facing right, swinging the stone forearm down toward the right like a club, the stone hand keeps its fixed cupped shape and holds nothing, the flesh hand empty and pulled back, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**58. `riverWorker-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_tall_wading__f313c7a3-787c-4b5e-b937-b37771cebcb3_3.png`

```
full body action illustration from head to tall wading boots, three-quarter side profile facing right, swinging the stone forearm down toward the right like a club, the stone hand keeps its fixed cupped shape and holds nothing, the flesh hand empty and pulled back, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 흙꾼 (3장 · 기술 삽 내려치기)

**59. `earthWorker-f-01`** · 여 · 왼쪽을 봄 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_7122017a-3366-4668-bf12-664253695e25_0_L.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, swinging the square spade down from overhead toward the right with both hands, sweat flying, whole body in the blow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**60. `earthWorker-f-02`** · 여 · 왼쪽을 봄 · 🔁 지금은 `earthWorker-f-01` 그림을 빌려 씀 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_b238c65a-f57a-4e57-a175-8e8172bbb4b4__L.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, swinging the square spade down from overhead toward the right with both hands, sweat flying, whole body in the blow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**61. `earthWorker-m-01`** · 남 · ✅ 받음 · 편집 칸 `idle/sdf_full_body_standing_illustration_from_head_to_straw_sandal_de0f83e9-9c27-4eb3-968f-f4b8ef34746d_1.png`

```
full body action illustration from head to straw sandals, three-quarter side profile facing right, swinging the square spade down from overhead toward the right with both hands, sweat flying, whole body in the blow, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```


## 농부 (4장 · 기술 괭이 내려찍기 · 출연진에 아직 없음)

**62. `farmer-f-01`** · 여 · ✅ 받음 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_878f6342-4160-466a-9339-584593afaabe_2.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, bringing the long iron hoe down from over the shoulder toward the right with both hands, chopping hard into the ground like breaking stiff soil, rolled-up trousers, back bent into the swing, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**63. `farmer-f-02`** · 여 · ✅ 받음 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_c579bc80-eff2-49b8-b5f0-8f243111e045_2.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, bringing the long iron hoe down from over the shoulder toward the right with both hands, chopping hard into the ground like breaking stiff soil, rolled-up trousers, back bent into the swing, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**64. `farmer-m-01`** · 남 · ✅ 받음 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_42be4c33-998a-4771-89b8-846e8910e25c_0.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, bringing the long iron hoe down from over the shoulder toward the right with both hands, chopping hard into the ground like breaking stiff soil, rolled-up trousers, back bent into the swing, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**65. `farmer-m-02`** · 남 · 편집 칸 `../portraits/농부 idle/sdf_full_body_standing_illustration_from_head_to_worn_cloth_s_42be4c33-998a-4771-89b8-846e8910e25c_1.png`

```
full body action illustration from head to worn cloth shoes, three-quarter side profile facing right, bringing the long iron hoe down from over the shoulder toward the right with both hands, chopping hard into the ground like breaking stiff soil, rolled-up trousers, back bent into the swing, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```
