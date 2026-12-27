# 지금 뽑을 그림 · 초상화와 컷씬

이 파일은 `node scripts/gen-story-prompts.mjs`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](midjourney-guide.md).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 그림과 인물 참고 그림의 주소가 글 끝에 들어 있으므로 스타일 칸과 편집 칸은 **비워 둔다**.
2. **토벌대 2~5번은 사용자가 잘 나왔다고 고른 글이다.** 마음에 드는 얼굴이 없으면 글을 고치지 말고 같은 상자를 다시 돌린다. 그림이 안 들어가면 주소를 새 탭에서 열어 그 칸에 끌어 넣고, 글에서 그 주소만 지운다.
3. **초상화를 먼저 고른다.** 고른 그림은 미드저니가 준 이름을 지우지 말고 앞에 적힌 말만 붙여(`폭발-sdf_…_2.png`) `art/portraits/src/new/`에 넣는다.
4. 컷씬은 얼굴 참고 없이 뽑는다. 장면이 마음에 드는 것을 먼저 고르고, 얼굴이 많이 다르면 그때 고른 초상화로 얼굴만 맞춘다.
5. 컷씬 원본은 `art/story/src/`(git 밖), 게임용은 `art/story/<이름>.webp`로 줄인다. 이미 있는 이름이면 파일만 바꾸면 게임에 바로 나온다. 새 이름은 `src/game/ui/storyArt.ts`에 더해야 나온다.

# 초상화

## 주인공

얼굴은 오프닝에 나오는 주인공이고 한 장만 고른다(2026-12-28 사용자 결정). 옛 초상화(정면)를 바탕으로 머리와 옷을 오프닝 "찻잔과 선생님"에 맞춘 것이다. **2026-12-28에 고른 그림을 게임에 넣었다**(`art/portraits/src/player.png`). 다른 얼굴을 원할 때만 다시 뽑는다.

**1. 주인공** → 받은 이름 앞에 `미카-`

```text
Edit the first image. Keep its front-facing pose, clean face proportions, pixel art style and plain teal background. Change only these things: his hair becomes the messy tousled layered black hair of the black-haired young man in the second image, his clothes become that man's black hooded cloak over a dark blue high-collared shirt, the cloak covers both shoulders so the mechanical arm is completely gone, remove the sweat, calm tired eyes, relaxed closed mouth. Only one person, do not add the pink-haired girl, cool muted palette, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 150 --edit https://raw.githubusercontent.com/one3883/midas-front/e645494d/midas/art/portraits/src/player.png https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/story/intro-cup.webp --v 8.2
```

## 토벌대 네 사람

**2. 폭발 (마법사 부부의 딸)** → 받은 이름 앞에 `폭발-`

```text
petite adult woman wizard, looks about 20, dark brown bob with two longer side locks framing the face, big crimson eyes, large black pointed wizard hat with an orange-gold band, black cloak with gold trim over a red dress, black choker, long wooden staff with a red orb beside her, small black cat on her shoulder, dramatic overconfident grin, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**3. 견습 (영주의 딸)** → 받은 이름 앞에 `견습-`

```text
tall young woman knight, looks about 20, long golden blonde hair in a high ponytail tied with a black ribbon, long side-swept bangs, a thin braid at one side, clear blue eyes, white and gold plate armor with large rounded shoulder plates over a black high-necked outfit, greatsword hilt behind one shoulder, dignified face with flushed cheeks and a small closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**4. 물 (제 재질이 대단하다고 믿는 사람)** → 받은 이름 앞에 `물-`

```text
cheerful young woman, looks about 20, very long bright sky-blue hair with one looped ring of hair on top held by a blue ball ornament, bright blue eyes, blue and white sleeveless outfit with a yellow-green ribbon and a round green gem at the chest, detached blue and white sleeves, floating pale pink sash behind the shoulders, holding a staff with a pink flower bud tip, proud closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**5. 꾀 (보잘것없는 재질로 찍힌 젊은이)** → 받은 이름 앞에 `꾀-`

```text
ordinary young man, looks about 20, short messy brown hair, green eyes, short dark green cloak over a white collared shirt and a black vest with gold trim, small sword hilt at his side, bow across his back, dry sly half smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

