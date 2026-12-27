# 미드저니 프롬프트 (2026-12-28, 새 옷차림과 토벌대)

코드 블록 하나가 그림 하나다. 그대로 복사해 붙인다. 초상화 공통 규칙은 [초상화 프롬프트](portraits/midjourney-prompts.md), 앞서 만든 컷씬은 [이야기 삽화](story/prompts.md)에 있다.

- **초상화 화풍 맞추기**: 마음에 드는 기존 초상화 한 장을 미드저니에 올리고, 프롬프트 맨 끝에 ` --sref 그림주소 --sw 250`을 붙인다. 붙이지 않아도 돌아가지만 기존 그림과 덜 닮는다.
- **초상화 넣는 곳**: `art/portraits/src/new/`. 이 폴더는 게임이 읽지 않는다. 고른 뒤 직업에 잇는 일은 코드에서 따로 한다. 파일 이름은 바꾸지 않아도 된다(`young woman`·`young man`으로 성별을 안다).
- **컷씬 넣는 곳**: 원본은 git 밖 `art/story/src/`, 게임용은 `art/story/<이름>.webp`(1456×816, 화질 85). 게임에 띄우려면 `src/game/ui/storyArt.ts`에 이름을 더한다.
- **버릴 그림**: 빛나는 눈이나 몸(규칙 47), 늙은 얼굴(규칙 65), 옆모습. 고양이 탈 상인은 탈이 진짜 짐승 얼굴로 보이면 버린다. 꼬리는 초상화에 넣지 않는다.
- **토벌대 네 사람의 머리색과 얼굴은 Claude가 정한 임시값이다.** 원작 인물과 닮지 않게 머리와 옷을 다르게 했다. 이름은 아직 없다.
- **같은 얼굴로 컷씬 뽑기**: 토벌대는 초상화를 먼저 고르고, 그 그림 주소를 `--oref 그림주소 --ow 100`으로 붙인다. 한 번에 한 사람만 되므로 그 장면의 주인공에게 쓴다. `--oref`는 버전에 따라 안 될 수 있다. 안 되면 빼고 돌린다.

# 초상화

## A. 옷이 바뀐 사람

**1. 경비병 남 1 (황갈색 투구, 빨간 목도리)**

```text
young man town guard, looks about 20, square jaw, short dark brown hair under a simple rounded tan leather helmet, tawny tan leather armor, red wool scarf around the neck, tired but honest eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**2. 경비병 남 2 (올리브 투구, 크림 목도리)**

```text
young man town guard, looks about 20, sun-browned skin, freckles, simple rounded olive green leather helmet, tawny tan leather armor, cream wool scarf around the neck, easygoing half smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**3. 경비병 여 1 (푸른 투구, 연두 목도리)**

```text
young woman town guard, looks about 20, short black hair under a simple rounded steel blue leather helmet, tawny tan leather armor, yellow-green wool scarf around the neck, alert narrow eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**4. 경비병 여 2 (짙은 회색 투구, 파란 목도리)**

```text
young woman town guard, looks about 20, deep brown skin, small scar on the chin, simple rounded charcoal grey leather helmet, tawny tan leather armor, deep blue wool scarf around the neck, calm level gaze, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**5. 경비대장 (갈색 가죽 갑옷, 은빛 판금 투구)**

```text
young man captain of the town guard, looks about 20, strong brow, short black hair, heavy silver plate helmet with the visor raised so the whole face is visible, plain dark brown leather armor with stitched shoulder pads, stern watchful eyes, mouth set firm, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**6. 기사 남 (은빛 판금)**

```text
young man knight, looks about 20, chestnut hair, full polished silver plate armor with a high gorget, silver helmet with the visor raised so the whole face is visible, proud straight gaze, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**7. 기사 여 (은빛 판금)**

