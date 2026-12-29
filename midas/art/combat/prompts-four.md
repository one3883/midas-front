# 라그나·올리버·샤를로트·주인공 그림

이 파일은 `node scripts/gen-four-prompts.mjs`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 그림 주소가 글 끝에 있으므로 스타일 칸과 편집 칸은 비워 둔다.
2. **초상화 1·2번을 먼저 고른다.** 받은 이름은 지우지 말고 앞에 적힌 말만 붙여 적힌 폴더에 넣는다.
3. 스크립트를 다시 돌리면 라그나와 올리버의 대기 상자에 고른 초상화가 들어간다. 대기 그림까지 넣고 또 돌리면 공격·기술·피격 상자에 그 대기 그림이 들어가 같은 사람으로 나온다. 지금 상자를 그대로 돌려도 되지만 얼굴이 조금씩 다를 수 있다. 라그나는 대기 그림을 골랐고 그 주소가 상자마다 들어 있다. 모두 왼쪽을 보게 뽑고, 게임에 넣을 때 뒤집는다.
   **라그나는 제미나이 상자를 먼저 쓴다(2026-12-29).** 괄호에 적힌 그림을 그 순서로 첨부하고 상자를 붙인다. 대기 그림은 `art/combat/idle/`의 `cc84c3ba…_3.png`, 내려찍기 그림은 사용자가 고른 팔 빛의 기준이다. 자세는 좋은데 팔 빛만 틀렸으면 3번으로 고친다. 상자마다 새 대화에서 돌린다.
4. 샤를로트와 주인공은 게임에 있는 대기 그림이 이미 들어 있어 아무 때나 뽑는다. 역분사 돌진은 있는 그림(`hero-m-01-jetdash.png`)을 쓴다. 샤를로트의 피격은 [prompts-next.md](prompts-next.md) 12번에 있다.

## 고를 때

- 오른쪽을 보는가(왼쪽이면 이름 끝에 `_L`. 라그나는 모두 왼쪽이 맞다). 발끝과 무기가 잘리지 않았는가. 발밑에 그림자가 없는가
- 라그나의 칼은 한 자루이고 키만큼 큰가. 몸이 부풀어 오르지 않았는가. 공격과 기술은 두 팔 모두 팔꿈치 아래가 하얗게 빛나고 칼은 빛나지 않는가. 배경이 회색인가(빛이 없는 피격만 흰 배경이다. 흰 배경이면 배경을 지울 때 하얀 팔까지 지워진다)
- 올리버는 금발이고, 막기 그림에서만 빛나는가
- 주인공은 오른팔만 괴물 팔이고 왼팔은 사람 팔인가. 푸른 분사가 불꽃처럼 보이면 버린다

## 초상화 (2장, 먼저 고른다)

**1. 라그나** → 받은 이름 앞에 `라그나-` · `art/portraits/src/new/`

```text
dangerous disreputable young drifter, back-alley brawler and gambler, looks about 20, wild unkempt jagged black hair falling unevenly around his face, low angry eyebrows, sharp narrow wolfish dark eyes with small pupils and tired dark circles underneath, gaunt cheeks, hard angular jaw, sun-browned skin, thick neck, heavy broad shoulders, torn sleeveless dark charcoal shirt hanging open at the collar, worn brown leather harness across the chest, the wrapped grip and the huge wide dark iron blade of a colossal greatsword rising behind his shoulder, chin tilted up, looking down at the viewer with cold contempt, one corner of the closed mouth pulled into a crooked sneer, coarse chunky pixels, clean sharp half-lidded matching anime eyes glaring at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, beard, wrinkles, scar, armor, second sword, friendly smile, innocent face, neat hair, round eyes --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**2. 올리버** → 받은 이름 앞에 `올리버-` · `art/portraits/src/new/`

```text
handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders, simple worn brown leather armor over a dark high-collared shirt, calm serious expression, relaxed closed mouth, head and shoulders centered and level, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, beard, wrinkles, helmet, metal collar, golden armor, cape, weapon, hands, smile, long hair, feminine face, childish face --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

## 라그나 · 제미나이 (그림을 첨부해서 쓴다)