## 새로 들어온 사람

**6. 점술사 (게임에 있음)** → 받은 이름 앞에 `점술사-`

```text
young woman fortune teller, looks about 20, long teal hair under a deep rose pink hood with thin gold trim, violet eyes, green and violet layered shawl, thin gold bracelets, both hands around a clear crystal ball in front of her chest, knowing closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**7. 고양이 탈 상인 (게임에 있음)** → 받은 이름 앞에 `고양이탈-`

```text
traveling merchant wearing a large painted wooden cat mask that covers the whole face, clearly a crafted mask with visible carved seams and a tied cord, human neck and human hands visible, stout build, red vest over a cream shirt, gold earrings hanging from the mask, one hand raised in greeting, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**8. 음유시인 (아직 안 만듦)** → 받은 이름 앞에 `음유시인-`

```text
cheerful young man bard, looks about 20, wavy auburn hair, hazel eyes, wide purple hat with a long white feather, green doublet with gold buttons, wooden lute held against his chest, playful closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**9. 무희 (아직 안 만듦)** → 받은 이름 앞에 `무희-`

```text
lively young woman dancer, looks about 20, long golden hair pinned with a red ribbon and a small red flower, amber eyes, modest red bodice over a cream blouse, violet sash, thin bronze bracelets, one hand raised beside her cheek, warm closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

**10. 수녀 (아직 안 만듦)** → 받은 이름 앞에 `수녀-`

```text
gentle young woman nun, looks about 20, pale ash blonde hair under a plain pale grey veil, soft grey eyes, cream habit with a plain rope belt, no symbols, no jewelry, hands folded below her chin, quiet closed-mouth smile, coarse chunky pixels, big clean fully open matching anime eyes looking at the viewer, no shadow over the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

# 컷씬

## 토벌대 (새 그림)

**11. 의뢰 게시판 앞, 아침** → `quest-board.webp`

```text
dark fantasy comic book illustration, inside a dark timber tavern in the early morning, one hard shaft of pale window light cuts across a huge wooden notice board crowded with crooked blank parchment, a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots has climbed onto a stool and slaps the highest sheet while looking back with a wild grin, a tall young woman knight with a long golden ponytail and battered white and gold armor bends close to the sheet beside her, further back a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves leans on a beam with crossed arms and looks away, in the black foreground a young man with messy brown hair and a short dark green cloak over a white shirt sits slumped on a bench seen from behind, holding his head, a black cat asleep next to an empty mug, heavy beams, barrels, hanging lantern, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/67f15277-ea99-4a85-9e93-477227915b7e/0_2.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**11-1. 의뢰 게시판 앞, 아침 · 고른 그림 다듬기**

```text
Edit this image. Change only these things. 1. Every sheet of paper on the wall is completely blank old parchment, no writing and no lines. 2. The woman in the pointed hat: a wild confident grin instead of the scared face, eyes on the sheet under her hand, two long dark brown side locks hanging down past her chin. 3. Her clothes: a short bright red dress with a gold trimmed collar instead of the red trousers, black stockings and brown boots, a black cloak with a thin gold edge. Keep everything else exactly the same: the composition, her pose on the stool, the hat, the other three people, the sleeping cat, the tavern, the light, thick black ink outlines, flat hard-edged colors, solid black shadows --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --edit https://cdn.midjourney.com/cd8d14b2-7ab4-438f-b220-511e06c33d54/0_0.png --v 8.2
```

**12. 남문을 나서는 네 사람** → `party-gate.webp`

