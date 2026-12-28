# 토벌대 네 사람의 전투 그림

이 파일은 `node scripts/gen-party-prompts.mjs`가 만든다. 손으로 고치지 말고 스크립트를 고친다.

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 그림과 초상화 주소가 글 끝에 있으므로 스타일 칸과 편집 칸은 비워 둔다. 그림이 안 들어가면 그 초상화를 편집 칸에 끌어 넣고 글에서 `--edit 주소`만 지운다.
2. **1번 한 장만 먼저 돌려 본다.** 도트 그림이나 청록 배경이 따라오면 같은 상자를 다시 돌린다.
3. 고른 대기 그림은 미드저니가 준 이름을 지우지 말고 앞에 적힌 말만 붙여 `art/combat/idle/`에 넣는다. 스크립트를 다시 돌리면 5~8번 공격 상자가 나온다.
4. 공격 그림은 `art/combat/attack/`에 이름 앞에 적힌 말을 붙여 넣는다. 왼쪽을 보고 나오면 다시 뽑지 말고 이름 끝에 `_L`을 붙인다.

## 고를 때

- 오른쪽을 보는가. 발끝과 무기가 잘리지 않았는가. 발밑에 그림자가 없는가
- 옆 마을 사람 그림과 키와 먹선이 어울리는가. 머리가 크면 버린다
- 대기·공격·피격 그림에 빛나는 데가 없는가

## 대기 그림 (4장)

**1. 메이브** → 받은 이름 앞에 `폭발-`

```text
full body standing illustration from head to boots, three-quarter side profile facing right, take only the face, hair and clothes from the image and redraw the whole person in ink, adult body proportions, seven heads tall, petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder, planting the staff upright on the ground with one hand, the other hand holding the edge of her cloak, chin raised, overconfident closed-mouth grin, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, magic circle, sparks, dust, particles, magic effects, extra arms, second staff --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/23bd4ef4-cebe-4969-9753-7179f5117d56/0_2.png --v 8.2
```

**2. 다프네** → 받은 이름 앞에 `견습-`

```text
full body standing illustration from head to boots, three-quarter side profile facing right, take only the face, hair and clothes from the image and redraw the whole person in ink, adult body proportions, seven heads tall, tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, armored skirt plates, armored steel boots, a large plain greatsword, standing tall in front like a wall, greatsword held low in both hands with the tip near the ground, feet planted wide, calm dignified face, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/4dfebcda-871d-4090-b88e-aea182e191aa/0_0.png --v 8.2
```

**3. 아리아** → 받은 이름 앞에 `물-`

```text
full body standing illustration from head to boots, three-quarter side profile facing right, take only the face, hair and clothes from the image and redraw the whole person in ink, adult body proportions, seven heads tall, cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, a staff with a pink flower bud tip, standing proudly with one hand on her hip and the staff held upright in the other, proud closed-mouth smile, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, blue light --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/1c527a51-f950-45c6-8999-7192cf347c2e/0_0.png --v 8.2
```

**4. 카스퍼** → 받은 이름 앞에 `꾀-`

```text
full body standing illustration from head to boots, three-quarter side profile facing right, take only the face, hair and clothes from the image and redraw the whole person in ink, adult body proportions, seven heads tall, ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, a short plain sword, a bow across his back, standing slightly hunched and wary, short sword held low in one hand, the other hand hidden behind his back, dry sly half smile, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/9a557219-e73a-4402-8ab1-94f1e9326f9e/0_0.png --v 8.2
```

## 공격 그림 (4장)

**5. 메이브** → 받은 이름 앞에 `폭발공격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder, swinging the long wooden staff like a club with both hands in a clumsy full-body whack toward the right, the heavy orb end of the staff leading the blow, stepping hard onto the front foot, cloak and hat brim swinging behind her with the motion, gritted teeth, fierce open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, magic circle, sparks, dust, particles, magic effects, extra arms, second staff --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/521df09b-a3e3-4bf9-841d-29422308f090/0_3.png --v 8.2
```

