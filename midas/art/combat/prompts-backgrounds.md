# 마을 전투 배경 프롬프트 (미드저니)

대치 전투 화면(`battle.html`) 뒤에 깔 배경이다. 장면 칸은 화면 위쪽 66%라 가로:세로가 약 8:3이다(`battle.css .bt-scene`).
인물은 바닥 아래쪽 14% 높이에 서고, 가운데에서 왼쪽에 우리 편 1~4번, 오른쪽에 적 1~4번 칸이 있다. 그래서 배경은 **옆에서 본 눈높이 구도, 아래 4분의 1은 평평한 바닥, 가운데는 비워 둔다.**
시간(낮·노을·밤)과 비·눈은 게임이 색을 덮어 바꾸므로 배경은 **흐린 낮**으로 뽑는다. 계절은 게임이 시작하는 가을을 먼저 뽑는다.

## 쓰는 법 (미드저니 웹 v9)

1. 첫 장은 **스타일 칸을 비우고** raw만 켜서 뽑는다. 인물 그림을 스타일로 걸면 배경에 사람이 섞여 나온다.
2. 마음에 드는 배경 한 장이 나오면 그 그림을 **스타일** 칸에 두고 나머지 장소를 뽑는다. 장소끼리 붓질과 색이 맞는다.
3. 받은 그림은 `art/combat/bg/bg-<이름>.png`로 모은다(이름은 아래 표).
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

## 공통 꼬리

모든 줄 끝에 이미 붙어 있다.

```
wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

---

## 성 안

**1. 분수 광장·장터** → `bg-plaza.png`

```
medieval walled town square, a weathered stone fountain far in the background center, closed wooden market stalls with faded canvas awnings on both sides, half-timbered stone houses behind, cobblestone ground, scattered straw and crates at the edges, autumn leaves on the stones, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**2. 성 안 돌길 골목** → `bg-alley.png`

```
narrow medieval alley between tall stone and timber houses, shuttered windows, hanging wooden shop signs, rain barrels and stacked firewood against the walls, worn cobblestone ground, autumn leaves in the gutters, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**3. 주인공 집 앞 밭** → `bg-farm.png`

```
small thatched-roof cottage with whitewashed walls on the left, a stone well with a wooden crank, a small tilled field with dark soil rows in front, the rest of the field overgrown with weeds, stones and old stumps, a low stone wall and the town wall far behind, autumn, bare dirt ground, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**4. 마을 회관 해자 앞** → `bg-moat.png`

```
grim stone keep of a small lord with square towers in the background, a dark water moat running across the middle distance, a low stone bank and iron railing, trampled grass and gravel ground in front, autumn, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

## 성 밖

**5. 남문 밖 성벽 길** → `bg-southgate.png`

```
outside a medieval town wall, tall grey stone wall with a heavy wooden gate and iron studs on the left, a packed dirt road running sideways along the wall, dry grass, broken cart wheel and fence posts at the edges, open cracked wasteland far on the right horizon, autumn, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**6. 가을빛 구릉 (남서)** → `bg-hills.png`

```
rolling autumn hills with golden grass, huge old red maple trees on the left and right edges, a worn trade road crossing sideways, low rocky outcrops, distant hills under a pale sky, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**7. 고대 단풍 숲·무덤 터 (남동)** → `bg-forest.png`

```
ancient autumn forest of enormous gnarled maple trees, thick roots over the ground, a few tilted old grave stones and wooden grave markers between the trunks, fallen red leaves covering the forest floor, dim light through the canopy, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**8. 바이킹 영지 강가 (북서)** → `bg-river.png`

```
riverbank of a wide river whose water shimmers in iridescent rainbow colors, a rough wooden bridge on the right, longhouse roofs with carved dragon gables behind, pine trees, wooden fishing pier posts, muddy pebble shore in front, autumn, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

**9. 요정의 심연 호숫가 (북동)** → `bg-lake.png` (호수가 스스로 빛나므로 `glow`를 막지 않는다)

```
shore of a deep still lake whose water glows faintly teal from below, a thin waterfall far in the background, willow trees with drooping branches, mossy stones and pale mushrooms at the edges, soft damp ground in front, autumn, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, vanishing point road
```

**10. 바위고원 꼭대기 (숲의 왕 자리)** → `bg-plateau.png`

```
top of a rocky plateau hunting ground, broken grey boulders and moss on both sides, the edge of a cliff with a stone staircase on the far left, a giant elven treehouse built into a huge tree far in the background right, wind-bent grass, flat bare rock ground in front, autumn, wide side-view battle background for a 2D turn-based RPG, eye-level camera, flat open ground strip across the bottom quarter, empty open space in the middle for fighters, no people, no animals, heavy black ink outlines, gritty dark fantasy anime art style, muted colors, deep shadows, overcast neutral daylight --ar 8:3 --style raw --no people, characters, animals, text, frame, border, pixel art, glow, vanishing point road
```

---

받은 배경을 게임에 잇는 일(장소마다 배경 고르기, 시간·날씨 색 덮기)은 그림을 받은 뒤에 한다. 지금 시험장 배경은 CSS로 그린 바위고원(`battle.css .bt-sky·.bt-ridge·.bt-rock`)이다.
