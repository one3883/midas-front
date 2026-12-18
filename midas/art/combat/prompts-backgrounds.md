# 마을 전투 배경 프롬프트 (미드저니)

대치 전투 화면(`battle.html`) 뒤에 깔 배경이다. 장면 칸은 화면 위쪽 66%라 가로:세로가 약 8:3이다(`battle.css .bt-scene`). 미드저니는 16:9로 뽑고 게임이 위아래를 잘라 맞춘다.
인물은 바닥 아래쪽 14% 높이에 서고, 가운데에서 왼쪽에 우리 편 1~4번, 오른쪽에 적 1~4번 칸이 있다. 그래서 배경은 **옆에서 본 눈높이 구도, 아래 4분의 1은 평평한 바닥, 가운데는 비워 둔다.**
시간(낮·노을·밤)과 비·눈은 게임이 색을 덮어 바꾸므로 배경은 **흐린 낮**으로 뽑는다. 계절은 게임이 시작하는 가을을 먼저 뽑는다.

## 쓰는 법 (미드저니 웹 v9)

1. 첫 장은 **스타일 칸을 비우고** raw만 켜서 뽑는다. 인물 그림을 스타일로 걸면 배경에 사람이 섞여 나온다.
2. 마음에 드는 배경 한 장이 나오면 그 그림을 **스타일** 칸에 두고 나머지 장소를 뽑는다. 장소끼리 붓질과 색이 맞는다.
3. 받은 그림은 `art/combat/bg/bg-<이름>.png`로 모은다(이름은 아래 표). 무거우면 `.jpg`도 된다. 파일만 넣으면 시험장 `battle.html?bg=<이름>`에서 바로 보인다. 마을 싸움에 쓰려면 `combat/duel.ts domView`의 `backdrop` 고르는 줄에 장소를 더한다.
4. 다른 계절은 같은 줄에서 `autumn ...` 부분만 바꿔 한 번 더 돌리고 `bg-<이름>-winter.png`처럼 받는다:
   - 봄: `early spring, fresh pale green grass, blossoms`
   - 여름: `high summer, deep green leaves, tall grass`
   - 겨울: `winter, thin snow on roofs and ground, bare branches`

## 고를 때

- 아래 4분의 1이 평평한 바닥인가. 길이 안쪽으로 깊게 빨려 들어가면(소실점 원근) 인물이 떠 보인다
- 가운데가 비어 있는가. 나무·우물·수레 같은 큰 것은 양 끝이나 뒤쪽에만
- 사람·짐승이 없는가
- 하늘이 너무 붉거나 어둡지 않은가(게임이 노을·밤을 덮는다)
- 빛나는 데가 없는가. 요정의 심연 호수만 예외(발광 호수)
- 미다스 강은 무지갯빛으로 일렁이는 물이다(색이 여러 가지)

## 공통 꼬리 (16:9, 2026-12-17 다시 짬)

모든 줄 끝에 이미 붙어 있다. 들인 광장 그림(`bg-plaza.jpg`)의 화풍(굵은 검은 먹선·평평한 채색·흐린 하늘)에 맞췄다. **광장 그림을 스타일 참조(`--sref`)로 걸고 뽑는다.**

```
side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

게임은 16:9 그림을 위쪽 66% 장면 칸(약 8:3)에 `center 88%`로 맞춰 위아래를 조금 잘라 보인다. 그래서 바닥은 아래 5분의 1, 볼거리는 가운데 띠에 둔다.

---

## 성 안

**1. 분수 광장·장터** → `bg-plaza.jpg` (2026-12-17 들임. 1024×1024 정사각. 성 안 싸움 전부에 쓴다)

**2. 성 안 돌길 골목** → `bg-alley.png`

```
narrow medieval street between tall half-timbered stone houses, shuttered windows, hanging iron lanterns and wooden shop signs, rain barrels and stacked firewood against the walls, worn cobblestone ground, a few autumn leaves in the gutters, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**3. 주인공 집 앞 밭** → `bg-farm.png`