```text
dark fantasy comic book illustration, extreme wide shot from inside a huge dark gate tunnel, the black arch frames a pale dawn road running toward autumn hills, four small figures walk away from the viewer with long shadows stretching back, far ahead a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots throws one arm toward the hills with a black cat running beside her, behind her a tall young woman knight with a long golden ponytail and battered white and gold armor carries a greatsword on her shoulder, then a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves stretches with a huge yawn, last a young man with messy brown hair and a short dark green cloak over a white shirt looks back over his shoulder, a guard asleep on his spear as a black silhouette in the foreground, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/ca162779-1f5e-4ce8-a9c7-c0a7985da120/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**12-1. 남문을 나서는 네 사람 · 고른 그림 다듬기**

```text
Edit this image. Change only these things. 1. Remove the pale transparent smudges over the right side of the stone arch and at the foot of the arch on both sides, and draw clean dark stone blocks and dry grass there. 2. The woman with long blue hair has normal round human ears hidden under her hair, no pointed ears. Keep everything else exactly the same: the composition, all poses, faces, clothes, the light, thick black ink outlines, flat hard-edged colors, solid black shadows --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --edit https://cdn.midjourney.com/e5ebdcbd-fb5f-4327-84b1-9c5ffadd799d/0_3.png --v 8.2
```

**13. 맞을수록 단단해지는 견습** → `party-shield.webp`

```text
dark fantasy comic book illustration, violent low angle shot in an autumn forest, a gigantic brown bear fills the upper half of the frame and slams both paws down, under it a tall young woman knight with a long golden ponytail and battered white and gold armor blocks with crossed forearms that have turned into dark hammered iron with a dull red light at the edges, her boots digging trenches in the mud, laughing through clenched teeth, her sword lying far away in the grass, small in the background a young man with messy brown hair and a short dark green cloak over a white shirt shouts with his hands on his head, flying mud and leaves, speed lines, dynamic diagonal composition, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/dbce78ce-3a5f-4f56-aae9-677e1e418309/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**14. 머리카락 한 올의 분수** → `party-fountain.webp`

```text
dark fantasy comic book illustration, wide low angle shot in an autumn forest clearing, a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves stands on a rock with one arm thrust up, a single strand of her hair has become a roaring column of clear water that bursts against the treetops and crashes down everywhere, she laughs proudly, below her a tall young woman knight with a long golden ponytail and battered white and gold armor sits soaked in a puddle and stares at her own healed hand, in the dark foreground a young man with messy brown hair and a short dark green cloak over a white shirt stands drenched and motionless with water pouring off his hair, a wet black cat leaping out of the frame, hard sunlight through the falling water, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/6c1e3b40-53ea-4cff-8a01-ae16580658ad/0_1.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**15. 한 방 1 · 모으는 순간** → `party-blast-1.webp`

```text
dark fantasy comic book illustration, epic extreme wide shot at dusk, a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots stands small on the black rim of an enormous crater seen from behind, cloak and hat torn upward by the wind, her whole body burning with crimson and gold light, countless grains of light stream from her across the sky into one huge spiraling sphere, a colossal dark beast rises from the crater floor under it, three tiny figures run for their lives along the rim, everything else in solid black shadow, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/3483cd12-27b0-4ad3-afdf-baaa7cfed3ec/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**16. 한 방 2 · 터지는 순간** → `party-blast-2.webp`

```text
dark fantasy comic book illustration, epic extreme wide shot, one colossal white and crimson explosion fills an enormous crater at dusk, a pillar of fire and smoke splits the clouds into a ring, the shockwave bends the autumn forest flat, on the black rim the tiny silhouette of a woman in a pointed wizard hat falls backwards with her arms open, three small silhouettes crouch behind a rock, long black shadows racing toward the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/0985a774-c64e-4949-86e3-45d4650fcda8/0_2.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**17. 머리 위로 들고 돌아오는 저녁** → `party-carry.webp`

```text
dark fantasy comic book illustration, wide side view on a ridge road at sunset, figures almost black against a huge orange sky, a young man with messy brown hair and a short dark green cloak over a white shirt trudges with both arms stretched straight up, carrying a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots who lies flat on her back on his raised palms, limp arms and hair hanging down, smiling with closed eyes, a few steps behind a tall young woman knight with a long golden ponytail and battered white and gold armor limps happily covered in bruises and a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves drags her feet, a black cat walks in front, the walls of a medieval town far below, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/ca162779-1f5e-4ce8-a9c7-c0a7985da120/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**18. 여관의 밤** → `party-inn-night.webp`