**3. 있는 그림의 두 팔만 빛나게 고치기 (그 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나…-` · `art/combat/attack/`

```text
Edit the first attached image. Change only his forearms and hands so that they look like the glowing arms in the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible.

Keep everything else in the first image exactly as it is: the pose, face, hair, clothes, body proportions, sword, line art, framing and picture shape. The sword does not glow. Make the background one flat, even, medium grey color with no shadow.
```

**4. 내려찍기 다시 뽑기 (대기 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나공격-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the first attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the first image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: copy only the look of the glowing arms from the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible. The pose may stay close to the second image, but the hands and the sword must be corrected as described below.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the first image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: leaping through the air to the left and bringing the greatsword down in front of him. Both glowing hands grip the dark handle, one behind the other, both arms stretched forward to the left. The blade continues from his hands down and to the left. The end of the handle with the cloth strip is just behind his rear hand, not behind his head. Both feet are off the ground, the front knee is bent and the back leg is stretched long behind him to the right. Hair and torn shirt blow back to the right. Cold, focused eyes, closed mouth.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached images.
Background: one flat, even, medium grey color. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: landscape 5:4.
```

**5. 맨 뒤 꿰뚫기 (대기 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나꿰뚫기-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the first attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the first image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: copy only the look of the glowing arms from the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible. Do not copy the pose of the second image.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the first image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: a long two-handed thrust to the left. Both glowing hands grip the dark handle in front of his chest, one hand behind the other, both arms stretched forward. The blade points straight to the left, level with the ground. His front knee is deeply bent, his back leg is stretched out straight behind him to the right with the toes pushing off. Hair and torn shirt blow back to the right. Cold, fierce eyes, closed mouth.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached images.
Background: one flat, even, medium grey color. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: wide 16:9.
```

**6. 받아치기 (대기 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나받아치기-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the first attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the first image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: copy only the look of the glowing arms from the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible. Do not copy the pose of the second image.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the first image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: the end of a fierce rising slash. He has just swung the greatsword from low on the right up to the left. Both glowing hands grip the dark handle at the height of his forehead, elbows slightly bent, face visible under his arms. The blade points up and to the left. His hips and shoulders are twisted, his front foot is planted and his back heel is lifted. A contemptuous sneer with closed mouth.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached images.
Background: one flat, even, medium grey color. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: square 1:1.
```

**7. 밀치기 (대기 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나밀치기-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the first attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the first image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: copy only the look of the glowing arms from the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible. Do not copy the pose of the second image.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the first image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: a brutal shoulder charge to the left at full sprint. His whole body leans forward. His leading arm is bent in front of his chest like a ram, the glowing forearm upright and the fist clenched. His other arm reaches back to the right, its glowing hand gripping the dark handle, and the greatsword trails behind him to the right with the blade just above ground level. One foot pushes off, the other knee drives forward. He glares ahead from under his hair.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached images.
Background: one flat, even, medium grey color. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: wide 16:9.
```

**8. 호통치기 (대기 그림 + 내려찍기 그림)** → 받은 이름 앞에 `라그나호통-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the first attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the first image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: copy only the look of the glowing arms from the second attached image: both of his forearms and hands, from just below the elbow to the fingertips, are solid pure white light: flat white inside with no drawn lines and no bandages, a thin black outline, and a soft warm pale-gold halo spreading a little into the air around them. The white fades into normal skin just below each elbow. Both arms are equally bright and both are clearly visible. Do not copy the pose of the second image.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the first image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: roaring to the left with his mouth wide open. He stands with his legs planted far apart and his upper body thrust forward. His leading arm is held out in front of him, bent at the elbow, the glowing fist clenched hard. His other glowing hand grips the dark handle beside his shoulder, and the flat of the greatsword rests on that shoulder with the blade pointing up and back to the right. Hair and torn shirt blow back to the right.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached images.
Background: one flat, even, medium grey color. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: square 1:1.
```

**9. 피격 · 빛 없음 (대기 그림만)** → 받은 이름 앞에 `라그나피격-` · `art/combat/attack/`

```text
Draw a new full-body fighting pose of the man in the attached image.

Person: keep exactly the same face, messy black hair, torn dark sleeveless shirt, brown leather chest harness, belt, dark trousers and heavy boots as in the image. Keep his body proportions too: seven heads tall, lean and muscular, slim waist, long legs, normal head size. He wears no headband and no loose straps.
Light: nothing glows. His forearms are wrapped in bandages as in the image.
Sword: exactly one colossal dark battered iron greatsword, as long as he is tall and as wide as his chest, the same sword as in the image: a blunt square tip, a thick iron collar where the blade begins, and a long thin dark wrapped handle with a strip of pale cloth tied at its end. Blade, collar and handle form one straight line. He holds it only by the handle, never by the blade. The sword does not glow.

Pose: knocked backward to the right by a heavy blow from the left, still facing left. His upper body bends back, his head is snapped aside, his eyes are squeezed shut and his teeth are gritted. He is off balance on one foot. One hand still grips the dark handle and the greatsword swings wide behind him.

View: flat side view at eye level, he faces left. The whole sword, all of his hair and both boots are inside the picture with empty space on every side.
Style: the same heavy black ink outlines, hand-drawn hatching and gritty dark fantasy anime style as the attached image.
Background: plain pure white. No ground, no shadow on the ground, no scenery, no motion lines, no text, no enemy, no blood. Picture shape: square 1:1.
```

## 라그나 · 미드저니

**10. 공격 · 대검 내려찍기** → 받은 이름 앞에 `라그나공격-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, boots and the same colossal iron greatsword, in a completely new action pose: leaping through the air to the left and bringing the greatsword down in a huge overhead slash, the blade sweeping forward to the left, both glowing hands gripping the long wrapped hilt together below the guard, arms stretched out in front, both feet off the ground, front knee slightly bent and back leg stretched long behind to the right, hair and shirt hem blown back, cold focused eyes, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, one flat uniform medium grey background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

**11. 기술 · 대검으로 맨 뒤 꿰뚫기** → 받은 이름 앞에 `라그나꿰뚫기-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, boots and the same colossal iron greatsword, in a completely new action pose: lunging far forward to the left in a long low thrust, right arm fully extended driving the greatsword straight ahead, blade level with the ground, front knee bent deep, back leg stretched out straight behind to the right, left arm thrown back, fierce eyes, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, one flat uniform medium grey background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

**12. 기술 · 대검으로 받아치기** → 받은 이름 앞에 `라그나받아치기-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, boots and the same colossal iron greatsword, in a completely new action pose: whipping the greatsword upward to the left in a fierce rising slash, blade high above his head at the end of the swing, both glowing hands on the long wrapped hilt, hips and shoulders twisted hard, weight driving off the back foot, contemptuous sneer with closed mouth, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, one flat uniform medium grey background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

**13. 기술 · 몸으로 밀어붙이기** → 받은 이름 앞에 `라그나밀치기-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, boots and the same colossal iron greatsword, in a completely new action pose: sprinting and ramming to the left with his shoulder in a brutal body slam, right elbow bent and driving forward in front of his chest, left hand dragging the greatsword behind him to the right, body leaning steeply forward, one foot off the ground, eyes glaring up from under the hair, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, one flat uniform medium grey background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 5:4 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

**14. 기술 · 호통치기** → 받은 이름 앞에 `라그나호통-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, boots and the same colossal iron greatsword, in a completely new action pose: roaring to the left with his mouth wide open, legs planted far apart, upper body thrust forward, right fist clenched and raised beside his face, left hand resting the greatsword across his shoulder, hair and cloth blown back, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, both of his arms glow: the left forearm and hand and the right forearm and hand are both solid shapes of pure white light from the elbow to the fingertips, equally bright, with a thin black outline and a soft pale gold halo, the bandages are gone and no lines are drawn inside the light, the light catches his face and chest, the sword and everything else unlit, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, one flat uniform medium grey background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glowing sword, one unlit forearm, bandaged forearm, hand on the blade, textured background, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

**15. 피격 (빛 없음)** → 받은 이름 앞에 `라그나피격-` · `art/combat/attack/`

```text
the exact same man as in the image with the same face, hair, clothes, bandages, boots and the same colossal iron greatsword, in a completely new action pose: recoiling backward to the right after a heavy blow from the left, still facing left, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, off balance on one foot, one hand still gripping the greatsword swung wide, exactly the same body proportions as in the image: seven heads tall, lean build, same head size, same shoulder width, slim waist, long full-length legs, flat side view facing left at eye level with no perspective distortion, full body from hair to boots with empty space on every side, only one greatsword, heavy black ink outlines, hand-drawn hatching, gritty dark fantasy anime art style, deep shadows, pure white background --no foreshortening, fisheye, wide torso, oversized shoulders, bulky bodybuilder, short legs, small head, flying straps, standing still, sword planted in the ground, hand in pocket, crouching, kneeling, facing right, cropped head, cropped sword, close-up, white outline, glow, second sword, magic circle, lightning, fire, ground shadow, scenery, text, pixel art, chibi, extra arms, attacker, blood --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/cc84c3ba-ce86-4f6d-8e56-86de90e7b682/0_3.png --v 8.2
```

## 올리버

**16. 대기** → 받은 이름 앞에 `올리버-` · `art/combat/idle/`

```text
full body standing illustration from head to boots, three-quarter side profile facing right, adult body proportions, seven heads tall, handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders, brown leather armor with stitched shoulder pads, plain steel collar guard, brown leather gloves, dark trousers, brown leather boots, one plain straight longsword, standing straight and watchful, longsword drawn and held low in one hand, the other arm slightly out as if keeping people behind him, calm serious face, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, glow, helmet, shield, cape, second sword --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

**17. 공격 · 칼 베기 (빛 없음)** → 받은 이름 앞에 `올리버공격-` · `art/combat/attack/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, adult body proportions, seven heads tall, handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders, brown leather armor with stitched shoulder pads, plain steel collar guard, brown leather gloves, dark trousers, brown leather boots, one plain straight longsword, stepping hard onto the front foot with a clean disciplined two-handed longsword slash toward the right, sword arm fully extended, focused open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, glow, helmet, shield, cape, second sword --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

**18. 기술 · 빛으로 끼어들어 대신 막기** → 받은 이름 앞에 `올리버막기-` · `art/combat/attack/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, adult body proportions, seven heads tall, handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders, brown leather armor with stitched shoulder pads, plain steel collar guard, brown leather gloves, dark trousers, brown leather boots, one plain straight longsword, appearing out of thin air in front of an unseen ally, bracing low with the longsword held crosswise in both hands to catch a blow from the right, his legs, back and the edges of his body still made of dazzling pale white-gold light and streaming back to the left as it turns into a solid man, face and hands already normal, resolute open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, helmet, shield, cape, second sword, wings, magic circle, lightning, ally --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

**19. 피격** → 받은 이름 앞에 `올리버피격-` · `art/combat/attack/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, adult body proportions, seven heads tall, handsome battle-hardened young man, looks about 20, short tousled golden blonde hair swept back with a few loose strands over the forehead, straight blonde eyebrows, steady grey-green eyes, defined jaw, lightly tanned skin, broad shoulders, brown leather armor with stitched shoulder pads, plain steel collar guard, brown leather gloves, dark trousers, brown leather boots, one plain straight longsword, recoiling backward to the left after a heavy blow from the right, still facing right, upper body bent back and twisted, head snapped aside with eyes squeezed shut and teeth gritted, off balance on one foot, longsword still gripped in one hand but swung wide, the free hand flung up, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, glow, helmet, shield, second sword, wounds --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

## 샤를로트 · 뻗어 나가는 강철

**20. 바늘 화살** → 받은 이름 앞에 `샤를로트바늘-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young woman, looks about 20, very long straight dark navy blue hair with bangs, blue eyes, pale skin, white hooded cape with navy trim and a blue clasp, white belted tunic, dark navy leggings, brown laced boots, sword kept in its scabbard at her hip, standing side-on with one arm pointing to the right, a few thin strands of her long hair stretched out past her hand and hardened into long razor-thin steel needles shooting to the right in parallel lines, a faint bluish-silver light only along those strands, the rest of her hair still soft, one eye narrowed in aim, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, bow, drawn sword, yellow light, explosion --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/heroine-idle.png --v 8.2
```

**21. 하늘 갈고리** → 받은 이름 앞에 `샤를로트갈고리-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young woman, looks about 20, very long straight dark navy blue hair with bangs, blue eyes, pale skin, white hooded cape with navy trim and a blue clasp, white belted tunic, dark navy leggings, brown laced boots, sword kept in its scabbard at her hip, swinging through the air toward the right with both feet off the ground, one thick lock of her long hair turned into a taut steel cable stretching up and to the right out of the frame and ending in a hook, one hand holding the cable, legs swung forward for a kick, cape streaming behind, a faint bluish-silver light only along the cable, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, drawn sword, metal chain, wings, yellow light --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/heroine-idle.png --v 8.2
```

**22. 묶음 창** → 받은 이름 앞에 `샤를로트창-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young woman, looks about 20, very long straight dark navy blue hair with bangs, blue eyes, pale skin, white hooded cape with navy trim and a blue clasp, white belted tunic, dark navy leggings, brown laced boots, sword kept in its scabbard at her hip, driving forward with both feet planted wide, all of her long hair twisted together over her shoulder into one massive thick steel lance as thick as her waist, thrusting to the right, both hands bracing it, a faint bluish-silver light only along the lance, gritted teeth, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, drawn sword, wooden spear, yellow light, explosion --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/heroine-idle.png --v 8.2
```

**23. 못 박기** → 받은 이름 앞에 `샤를로트못-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young woman, looks about 20, very long straight dark navy blue hair with bangs, blue eyes, pale skin, white hooded cape with navy trim and a blue clasp, white belted tunic, dark navy leggings, brown laced boots, sword kept in its scabbard at her hip, crouching low with one palm pressed to the ground, several locks of her long hair arcing high over her head and plunging down into the ground at the right as thick steel spikes, a faint bluish-silver light only along the spikes, cold calm open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, drawn sword, chains, yellow light, explosion --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/heroine-idle.png --v 8.2
```

## 주인공 · 깨어난 오른팔

**24. 제트 정권** → 받은 이름 앞에 `jetpunch-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young man, looks about 20, messy black hair falling over tired dark eyes, torn dark grey short-sleeved shirt, brown shoulder strap and canvas bag, rolled dark trousers, worn boots, his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and thick black claws, his left arm is a normal human arm, throwing a straight full-body punch to the right with the monstrous clay right fist, arm locked out, a violent jet of sky-blue clay spray and white steam bursting backward to the left from the elbow and forearm vents to drive the blow, front knee bent, hair blown back, teeth gritted, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, fire, flames, staff, second monstrous arm, robot arm --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/hero/hero-m-01-awake.png --v 8.2
```

**25. 역분사 회피** → 받은 이름 앞에 `jetback-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young man, looks about 20, messy black hair falling over tired dark eyes, torn dark grey short-sleeved shirt, brown shoulder strap and canvas bag, rolled dark trousers, worn boots, his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and thick black claws, his left arm is a normal human arm, leaping backward to the left while still facing right, feet just off the ground, the monstrous clay right palm thrust out toward the right, a violent jet of sky-blue clay spray and white steam bursting forward to the right from the palm to push him away, body curled and light, wary open eyes, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, fire, flames, staff, second monstrous arm, robot arm --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/hero/hero-m-01-awake.png --v 8.2
```

**26. 과열 휩쓸기** → 받은 이름 앞에 `jetsweep-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young man, looks about 20, messy black hair falling over tired dark eyes, torn dark grey short-sleeved shirt, brown shoulder strap and canvas bag, rolled dark trousers, worn boots, his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and thick black claws, his left arm is a normal human arm, swinging the monstrous clay right arm in a wide low horizontal sweep toward the right, cracks between the clay plates heated to dull orange, a violent jet of sky-blue clay spray and white steam bursting sideways in a broad fan from the forearm vents, scalding white steam rolling ahead of the arm, body twisted at the waist, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, staff, second monstrous arm, robot arm --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/hero/hero-m-01-awake.png --v 8.2
```

**27. 억눌린 발톱** → 받은 이름 앞에 `claw-` · `art/combat/hero/src/`

```text
full body action illustration from head to boots, three-quarter side profile facing right, the same person as in the image with the same face, hair and clothes, new pose, adult body proportions, seven heads tall, young man, looks about 20, messy black hair falling over tired dark eyes, torn dark grey short-sleeved shirt, brown shoulder strap and canvas bag, rolled dark trousers, worn boots, his right arm from the shoulder down is an oversized monstrous limb of cracked dark slate-black clay plates over red muscle fibers and tan cords, with small vents along the forearm and thick black claws, his left arm is a normal human arm, losing control as the monstrous clay right arm grows twice as large and lunges to the right on its own, five huge black claws spread wide, clay plates splitting apart, a violent jet of sky-blue clay spray and white steam bursting from every crack in the arm, his human left hand desperately gripping his own right shoulder to hold it back, face twisted in pain, dynamic action pose, the whole weapon and both feet inside the frame, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, teal background, ground shadow, motion blur, text, chibi, extra arms, attacker, blood, fire, flames, staff, second monstrous arm, robot arm, monster face --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/combat/hero/hero-m-01-awake.png --v 8.2
```