```text
young woman knight, looks about 20, short ash blonde hair, full polished silver plate armor with a high gorget, silver helmet with the visor raised so the whole face is visible, cool composed gaze, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**8. 철의 기사 (늘 남자)**

```text
tall young man knight turned teacher, looks about 20, close-cropped black hair, bareheaded, full silver plate armor with old scratches, one bare iron-grey hand raised near the collar, quiet patient eyes that have seen many years, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**9. 징세관 (늘 여자)**

```text
young woman tax collector, looks about 20, long wavy light brown hair, ochre brown blouse, cream shoulder mantle, small leather ledger held against the chest, polite smile that does not reach the eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**10. 연방 관리 남**

```text
young man government official, looks about 20, neatly side-parted light brown hair, white collar under a long black robe, pale gold shoulder mantle, cold courteous expression, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**11. 연방 관리 여**

```text
young woman government official, looks about 20, ash grey hair pinned in two neat buns, white collar under a long black robe, pale gold shoulder mantle, unreadable level stare, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**12. 지팡이 도적 남**

```text
young man bandit with a stolen wand, looks about 20, black bandana tied over the hair, mustard yellow cloak, thin carved wooden wand beside one cheek, sly crooked grin, chipped tooth, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**13. 지팡이 도적 여**

```text
young woman bandit with a stolen wand, looks about 20, black bandana tied over dark red hair, mustard yellow cloak, thin carved wooden wand beside one cheek, sharp wary eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**14. 이주민 여**

```text
young woman migrant, looks about 20, short untidy grey-white hair, plain faded cream short-sleeved shirt, brown patched skirt straps, cloth bundle on one shoulder, tired hopeful eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**15. 외지 행상인 남**

```text
young man traveling peddler, looks about 20, brown hair tied in a ponytail, bareheaded, long dusty brown cloak, wide pack strap across the chest, friendly road-worn smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**16. 외지 행상인 여**

```text
young woman traveling peddler, looks about 20, silver-grey hair tied in a ponytail, bareheaded, long dusty brown cloak, wide pack strap across the chest, shrewd friendly eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

## B. 지금 얼굴 그림이 옷과 안 맞는 사람

**17. 번개 마법사 남 (저택)**

```text
young man wizard, looks about 20, dark swept-back hair, wide-brimmed purple wizard hat with a pale gold band, purple cloak over a violet robe, confident ancient eyes in a young face, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**18. 마법사 여 (저택 안주인)**

```text
young woman wizard, looks about 20, long copper hair, wide-brimmed purple wizard hat with a pale gold band, purple cloak over a violet robe, worried gentle smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**19. 마법사 제자 남**

```text
young man wizard apprentice, looks about 20, messy sandy hair, slightly too large blue wizard hat, simple blue robe over a white shirt, nervous eager eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**20. 마법사 제자 여**

```text
young woman wizard apprentice, looks about 20, dark bob hair, slightly too large blue wizard hat, simple blue robe over a white shirt, bookish curious eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**21. 낚시꾼 남**

```text
young man fisherman, looks about 20, tanned skin, flat-topped straw boater hat, sea-green shirt, blue work overalls, fishing rod resting on one shoulder, relaxed squint, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**22. 낚시꾼 여**

```text
young woman fisher, looks about 20, tanned skin, loose black braid, flat-topped straw boater hat, sea-green shirt, blue work overalls, wicker creel strap on one shoulder, bright grin, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**23. 떠돌이 학자**

```text
young man wandering scholar, looks about 20, round glasses, unkempt dark hair, long robe, cream travel cloak, worn book under one arm, kind eyes hiding a secret, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

## C. 새로 들어올 사람

**24. 점술사**

```text
young woman fortune teller, looks about 20, deep rose pink hood over teal hair, green and violet layered shawl, both hands around a clear crystal ball at chest height, knowing half smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**25. 고양이 탈 상인 (탈을 쓴 사람)**

