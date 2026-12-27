# 이야기 삽화 미드저니 프롬프트

**옛 문서다.** 지금 컷씬을 바꾸거나 새로 뽑는 프롬프트는 [지금 뽑을 그림](../prompts-now.md), 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다(2026-12-28). 아래의 `--oref` 안내는 이제 쓰지 않는다.

대화창 위에 크게 띄우는 그림(`ui/storyArt.ts`). 미드저니 PNG 1456×816(16:9)을 ffmpeg로 webp(품질 85)로 줄여 `art/story/<이름>.webp`에 둔다.
화풍은 철의 기사 손 그림(`iron-hand-*.webp`)과 같다: 굵은 먹선, 빗금 그림자, 가라앉은 색의 어두운 판타지 애니.

## 클라라가 뒤틀리는 장면과 오른팔에 묶이는 장면 (프롤로그 4장, 코드 `ch5`)

`prologue.md` 4장: 철의 기사가 미다스 구슬을 녹여 클라라의 손바닥을 긋는다 → 살갗이 하늘빛으로 번쩍이며 점토로 갈라진다(뒤틀리는 순간에는 온몸이 빛난다, 규칙 57) → 빛이 꺼지고 짐승이 된다 → 철의 기사가 쇠사슬을 녹여 늘여 뒤틀린 클라라를 미카의 잘린 오른팔 자리에 감아 묶는다. "평생 같이 있어라."

- 클라라: 짧고 부스스한 분홍 머리를 짙은 회색 리본으로 양쪽 묶고, 붉은 두건 숄을 걸친 열아홉 살 여자. 재질은 제트점토(빛은 하늘빛).
- 미카: 부스스한 검은 머리, 검은 옷의 열아홉 살 남자. 쇠사슬에 묶여 있고 오른팔은 이미 잘렸다.
- 철의 기사: 기사단에서 쫓겨난 담임. 쇠 재질이고 숙련자라 쇠를 다룰 때 녹슨 붉은 쇳빛이 잠깐만 번쩍인다(규칙 58).
- 뒤틀린 클라라 = 오른팔: 전투 그림(`art/combat/hero/hero-m-01-*.png`)과 같게, 짙은 잿빛 점토 판이 비늘처럼 겹친 팔이고 판 사이로 붉은 살이 비친다. 손은 굵은 점토 손가락. 손목에 클라라의 짙은 회색 리본이 감겨 남는다(10장·되돌리기에서 알아보는 그 머리끈).
- 인물을 맞추려면 클라라·미카 그림을 `--oref`(또는 `--cref`)로 붙인다. 화풍은 끝의 `--sref`를 그대로 둔다.
- 피는 손바닥의 가는 선 하나와 붕대 정도로만 둔다(미드저니가 잔혹한 낱말을 막는다. "severed" 대신 "bandaged stump").

### 1. 하늘빛으로 갈라지는 순간 → `clara-twist-glow.webp`

```
dark fantasy anime story illustration, a cramped stone cellar at night lit by one oil lamp, a nineteen-year-old girl with short messy pink hair tied in two small bunches with dark grey ribbons and a red hooded shawl kneels on the floor, her palm cut by a thin line, intense sky-blue light bursting out from cracks spreading across her skin as her arm and cheek split into dark grey clay plates, her head thrown back mid-scream, pink hair lifting in the glow, in the background a tall man in a dark coat with an iron hand steps back holding a small melted glass bead, a black-haired young man chained to the wall watches in horror, cinematic wide shot, heavy black ink lineart, cross-hatching shadows, muted colors with the sky-blue glow as the only bright light --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

### 2. 빛이 꺼진 뒤 짐승이 된 클라라 → `clara-twist-beast.webp`

```
dark fantasy anime story illustration, the same stone cellar now dark after the light has died, a twisted creature crouches low on all fours where the girl was, its body armored in overlapping dark slate-grey clay plates with raw red flesh showing in the seams, small vents along its back leaking faint pale vapor, a torn red hooded shawl still caught on its shoulders and a dark grey ribbon tangled in a tuft of pink hair on its head, blank animal eyes, jaws open in a beastly howl, scattered dark clay shards on the floor, the chained black-haired young man in the foreground seen from behind, his right sleeve empty and bandaged at the shoulder, low angle, heavy black ink lineart, cross-hatching shadows, muted cold colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, glow
```

### 3. 쇠사슬을 녹여 감아 묶는다 → `clara-bind-chains.webp`

```
dark fantasy anime story illustration, a tall stern man in a dark coat presses his iron hand against a heavy iron chain, the chain softening and stretching like hot wax with a brief rusty red glint, winding the chain around a writhing creature of dark slate-grey clay plates and red flesh seams, pulling it tight against the bandaged right shoulder stump of a kneeling black-haired young man who grits his teeth in pain, the creature's body coiling and narrowing into the shape of an arm as the iron bands close over it, a tattered red shawl and a dark grey ribbon caught in the coils, stone cellar, oil lamp light, dramatic close shot, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, extra limbs
```

### 4. 묶인 오른팔, "평생 같이 있어라" → `clara-bind-arm.webp`

```
dark fantasy anime story illustration, close-up of a black-haired young man in torn black clothes staring at his new right arm in shock, the arm is a living limb of overlapping dark slate-grey clay plates with raw red flesh glowing faintly between the seams, thick clay fingers twitching on their own, bands of warped iron chain fused around the shoulder where it joins his body, a dark grey hair ribbon tied around the clay wrist, the hand slowly curling as if it has its own will, behind him out of focus the silhouette of a tall man in a dark coat turning away toward the stairs, stone cellar, cold dim light, heavy black ink lineart, cross-hatching shadows, muted colors --ar 16:9 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no text, gore, cute, chibi, pixel art, glow, extra limbs
```

들인 그림 (2026-12-17): 넷 다 `art/story/clara-*.webp`(ffmpeg `-c:v libwebp -q:v 85`, `-quality`는 화질이 아니라 낮게 나온다). 원본은 git 밖 `art/story/src/`.

## 오프닝 그림 (2026-12-25)

게임을 켜면 나오는 그림 이야기(`src/game/ui/opening.ts`). 사용자가 미드저니·제미나이로 뽑아 고쳤다. `art/story/intro-*.webp`, 원본은 git 밖 `art/story/src/intro-*.png`.

`river` 강 · `bead` 구슬 · `market` 시장 · `judgment` 심판 · `axe` 도끼 · `cheer` 환호 · `flight` 비행 · `cup` 찻잔과 선생님 · `beast` 괴물 · `chains` 사슬 · `arm` 오른팔 · `house` 버려진 집
