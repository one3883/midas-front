# 다음에 뽑을 그림 (2026-12-26) · 붙여 넣으면 참고 그림까지 들어가는 프롬프트

이 문서의 20장 말고 두 묶음이 더 있다. 셋 다 붙여 넣는 방식이 같다.

| 묶음 | 장수 | 문서 |
| --- | --- | --- |
| 미카·뒤틀린 자·도적·장면 (급한 순서) | 20 | 이 문서 |
| 초상화와 싸울 때 모습이 다른 사람들 | 36 | [prompts-portrait-match.md](prompts-portrait-match.md) (A 묶음 12장부터) |
| 마을 사람들의 맞는 모습 | 45 | [prompts-hit.md](prompts-hit.md) |

## 쓰는 법

1. 상자 하나를 통째로 복사해 미드저니에 붙여 넣는다. 스타일 칸과 편집 칸은 **비워 둔다**. 글 끝의 `--sref 주소`가 스타일 그림, `--edit 주소`가 고칠 그림이다.
2. **처음에는 1번 한 장만 돌려 본다.** 지금까지 받은 그림에 적힌 설정과 같은 형식이지만, 웹 입력칸이 붙여 넣은 `--edit`을 그대로 받는지는 확인하지 못했다. 엉뚱한 사람이 나오거나 오류가 나면 `--edit` 뒤의 주소를 새 탭에서 열어 그 그림을 편집 칸에 끌어 넣고, 글에서 `--edit 주소`만 지운다.
3. 넷 가운데 하나를 골라 적힌 이름으로 받아 적힌 폴더에 둔다. 사람이 왼쪽을 보고 나오면 다시 뽑지 말고 이름 끝에 `_L`을 붙인다.

주소는 내 미드저니 작업 번호로 만들었다(`cdn.midjourney.com/<작업 번호>/0_<몇째>.png`). 배경을 지우기 전의 흰 배경 원본이다.

## 모두 확인할 것

- 참고 그림과 같은 사람인가. 발끝과 무기가 잘리지 않았는가. 발밑에 그림자가 없는가
- 하늘빛 분사가 불꽃처럼 보이면 다시 뽑는다(불이 아니라 점토다)
- 미카는 오른팔만 돌 팔이고 왼팔은 사람 팔이다

## 1. 미카 (새 오른팔) · 7장

지금 기술 그림은 모두 옛 기계 같은 팔에 막대를 들고 있다. 깨어난 그림(`hero-m-01-awake.png`)의 돌 팔로 맞춘다. 받을 곳은 `art/combat/hero/src/`. 앞의 세 장은 지금 파일과 이름이 같아 갈아 끼우면 된다.

**1. 분사 돌진** → `hero-m-01-jetdash.png` · 몸이 오른쪽으로 날고 분사는 왼쪽 뒤로 나간다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, shooting forward to the right just above the ground, body stretched low and long, the stone arm swept back behind him, a violent jet of sky-blue clay spray bursting backward to the left from the palm, hair and clothes torn back by the speed, fierce open eyes, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, plates burst open around a white and sky-blue core, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, fire, flames, orange light, staff, sword, extra arms --ar 5:4 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**2. 분사 내려치기** → `hero-m-01-jetslam.png` · 돌 주먹이 오른쪽 땅에 닿고 분사는 팔꿈치에서 위로 나간다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, leaping in and smashing the huge stone fist down into the ground at the right, a violent jet of sky-blue clay spray bursting upward from the elbow to drive the blow down, cracked earth and stone chips bursting around the fist, fierce open eyes, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, plates burst open around a white and sky-blue core, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, fire, flames, orange light, staff, sword, extra arms --ar 1:1 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**3. 분사 휘두르기 (앞의 둘을 한 번에 친다)** → `hero-m-01-jetshot.png` · 팔이 옆으로 크게 돈다. 손바닥에서 앞으로 쏘는 그림이면 다시 뽑는다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, sweeping the huge stone arm in a wide horizontal arc to the right with claws spread, whole body twisting into the swing, a jet of sky-blue clay spray from the elbow leaving one curved trail behind the arm, fierce open eyes, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, plates burst open around a white and sky-blue core, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, fire, flames, orange light, staff, sword, extra arms --ar 5:4 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**4. 잠든 팔로 서기** → `hero-m-01-idle.png` · 팔에 빛이 없고 막대도 없다. 이 그림이 평소 모습이라 가장 꼼꼼히 고른다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, standing still and wary, feet planted, the stone arm hanging heavy at his side, eyes open looking to the right, mouth closed, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, all plates closed tight like calm armor, no light and no lightning anywhere, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow, lightning, staff, sword, extra arms --ar 11:16 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**5. 점토로 옭아매기** → `hero-m-01-bind.png` · 점토 줄기가 밧줄처럼 뻗는다. 빛나지 않는다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, thrusting the stone arm forward to the right with claws open, thick ropes of wet dark grey clay shooting from the palm and curling at the far end as if to wrap around an enemy, braced on the front foot, focused eyes, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, all plates closed tight like calm armor, no light and no lightning anywhere, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow, lightning, staff, sword, extra arms --ar 5:4 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**6. 점토 뿜기** → `hero-m-01-spew.png` · 줄기가 아니라 넓게 흩어지는 진흙 덩이

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, swinging the open stone palm to the right and spraying a wide fan of wet dark grey clay lumps and splatter forward, leaning back against the force, gritted teeth, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, all plates closed tight like calm armor, no light and no lightning anywhere, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow, lightning, staff, sword, extra arms --ar 5:4 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**7. 맞는 모습** → `hero-m-01-hit.png` · 얼굴은 오른쪽을 본다. 피와 상처가 없다