**6. 다프네** → 받은 이름 앞에 `견습공격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, armored skirt plates, armored steel boots, a large plain greatsword, swinging the greatsword in a huge stiff two-handed diagonal slash toward the right, slightly off balance, armored weight on the front foot, ponytail whipping behind her, fierce open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/0849d15b-6d11-4785-8024-e8c76f3843e1/0_3.png --v 8.2
```

**7. 아리아** → 받은 이름 앞에 `물공격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, a staff with a pink flower bud tip, sweeping the staff toward the right, a wide splash of clear plain water flying from the staff to the right, long hair swinging behind her, confident open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, blue light --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/e2c6a461-3d21-4877-ba1c-9b1b9f4e4bc6/0_1.png --v 8.2
```

**8. 카스퍼** → 받은 이름 앞에 `꾀공격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, a short plain sword, a bow across his back, darting in low to the right with a quick one-handed sword thrust, the other hand flinging a handful of sand toward the right, green cloak trailing behind him, focused open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7e866e75-e0d2-4122-9924-daad4fae113f/0_3.png --v 8.2
```

## 피격 그림 (4장)

공격 그림과 같은 폴더에 앞에 적힌 말을 붙여 넣는다.

**9. 메이브** → 받은 이름 앞에 `폭발피격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, her two-handed grip on the staff slipping, one hand still clutching it and the other flung up, wizard hat knocked askew but still on her head, the small black cat clinging to her shoulder with its claws, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, magic circle, sparks, dust, particles, magic effects, extra arms, second staff, blood, wounds, attacker --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/521df09b-a3e3-4bf9-841d-29422308f090/0_3.png --v 8.2
```

**10. 다프네** → 받은 이름 앞에 `견습피격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, armored skirt plates, armored steel boots, a large plain greatsword, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the greatsword still gripped in one hand but swung wide, the other armored forearm raised to guard, ponytail whipping forward, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword, blood, wounds, attacker --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/0849d15b-6d11-4785-8024-e8c76f3843e1/0_3.png --v 8.2
```

**11. 아리아** → 받은 이름 앞에 `물피격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, a staff with a pink flower bud tip, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut, hair and clothes thrown back by the impact, off balance on one foot, the staff still gripped in one hand but swung wide, the free hand flung up, mouth open in a yelp, sash and long hair thrown back, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, blue light, blood, wounds, attacker --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/e2c6a461-3d21-4877-ba1c-9b1b9f4e4bc6/0_1.png --v 8.2
```

**12. 카스퍼** → 받은 이름 앞에 `꾀피격-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, a short plain sword, a bow across his back, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, hair and clothes thrown back by the impact, off balance on one foot, the short sword still gripped in one hand but swung wide, the free hand flung up, bow still on his back, green cloak thrown back, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, extra arms, second sword, blood, wounds, attacker --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7e866e75-e0d2-4122-9924-daad4fae113f/0_3.png --v 8.2
```

## 기술 그림 (7장)

공격 그림과 같은 폴더에 앞에 적힌 말을 붙여 넣는다. 빛은 몸을 바꾸는 기술이라 난다. 19번만 배경까지 있는 장면이라 오리지 않고 전투 칸을 가득 채운다.

**13. 카스퍼 · 활쏘기** → 받은 이름 앞에 `꾀활-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, standing in a steady side-on archer stance, a plain wooden longbow raised toward the right and drawn to full bow, bowstring pulled back to his cheek, one plain arrow nocked and pointing right, one eye narrowed along the arrow, cool focused face, short sword sheathed at his belt, green cloak swept back, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, glow, second bow, extra arrows in hand, extra arms, broken bowstring --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7e866e75-e0d2-4122-9924-daad4fae113f/0_3.png --v 8.2
```

**14. 카스퍼 · 기력 끌어올리기** → 받은 이름 앞에 `꾀기력-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, dark trousers, brown leather boots, a bow across his back, boosting his own strength, feet planted wide, one clenched fist held up in front of his chest, the back of that fist coated in pale yellow-green translucent wax that shines from within and melts into rising light, thin streaks of pale green light spiraling up around his whole body, hair and green cloak lifted by the upward draft, short sword sheathed at his belt, sharp confident half smile, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, magic circle, fire, extra arms --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/7e866e75-e0d2-4122-9924-daad4fae113f/0_3.png --v 8.2
```