```
small thatched-roof cottage with whitewashed walls on the left, a stone well with a wooden crank on the right, a small tilled field with dark soil rows, the rest of the field overgrown with weeds, stones and old stumps, a low fieldstone fence and a grey town wall far behind, autumn, bare dirt ground, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**4. 마을 회관 해자 앞** → `bg-moat.png`

```
grim stone keep of a small lord with square crenellated towers in the background, a dark water moat running sideways across the middle distance, a low stone bank and iron railing, trampled grass and gravel ground in front, autumn, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

## 성 밖

**5. 남문 밖 성벽 길** → `bg-southgate.png`

```
outside a medieval town wall, tall grey crenellated stone wall with a heavy iron-studded wooden gatehouse on the left, a packed dirt road running sideways along the wall, dry grass, a broken cart wheel and leaning fence posts at the edges, empty staked building plots and cracked wasteland on the right horizon, autumn, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**6. 가을빛 구릉 (남서)** → `bg-hills.png`

```
rolling autumn hills with golden grass, huge old red maple trees framing the left and right edges, a worn trade road crossing sideways, low rocky outcrops, a tall rocky plateau cliff far in the background, fallen leaves, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**7. 고대 단풍 숲·무덤 터 (남동)** → `bg-forest.png`

```
ancient autumn forest of enormous gnarled maple trees with deep crimson canopy, thick roots over the ground, a few tilted old grave stones and wooden grave markers between the trunks, fallen red leaves covering the forest floor, thin fog between the trees, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**8. 동쪽 광산 (구덩이 안)** → `bg-mine.png` (2026-12-17 고침: 성벽 밖에서 본 모습이 아니라 구덩이 바닥에 내려선 눈높이)

```
standing on the floor of a deep open-pit mine, towering terraced grey rock walls rising on both sides, a dark timber-framed tunnel mouth in the back wall, rickety wooden scaffolding and ladders along the ledges, a rusty mine cart on short rails at one edge, rust-red iron and green copper ore veins in the rock face, scattered pickaxes and broken baskets at the edges, dust hanging in the air, a narrow strip of grey sky far above, flat gravel and rubble floor in front, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**9. 바이킹 영지 강가 (북서)** → `bg-river.png`

```
riverbank of a wide river whose water shimmers in iridescent rainbow colors, a rough wooden bridge on the right, longhouse turf roofs with carved dragon gables behind, pine trees, wooden fishing pier posts, muddy pebble shore in front, autumn, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

**10. 요정의 심연 호숫가 (북동)** → `bg-lake.png` (호수·버섯이 스스로 빛나므로 `glow`를 막지 않는다. 보라색이 이 지역 색이라 다른 장소와 달리 `muted earthy colors`를 빼고 보랏빛 저녁 하늘로 둔다. 요정 그림이 섞이지 않게 `fairies`를 막는다)

```
enchanted fae hollow on the shore of a deep still lake glowing violet and teal from below, ancient twisted willow trees with purple and lilac drooping leaves, tiny round doors and little windows carved into the roots, giant purple and magenta mushrooms with soft glowing caps, clusters of amethyst crystals, small hanging lanterns and floating firefly sparks, a thin silver waterfall far in the background, violet mist over the water, soft purple moss ground in front, dreamy and slightly eerie, purple dominant color palette, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, rich but soft colors, dim lavender twilight sky --ar 16:9 --style raw --no people, characters, animals, fairies, text, frame, border, pixel art
```

**11. 바위고원 꼭대기 (숲의 왕 자리)** → `bg-plateau.png`

```
top of a rocky plateau hunting ground, broken grey boulders and moss on both sides, a cliff edge with a stone staircase on the far left, a giant elven treehouse built into a huge tree far in the background right, wind-bent grass, flat bare rock ground in front, autumn, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, overcast soft daylight, pale cloudy sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

## 영주 저택 지하 던전 (`map.ts MANOR_DUNGEON`, 배치도 `scripts/dungeon/manor.txt`)