```
full body action illustration from head to worn canvas shoes, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the heavy stone arm dragged behind him, the left hand flung up, same young man with messy black hair, dark torn t-shirt, rolled dark trousers and worn canvas satchel, his right arm is the same huge monstrous stone limb as in the image, cracked dark slate-grey stone plates over exposed red muscle and cords, big stone claws, all plates closed tight like calm armor, no light and no lightning anywhere, his left arm is a normal human arm with an empty hand, he holds no weapon and no staff, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow, lightning, staff, sword, extra arms --ar 11:16 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

## 2. 뒤틀린 자 공격 · 4장

지금은 선 그림 그대로 돌진한다. **왼쪽**을 본다. 받을 곳은 `art/combat/twisted/src/`.

**8. 현무암** → `basalt-attack.png` · 두 팔이 왼쪽으로 뻗는다

```
2D RPG combat enemy sprite, the exact same creature as in the image, same face, armor, colors and clothes, changed only to an attack pose, lunging to the left and tearing downward with both long basalt claw arms, jaws clenched, back leg fully extended, three-quarter side profile facing left, full body from head to feet, nothing cropped, isolated on a pure solid white background, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration --no pixel art, ground shadow, motion blur, text, extra limbs, second character --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/ed0f11bc-f53f-4840-ac87-b2c71aa1560c/0_1.png --v 8.2
```

**9. 점토** → `clay-attack.png` · 촉수가 한꺼번에 왼쪽으로 간다

```
2D RPG combat enemy sprite, the exact same creature as in the image, same face, armor, colors and clothes, changed only to an attack pose, throwing the right arm forward to the left, all black clay tendrils whipping out together toward the left like lashes, clothes blown back, three-quarter side profile facing left, full body from head to feet, nothing cropped, isolated on a pure solid white background, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration --no pixel art, ground shadow, motion blur, text, extra limbs, second character --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/38df88b3-e4af-4a30-aa9e-700ceadee3f5/0_3.png --v 8.2
```

**10. 수정** → `crystal-attack.png` · 수정 조각이 왼쪽으로 날아간다

```
2D RPG combat enemy sprite, the exact same creature as in the image, same face, armor, colors and clothes, changed only to an attack pose, flinging one arm forward to the left and shooting a spread of jagged green crystal shards from the forearm to the left, hair and torn skirt blown back, three-quarter side profile facing left, full body from head to feet, nothing cropped, isolated on a pure solid white background, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration --no pixel art, ground shadow, motion blur, text, extra limbs, second character --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/ef2e71e6-8eee-4878-8c40-d5bdf17af770/0_3.png --v 8.2
```

**11. 강철** → `steel-attack.png` · 칼날 둘이 화면 밖으로 잘리지 않았는지 본다

```
2D RPG combat enemy sprite, the exact same creature as in the image, same face, armor, colors and clothes, changed only to an attack pose, stepping in to the left with a wide crossing slash of both long forearm blades, body low and twisted, waistcloth whipping behind, three-quarter side profile facing left, full body from head to feet, nothing cropped, isolated on a pure solid white background, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration --no pixel art, ground shadow, motion blur, text, extra limbs, second character --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/468cd135-e685-43b2-a1bb-e2b0c5898f40/0_1.png --v 8.2
```

## 3. 곁에서 싸우는 두 사람의 맞는 모습 · 2장

선 그림과 공격 그림은 있다. 받을 곳은 `art/combat/hero/src/`.

**12. 샤를로트 (클라라의 반 친구)** → `classmate-hit.png` · 칼은 칼집에 있거나 손에 하나만 있다

```
full body action illustration from head to knee-high boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, same young woman with very long dark navy hair, white hooded cloak and white coat with navy trim, one hand still on the sword hilt at her hip, the other hand flung up, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow --ar 11:16 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://s.mj.run/_szD6LsqEug --v 8.2
```

**13. 클라라** → `clara-hit.png` · 분홍 머리의 짙은 회색 리본 둘과 붉은 숄

```
full body action illustration from head to brown leather boots, three-quarter side profile facing right, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, same young woman with short messy pink hair in two small bunches with dark grey ribbons, red shawl, white linen top, slate blue skirt, black leggings, the short sword still gripped but swung wide, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow --ar 11:16 --raw --sref https://s.mj.run/57jgUb6zuvk --edit https://s.mj.run/6bcRAuzOs3A --v 8.2
```

## 4. 도적 공격 · 2장

세 도적 가운데 둘은 공격할 때 다른 사람 그림으로 바뀐다. 받을 곳은 `art/combat/attack/`, 그다음 `node scripts/build-cast.mjs`.

**14. 활 든 도적** → `scout-m-02-attack.png` · 밝은 머리와 붉은 머리띠

```
full body action illustration from head to soft wrapped boots, three-quarter side profile facing right, shooting the short recurve bow to the right at full draw, leaning forward on the front foot, arrow nocked, mean grin, same young man with pale hair and red headband, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow --ar 11:16 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/5cb3a1f7-c906-428e-94de-e24a996c9aed/0_1.png --v 8.2
```

**15. 톱니 칼 도적** → `hunter-m-01-attack.png` · 붉은 머리, 칼은 한 자루

```
full body action illustration from head to soft leather boots, three-quarter side profile facing right, slashing low and fast to the right with the serrated blade, cloak whipping behind, hard eyes, same young man with red hair and studded leather armor, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, ground shadow, motion blur, glow --ar 11:16 --raw --sref https://s.mj.run/_gxSDzAdQD8 --edit https://cdn.midjourney.com/962e5555-3b35-482c-92d9-de09cbe337ee/0_0.png --v 8.2
```

## 5. 클라라가 되찾는 장면 · 5장

계절마다 한 번 나오는 장면과 엔딩이다. 지금은 글만 나온다(엔딩은 아직 코드도 없다). 받을 곳은 `art/story/src/`. 머리끈은 손목에 하나다.

**16. 봄 · 머리끈을 알아본다** → `restore-spring.png` · 팔이 머리끈을 보고, 미카가 그 팔을 본다

```
Dark fantasy comic book illustration. Quiet spring morning inside a small poor cottage. The same 19 year old man as in the image, messy black hair, dark torn t-shirt, sits on the edge of a bed. his right arm is the same oversized limb of dark slate grey stone plates and red sinew, now calm with its plates closed, a dark grey hair ribbon tied at its wrist. The arm has risen by itself and bends its wrist toward the light as if studying the ribbon; one stone claw gently touches the ribbon. He watches it in silence. Pale morning light from one small window. Medium close shot. Bottom edge in solid black shadow. Thick uneven ink outlines, flat cel colors, two or three hard edged tones, large black shadows, hatching, muted dirty palette. --no text, gradient, airbrush, photo, 3d render, robot, machine, blood, cute, chibi, extra limbs, white background --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk https://s.mj.run/IW5zJvxwylw --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**17. 여름 · 하늘빛** → `restore-summer.png` · 하늘빛은 갑옷 틈에만 있다