```text
traveling merchant wearing a large painted wooden cat mask that covers the whole face, clearly a crafted mask with visible carved seams and a tied cord, human neck and human hands visible, stout build, red vest over a cream shirt, gold earrings hanging from the mask, one hand raised in greeting, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**26. 음유시인**

```text
young man bard, looks about 20, wavy auburn hair, wide purple hat, green doublet, wooden lute held against the chest, playful storytelling smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**27. 무희**

```text
young woman dancer, looks about 20, golden hair pinned with a red ribbon, modest red bodice with a cream blouse and violet sash, thin bronze bracelets, one hand raised beside the cheek, warm stage smile, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**28. 수녀**

```text
young woman nun, looks about 20, plain pale grey veil and cream habit, no symbols, no jewelry, hands folded in prayer below the chin, quiet lowered eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

## D. 토벌대 네 사람

**29. 폭발 (마법사 부부의 딸)**

```text
young woman wizard, looks about 20, long dark plum hair in one thick braid over the shoulder, amber eyes, wide-brimmed crimson wizard hat with a pale gold band, crimson cloak over a dark red robe, small black cat peeking over her shoulder, dramatic overconfident grin, faint soot on one cheek, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**30. 견습 (영주의 딸)**

```text
young woman knight apprentice, looks about 20, tall and broad-shouldered, short chestnut hair with a crooked fringe, bruised cheek, dented mismatched steel breastplate over a grey padded coat, blade notched all over resting on her shoulder, flushed eager smile, stubborn eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**31. 물 (제 재질이 대단하다고 믿는 사람)**

```text
young woman, looks about 20, long damp silver-white hair, a few strands dripping water, sea-green shawl over a white linen dress, chin raised proudly, one finger pointing at herself, indignant teary eyes, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

**32. 꾀 (보잘것없는 재질로 찍힌 젊은이)**

```text
young man, looks about 20, messy ash grey hair, half-lidded tired eyes, mustard scarf, patched brown vest over a plain linen shirt, small hunting bow across his back, dry unimpressed expression, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --no glow, sparkles, butterflies, text, frame, scenery
```

# 컷씬

**1. 의뢰 게시판 앞, 아침** → `quest-board.webp`

```text
dark fantasy anime story illustration, early morning inside a medieval inn, a huge wooden notice board covered in crooked blank parchment sheets, four companions seen from behind and in profile arguing over one sheet, a young woman wizard with a thick dark plum braid, a wide-brimmed crimson hat and crimson cloak standing on a stool pointing at the highest sheet, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate leaning in eagerly, a young woman with long damp silver-white hair and a sea-green shawl with her arms crossed, a young man with messy ash grey hair, a mustard scarf and a patched brown vest rubbing his forehead, a black cat asleep on a table, dusty light from a window, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**2. 남문을 나서는 네 사람** → `party-gate.webp`

```text
dark fantasy anime story illustration, four companions walking out through the only gate of a thick stone city wall at dawn, autumn hills ahead, a young woman wizard with a thick dark plum braid, a wide-brimmed crimson hat and crimson cloak marching in front with a black cat at her heels, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate with a notched sword on her shoulder, a young woman with long damp silver-white hair and a sea-green shawl yawning, a young man with messy ash grey hair, a mustard scarf and a patched brown vest trailing last with a small hunting bow, two bored guards in tan leather armor watching, wide shot, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**3. 맞을수록 단단해지는 견습** → `party-shield.webp`

```text
dark fantasy anime story illustration, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate standing alone in front with both arms raised, a huge brown bear striking her, the skin of her forearms turning into dark hammered iron plates with a brief dull red light at the edges, she is smiling through gritted teeth, her sword swung wide and missing the bear, behind her a young man with messy ash grey hair, a mustard scarf and a patched brown vest shouting, low angle, flying dust, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**4. 머리카락 한 올의 분수** → `party-fountain.webp`