```text
dark fantasy comic book illustration, crowded timber tavern at night lit by one hanging lantern, in the center a slim young woman wizard in a big floppy black pointed hat with an orange band, short dark brown hair with two long side locks, a black cloak with a gold edge over a short red dress and black boots is slumped limp in a chair with her hat over one eye while a young man with messy brown hair and a short dark green cloak over a white shirt pushes a spoon of stew into her mouth with a tired face, behind them a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves stands on the table roaring with a raised mug, a tall young woman knight with a long golden ponytail and battered white and gold armor rolls up a sleeve to show a bruise to laughing villagers, a black cat runs off with a fish across the dark foreground, big black shadows on the beams, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/67f15277-ea99-4a85-9e93-477227915b7e/0_2.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

## 마을 (새 그림)

**19. 광장의 점술사** → `fortune-teller.webp`

```text
dark fantasy comic book illustration, dusk in an empty stone plaza, a single candle lights the inside of a small dark tent, a young woman fortune teller in a deep rose pink hood over teal hair with a green and violet shawl leans over a crystal ball with a knowing half smile, across the table in the black foreground a nineteen-year-old young man with messy black hair and a torn dark shirt whose right arm is a huge living limb of cracked dark slate-grey clay plates over raw red muscle with thick clay claws, seen from behind, his tired face reflected upside down in the ball, a dry fountain and dark roofs outside the tent flap, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/922ddc3e-c7bd-481e-a625-ca591b7a0623/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**20. 고양이 탈 상인의 짐수레** → `cat-mask-merchant.webp`

```text
dark fantasy comic book illustration, noon in a medieval plaza, a covered wagon throws a hard black shadow, inside the shadow a stout traveling merchant wearing a large carved wooden cat mask tied with a cord, a red vest over a cream shirt, human hands sits cross-legged on a rug among bottles, bracelets and old blades, both hands spread in welcome, only the carved grin of the mask caught by the sunlight, curious villagers in the bright foreground keep a small distance, seen from behind, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/0140a23b-e003-4ad8-8599-41103f47a285/0_1.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**21. 쓰러진 이웃을 들고 의원으로** → `carry-to-physician.webp`

```text
dark fantasy comic book illustration, rainy night in a narrow medieval street, low angle, a nineteen-year-old young man with messy black hair and a torn dark shirt whose right arm is a huge living limb of cracked dark slate-grey clay plates over raw red muscle with thick clay claws, runs toward the viewer with both arms stretched up, carrying an unconscious villager lying flat on his raised palms, behind him one lit doorway where a figure lifts a lantern, long yellow reflections on wet cobblestones, everything else in solid black, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/dbce78ce-3a5f-4f56-aae9-677e1e418309/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

## 꾀와 물이 온 사연 (새 그림)

**22. 주인공 밭에서 일하는 두 사람** → `farm-work.webp`