```
Dark fantasy comic book illustration. Wide summer sky over a small farm field inside a medieval town wall. The same 19 year old man as in the image, messy black hair, dark torn t-shirt, stands in the field. his right arm is the same oversized limb of dark slate grey stone plates and red sinew, now calm with its plates closed, a dark grey hair ribbon tied at its wrist. The arm reaches up by itself toward the bright sky with open claws, and the clear sky-blue light falls into the gaps between its plates. He looks up along the arm. Low angle shot, the sky blue is the only bright color. Bottom edge in solid black shadow. Thick uneven ink outlines, flat cel colors, two or three hard edged tones, large black shadows, hatching, muted dirty palette. --no text, gradient, airbrush, photo, 3d render, robot, machine, blood, cute, chibi, extra limbs, white background --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk https://s.mj.run/IW5zJvxwylw --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**18. 가을 · 심판 날의 소리** → `restore-autumn.png` · 학생들은 멀리 검은 윤곽으로만

```
Dark fantasy comic book illustration. Autumn afternoon in a medieval walled town, dry leaves blowing. The same 19 year old man as in the image, messy black hair, dark torn t-shirt, stands alone in a stone alley in the foreground. his right arm is the same oversized limb of dark slate grey stone plates and red sinew, now calm with its plates closed, a dark grey hair ribbon tied at its wrist; the arm trembles and its claws hold the hem of his shirt like a frightened child. Far behind, a crowd of students waits before a stone school as small dark silhouettes. Medium shot, lonely mood, muted orange and grey. Bottom edge in solid black shadow. Thick uneven ink outlines, flat cel colors, two or three hard edged tones, large black shadows, hatching, muted dirty palette. --no text, gradient, airbrush, photo, 3d render, robot, machine, blood, cute, chibi, extra limbs, white background --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk https://s.mj.run/IW5zJvxwylw --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**19. 겨울 · 제 이름** → `restore-winter.png` · 사람 얼굴이 팔에 생기면 다시 뽑는다