사용자가 보여 준 참고 그림(위에서 본 고딕 예배당: 붉은 깔개, 줄지은 촛불, 해골 장식, 뾰족 아치, 검은 판석)을 옆에서 본 눈높이로 바꿨다. 참고 그림의 쌍두 독수리 문장과 깜빡이는 기계 불빛은 다른 작품의 것이라 빼고, 영주 문장과 색유리 등잔으로 바꿨다. 던전 네 구역(A 물길·B 창고·C 감옥·D 저택 깊은 곳) 가운데 참고 그림은 D다. 지금 전투가 가장 많이 날 D를 먼저 뽑는다.

**13. 저택 깊은 곳 예배당 (D 구역 9~12번 방)** → `bg-manor.png`

```
hidden gothic chapel deep beneath a lord's manor, dark grey stone block walls with tall pointed gothic arches and a central arched altar niche, a stone altar carved with a skull and folded wings, rows of tall white candles burning on brass stands and wall ledges, small skull ornaments set into the stonework, deep red banners with a gold-embroidered lord's crest hanging between the arches, a long blood-red carpet with gold trim running sideways across the floor, small colored glass oil lamps in red and green, black flagstone floor in the foreground, oppressive and sacred, cold stone and warm candlelight, dark red and gold accents, side-view 2D RPG battle background, eye-level camera, flat open floor across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, no sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, sci-fi, machinery, eagle
```

**14. 지하 물길 (A 구역 1~4번 방)** → `bg-sewer.png`

```
old vaulted sewer tunnel beneath a manor, mossy grey brick arches, a channel of dark still water running along the back, rusty drain pipes and iron grates, green slime dripping down the walls, cobwebs and rotten wooden crates at the edges, a few torches in iron brackets, wet stone walkway floor in front, damp and cold, green and grey tones, side-view 2D RPG battle background, eye-level camera, flat open floor across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, no sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, sci-fi, machinery, eagle
```

**15. 지하 감옥 (C 구역 6~8번 방)** → `bg-prison.png`

```
manor dungeon prison corridor, rough dark stone walls with heavy iron-barred cells on both sides, rusted chains and shackles hanging from the walls, burning torches in iron brackets, piles of rubble and old straw, creeping vines and cobwebs in the corners, worn flagstone floor in front, grim and silent, side-view 2D RPG battle background, eye-level camera, flat open floor across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, no sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, sci-fi, machinery, eagle
```

## 실내

**12. 여관 술집 홀** → `bg-tavern.png`

```
interior of a medieval stone tavern hall seen from the side, long wooden tables and benches pushed against the walls, a big stone hearth with a low fire at the back wall, barrels, hanging pots and dried herbs, candle chandeliers, wide wooden plank floor in front, warm dim light, side-view 2D RPG battle background, eye-level camera, flat open ground across the bottom fifth of the image, empty open space in the middle for fighters, main scenery kept in the middle band, clean bold black ink lineart, flat cel shading, hand-drawn dark fantasy comic illustration, muted earthy colors, no sky --ar 16:9 --style raw --no people, characters, animals, text, frame, border, pixel art, glow
```

---

2026-12-17: 위 장소 16곳 그림을 모두 들였다(`art/combat/bg/bg-<이름>.jpg`, 원본 PNG는 `art/배경/`). 광산 바깥 그림은 `bg-quarry`(광산 둘레 6칸)로 쓴다. 장소 고르기는 `combat/duelBackdrop.ts`.

그림을 `art/combat/bg/`에 넣으면 시험장 `battle.html?bg=<이름>`에서 바로 보인다. 시간(노을·밤) 색 덮기는 `battle.css .bt-backdrop`이 이미 한다. 마을 싸움에 잇는 것(장소 판정)은 `combat/duel.ts domView`의 `backdrop` 줄에 더한다. 그림이 없는 장소는 CSS로 그린 바위고원(`.bt-sky·.bt-ridge·.bt-rock`)이다.