```text
dark fantasy anime story illustration, a young woman with long damp silver-white hair and a sea-green shawl holding up a single strand of her hair that has become a towering fountain of clear water bursting into the sky, water crashing down over everyone, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate drenched and staring at the healed scratch on her hand, a young man with messy ash grey hair, a mustard scarf and a patched brown vest soaked to the bone with a flat look, a wet black cat fleeing, autumn forest clearing, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**5. 크레이터 턱의 한 방 1 · 모으는 순간** → `party-blast-1.webp`

```text
dark fantasy anime story illustration, a young woman wizard with a thick dark plum braid, a wide-brimmed crimson hat and crimson cloak standing on the high rim of an enormous crater, seen from behind, her whole body wrapped in fierce crimson and gold light, countless grains of light streaming from her cloak and hair into a spiraling sphere far out in the evening sky, a gigantic dark beast tiny at the bottom of the crater, three companions running away far behind her, epic wide shot, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**6. 크레이터 턱의 한 방 2 · 터지는 순간** → `party-blast-2.webp`

```text
dark fantasy anime story illustration, a colossal crimson and gold explosion filling an enormous crater at dusk, towering column of light and smoke splitting the clouds, shockwave bending the autumn trees, on the crater rim the tiny silhouette of a woman in a wide-brimmed hat already falling backwards, three small silhouettes shielding their eyes, extreme wide shot, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**7. 머리 위로 들고 돌아오는 저녁** → `party-carry.webp`

```text
dark fantasy anime story illustration, sunset road through autumn hills, a young man with messy ash grey hair, a mustard scarf and a patched brown vest walking with both arms stretched straight up, carrying a young woman wizard with a thick dark plum braid, a wide-brimmed crimson hat and crimson cloak lying flat and limp on her back above his head on his raised palms like a long log, she is smiling contentedly with her arms hanging down, a black cat walking behind them, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate covered in bruises and a young woman with long damp silver-white hair and a sea-green shawl walking beside them, the city wall in the distance, side view, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**8. 여관의 밤** → `party-inn-night.webp`

```text
dark fantasy anime story illustration, warm crowded medieval inn at night, a young woman wizard with a thick dark plum braid, a wide-brimmed crimson hat and crimson cloak propped up limp in a chair while a young man with messy ash grey hair, a mustard scarf and a patched brown vest feeds her a spoon of stew, a young woman with long damp silver-white hair and a sea-green shawl standing on a bench boasting with a mug, a tall young woman knight apprentice with short chestnut hair and a dented steel breastplate showing her bruises proudly, a bard with a purple hat and a lute singing in the corner, a dancer in a red bodice turning, villagers laughing, candle light, a black cat stealing a fish, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**9. 광장의 점술사** → `fortune-teller.webp`

```text
dark fantasy anime story illustration, a purple tent and a red and blue rug on a dark stone plaza beside a fountain at dusk, a young fortune teller in a rose pink hood bending over a crystal ball on a cloth-covered table, silver candelabras, a black-haired young man in black clothes standing before her seen from behind, his face reflected upside down in the crystal ball, uneasy quiet mood, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**10. 고양이 탈 상인의 짐수레** → `cat-mask-merchant.webp`

```text
dark fantasy anime story illustration, a stout traveling merchant wearing a large carved wooden cat mask tied with a cord, human hands spread in welcome, sitting on a rug covered with strange wares, bottles, bracelets, old blades, beside a covered wagon in a medieval plaza at noon, curious villagers keeping a small distance, the mask's painted smile in deep shadow, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

**11. 쓰러진 이웃을 들고 의원으로** → `carry-to-physician.webp`

```text
dark fantasy anime story illustration, rainy night in a medieval town street, a black-haired young man in black clothes running with both arms raised, carrying an unconscious villager lying flat above his head on his palms, rain pouring over them, the lit doorway of a physician's house ahead with a figure holding a lantern, urgent low angle, wet cobblestones, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```