```
Dark fantasy comic book illustration. Winter night outside a small thatched cottage, snow falling. The same 19 year old man as in the image, messy black hair, dark torn t-shirt, sits on the doorstep. his right arm is the same oversized limb of dark slate grey stone plates and red sinew, now calm with its plates closed, a dark grey hair ribbon tied at its wrist. He holds the stone hand in his bare left hand, his forehead almost touching it, listening. One warm lamp light from the half open door behind them, blue snow all around. Medium close shot, silent and tender. Bottom edge in solid black shadow. Thick uneven ink outlines, flat cel colors, two or three hard edged tones, large black shadows, hatching, muted dirty palette. --no text, gradient, airbrush, photo, 3d render, robot, machine, blood, cute, chibi, extra limbs, white background --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk https://s.mj.run/IW5zJvxwylw --edit https://cdn.midjourney.com/4b600625-bd4f-4fd8-8756-edb4938e5c86/0_2.png --v 8.2
```

**20. 엔딩 · 사람으로 돌아온다** → `restore-human.png` · 클라라는 미카를 처음 보는 눈이고, 미카의 오른쪽 소매는 비었다

```
Dark fantasy comic book illustration. Winter dawn inside a small poor cottage. The same young woman as in the image, short messy pink hair in two small bunches with dark grey ribbons, sits on the floor wrapped in a grey wool blanket up to her shoulders, awake, looking at the young man with calm puzzled eyes as if seeing a stranger. Facing her kneels a 19 year old man with messy black hair and a dark torn t-shirt, his right sleeve empty and hanging flat, his left hand stopped halfway toward her. Broken dark grey stone plates lie scattered between them. Pale gold light from the open door. Medium shot, quiet and bittersweet. Bottom edge in solid black shadow. Thick uneven ink outlines, flat cel colors, two or three hard edged tones, large black shadows, hatching, muted dirty palette. --no text, gradient, airbrush, photo, 3d render, robot, machine, blood, cute, chibi, extra limbs, white background --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk https://s.mj.run/IW5zJvxwylw --edit https://s.mj.run/6bcRAuzOs3A --v 8.2
```

## 그림을 받은 뒤 코드에서 이을 것

- 바로 되는 것: 미카의 기술 셋·서기·맞기(배경을 지워 같은 이름으로 갈아 끼움), 도적 공격(`build-cast.mjs`)
- `battle-dd/art.ts`에 이어야 하는 것: 옭아매기·뿜기(`SKILL_ART`), 뒤틀린 자 공격(`attackUrl`), 미카 말고 다른 사람의 맞는 그림(`hitUrl`)
- 장면 그림: webp로 줄여 `ui/storyArt.ts`에 더하고 `prologue/restore.ts`의 장면에 붙인다