```text
dark fantasy comic book illustration, late afternoon in an abandoned field inside a high black city wall, low orange sun from the left, a crumbling thatched cottage with a broken blue door, tree stumps, stones and weeds, an old stone well, in the middle a skinny young man with messy brown hair in a muddy dark green zip-up tracksuit leans his whole weight on a rope tied to a stubborn stump, exhausted and complaining loudly over his shoulder, next to him a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves has dropped to her knees in the mud, wailing with big comic tears and holding up her blistered hands, a hoe lying beside her, her dress splashed with mud, in the black foreground a young man with messy black hair and a torn black hooded cloak that completely hides his right arm sits on the edge of the well seen from behind, watching them in silence, long hard shadows across the field, funny and miserable mood, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/ca162779-1f5e-4ce8-a9c7-c0a7985da120/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**22-1. 주인공 밭에서 일하는 두 사람 · 고른 그림 다듬기**

```text
Edit this image. Change only these things. 1. Remove the crumpled green paper with scribbles at the bottom edge and fill the spot with bare dirt and grass. 2. The ring of stones the cloaked man sits on in the foreground becomes a low straight broken stone wall, not a well. Only the well with the wooden crank in the background remains. Keep everything else exactly the same: the composition, all poses, faces, clothes, the light, thick black ink outlines, flat hard-edged colors, solid black shadows --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --edit https://cdn.midjourney.com/1c85e8c6-112c-4bce-9316-84510e14e6b1/0_3.png --v 8.2
```

**23. 미다스에 떨어지는 두 사람** → `party-fall.webp`

```text
dark fantasy comic book illustration, dynamic high angle shot far above the clouds at dawn, two people tumble out of a round tear of white light in the sky, a skinny young man with messy brown hair in a muddy dark green zip-up tracksuit falls head first with his arms flailing and a face of pure regret, a young woman with very long sky-blue hair tied into one loop on top, a blue and white dress with detached sleeves clings to his leg screaming and crying, her long hair and pink sash streaming upward, far below them a small medieval walled town and an endless river as wide as a sea with bands of dull purple, teal and old gold, speed lines, huge sense of height, dramatic diagonal composition, natural adult proportions, relaxed natural poses, faces turned in different directions, nobody looks at the viewer, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/3483cd12-27b0-4ad3-afdf-baaa7cfed3ec/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**23-1. 미다스에 떨어지는 두 사람 · 고른 그림 다듬기**

```text
Edit this image. Change only these things. 1. The woman has exactly two legs and two feet in blue boots, and the man has exactly two legs and two feet in sneakers. Remove every extra shoe and foot at the upper right. 2. The man wears a plain dark green zip-up tracksuit with two thin white stripes on the sleeves and legs, no belt and no bag. 3. The woman is crying with big tears flying off her cheeks. Keep everything else exactly the same: the composition, all poses, the light, thick black ink outlines, flat hard-edged colors, solid black shadows --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --edit https://cdn.midjourney.com/5897d2dc-f650-45fe-adc0-bd2649bacc8d/0_2.png --v 8.2
```

## 지금 있는 컷씬 바꾸기

오프닝 12장은 잘 나온 그림이고 새 컷씬의 화풍 기준이므로 다시 뽑지 않는다. 아래는 그 밖의 장면이다. 급하지 않다.

**24. 선생님의 손 · 사람 손 (고르면 이름 앞에 `손-`)** → `iron-hand-flesh.webp`

```text
dark fantasy comic book illustration, a medieval classroom, close view of a teacher's raised human right hand with only the index finger pointing up, dark blue sleeve, in the right foreground the profile of a nineteen-year-old young man with messy black hair and plain dark clothes as a student watching, dark green chalkboard behind, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/6c1e3b40-53ea-4cff-8a01-ae16580658ad/0_1.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**25. 하늘빛으로 갈라지는 순간** → `clara-twist-glow.webp`

```text
dark fantasy comic book illustration, a cramped stone cellar at night, a nineteen-year-old young woman with short messy pink hair tied in two small bunches with dark grey ribbons and a red hooded shawl kneeling on the floor, a thin line cut on her palm, intense sky-blue light bursting from cracks spreading over her arm and cheek as they split into dark grey clay plates, head thrown back mid-scream, a tall man in a dark coat stepping back in the shadows, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/922ddc3e-c7bd-481e-a625-ca591b7a0623/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**26. 빛이 꺼진 뒤** → `clara-twist-beast.webp`