**15. 다프네 · 단단해져서 막기** → 받은 이름 앞에 `견습막기-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, armored skirt plates, armored steel boots, a large plain greatsword, bracing in a low immovable guard, the greatsword held flat and sideways in front of her as a shield, one hand on the grip and the other palm pressed against the flat of the blade, the skin of her cheek, neck and jaw hardened into dark hammered iron with a dull metal sheen, thin orange light glowing along the edges where skin turns to iron, a burst of small sparks where an unseen blow lands on the blade from the right, thrilled flushed grin with clenched teeth, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, second sword, shield, helmet, attacker --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/0849d15b-6d11-4785-8024-e8c76f3843e1/0_3.png --v 8.2
```

**16. 아리아 · 부채 물놀이 회복** → 받은 이름 앞에 `물회복-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, performing a graceful festival fan dance, standing on one leg with the other knee raised, both arms spread wide, an open white and blue folding fan in each hand, a tall arching fountain of clear sparkling water springing from the top of each fan, soft pale blue light inside the water, ribbons of water curving around her and a fine mist of shining droplets falling, a few pink flower petals drifting in the spray, long hair and pink sash swirling, delighted proud smile, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, staff, magic circle, extra arms, third fan --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/e2c6a461-3d21-4877-ba1c-9b1b9f4e4bc6/0_1.png --v 8.2
```

**17. 아리아 · 빛나는 주먹** → 받은 이름 앞에 `물주먹-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a knee-length skirt, a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, tall blue boots, lunging far forward to the right with a huge full-body straight punch, the leading fist wrapped in a blinding white and blue flash of light with swirling water trailing back along her arm, sharp rays bursting from the knuckles to the right, the other fist pulled back at her hip, front knee deeply bent, back leg stretched out, long hair and pink sash streaming behind her, shouting with a fierce determined face, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, staff, weapon, magic circle, extra arms, boxing gloves --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/e2c6a461-3d21-4877-ba1c-9b1b9f4e4bc6/0_1.png --v 8.2
```

**18. 메이브 · 빛가루 모으기** → 받은 이름 앞에 `폭발모으기-`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair, clothes and weapon, petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder, gathering all her power, feet planted wide, the staff raised high and slanted toward the right in one hand, the other hand spread open in front of her, her fingers and sleeve edges dissolving into countless burning grains of crimson and gold light, the grains spiraling up around her body and packing into one small blinding sphere at the tip of the staff, cloak and hair whipped upward by the rising wind, hat brim bent back, crimson eyes shining, wild overjoyed grin, dynamic action pose, the whole body and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, magic circle, runes, extra arms, second staff --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/521df09b-a3e3-4bf9-841d-29422308f090/0_3.png --v 8.2
```

**19. 메이브 · 한 방 장면** → 받은 이름 앞에 `폭발장면-`

```text
epic ultra wide side view battle illustration, on the far left the same person as in the image with the same face, hair, clothes and weapon, petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a knee-length red dress, black choker, dark stockings, brown leather boots, long wooden staff with a dull red orb, small black cat on her shoulder, seen full body from the side facing right, thrusting her staff toward the right with one arm, leaning hard into the wind, cloak and hair torn back to the left, mouth wide open in a triumphant shout, her face lit white and crimson by the blast, on the right two thirds of the picture one colossal explosion of crimson, orange and white-gold light erupting from the ground, a blinding white core, a towering pillar of fire splitting dark clouds into a ring, a shockwave ring tearing up earth and rocks, countless burning grains of light raining down, a few small black monster silhouettes swallowed by the light, dark autumn wasteland, heavy black ink outlines, gritty dark fantasy anime art style, deep black shadows, strong contrast --no pixel art, text, chibi, frame, border, magic circle, runes, mushroom cloud, extra arms, second staff, white background --ar 21:9 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/521df09b-a3e3-4bf9-841d-29422308f090/0_3.png --v 8.2
```