```text
dark fantasy comic book illustration, the same stone cellar gone dark, a twisted beast of overlapping dark slate-grey clay plates crouching low on all fours, a torn red hooded shawl on its shoulders and a dark grey ribbon tangled in a tuft of pink hair, faint vapor from vents on its back, dull blank eyes, a nineteen-year-old young man with messy black hair and plain dark clothes with an empty bandaged right sleeve chained in the foreground seen from behind, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/922ddc3e-c7bd-481e-a625-ca591b7a0623/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**27. 쇠사슬로 감는다** → `clara-bind-chains.webp`

```text
dark fantasy comic book illustration, dramatic close shot in a stone cellar, a tall stern man with short black hair in a long dark blue coat stretching a softened iron chain like hot wax with a brief rusty red glint, winding it around the right shoulder of a nineteen-year-old young man with messy black hair and a torn dark shirt whose right arm is a huge living limb of cracked dark slate-grey clay plates over raw red muscle with thick clay claws, who grits his teeth in pain, a tattered red shawl and a dark grey ribbon caught in the coils, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/922ddc3e-c7bd-481e-a625-ca591b7a0623/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**28. 묶인 오른팔** → `clara-bind-arm.webp`

```text
dark fantasy comic book illustration, close-up in a cold dim cellar, a nineteen-year-old young man with messy black hair and a torn dark shirt whose right arm is a huge living limb of cracked dark slate-grey clay plates over raw red muscle with thick clay claws, staring in shock at his new hand as it slowly curls by itself, bands of warped iron chain around the shoulder, a dark grey hair ribbon tied around the clay wrist, behind him the blurred silhouette of a tall man in a long coat walking to the stairs, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs, glowing eyes, glowing body --ar 16:9 --raw --sref https://cdn.midjourney.com/922ddc3e-c7bd-481e-a625-ca591b7a0623/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**29. 반 친구가 끼어든다** → `classmate-rescue.webp`

```text
dark fantasy comic book illustration, dusk in a medieval village street, a young woman with very long straight navy blue hair and a white hooded cloak with blue trim gripping a long lock of her own hair that hardens into a straight white blade with a short white flash, blocking a bandit's sword above a fallen young man, wind in her cloak, calm cold eyes, thick uneven black ink outlines, flat cel colors with two or three hard-edged tones, large solid black shadows, hand-drawn hatching --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --sref https://cdn.midjourney.com/3483cd12-27b0-4ad3-afdf-baaa7cfed3ec/0_0.png https://s.mj.run/_szD6LsqEug https://s.mj.run/VuDx8TbJcNk --v 9
```

**선생님의 손 나머지 셋.** 네 장의 구도가 똑같아야 하므로 "사람 손" 그림을 고쳐서 만든다. 새로 고른 사람 손 그림을 `손-`을 붙여 같은 폴더에 넣고 스크립트를 다시 돌리면 그 그림을 고친다. 지금 주소는 게임에 있는 그림이다.

**30. 쇠 손** → `iron-hand-iron.webp`

```text
Edit this image. Replace only the raised hand with the same hand in the same pose turned into solid dark iron, dull metal surface, no light. Keep everything else exactly the same: the sleeve, the student, the chalkboard, the framing and the ink style --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/story/iron-hand-flesh.webp --v 8.2
```

**31. 칼날이 된 손끝** → `iron-hand-blade.webp`

```text
Edit this image. Replace only the raised hand with the same hand in solid dark iron whose index finger has stretched into a slim straight blade, dull metal surface, no light. Keep everything else exactly the same: the sleeve, the student, the chalkboard, the framing and the ink style --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/story/iron-hand-flesh.webp --v 8.2
```

**32. 살로 돌아오는 손** → `iron-hand-revert.webp`

```text
Edit this image. Replace only the raised hand with the same hand in the same pose, half covered by a cracked dark iron shell that is flaking off, normal human skin showing underneath, thin pale light along the cracks. Keep everything else exactly the same: the sleeve, the student, the chalkboard, the framing and the ink style --no text, writing, letters, gradient, airbrush, photo, 3d render, pixel art, cute, chibi, oversized heads, extra limbs --ar 16:9 --raw --edit https://raw.githubusercontent.com/one3883/midas-front/main/midas/art/story/iron-hand-flesh.webp --v 8.2
```
