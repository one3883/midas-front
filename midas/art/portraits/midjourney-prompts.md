# 초상화 미드저니 프롬프트

뽑은 그림은 `art/portraits/src/`에 넣고 `node scripts/pixelate-portraits.mjs`를 돌린다.
결과는 `art/portraits/out/`에 80×80 · 32색 · 같은 청록 배경으로 나온다(모아 보기: `preview.png`).

## 0. 먼저 할 일: 화풍 고정
1. `src/01.png`(파란 머리)와 마음에 드는 그림 1~2장(예: `02`, `13`)을 미드저니에 올려 이미지 URL을 얻는다
2. 아래 프롬프트의 `<SREF>` 자리에 그 URL들을 띄어쓰기로 넣는다
3. 화풍이 너무 세게 따라오면 `--sw`를 낮추고(150), 약하면 높인다(400)

## 공통 꼬리말 (모든 프롬프트 끝에 붙는다)
```
anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```
- `no scenery`, `--no ... scenery`: 배경에 벽·나무·나비가 들어가면 정리 스크립트가 다 못 지운다(지금 4·7·15번처럼)
- `glow`: 평소에는 아무도 빛나지 않는다(규칙 47). 빛나는 눈·몸이 나오면 버린다

## 1. 마을 주민 (등잔주 농촌, 대부분 20세 얼굴)
중괄호는 미드저니 순열 기능이다. 경우의 수만큼 따로 생성된다.
요금제마다 한 번에 돌릴 수 있는 수가 다르니, 한도를 넘으면 중괄호 안을 줄인다.

**농부·흙꾼**
```
young {man, woman}, about 20 years old, {sunburned, pale, olive, dark brown} skin, {short messy, tied back} {dark brown, black, sandy} hair, plain linen tunic with a {brown leather vest, rough work apron}, farmer of a medieval farming village, tired but gentle expression, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

**강꾼 (토석 계열, 한쪽 팔이 돌로 굳은 사람)**
```
young {man, woman}, about 20 years old, broad shoulders, one forearm turned to grey stone, wet grey work coat, {shaved, short} {black, ash brown} hair, river worker, stern face, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

**상인·행상**
```
young {man, woman}, about 20 years old, {yellow, faded red} wool doublet, coin pouch on a strap, {curly, neat} {auburn, black} hair, sly friendly smile, merchant of a medieval village market, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

**경비병**
```
young {man, woman}, about 20 years old, dented iron breastplate over grey padded jacket, {short cropped, tied back} {black, dark brown} hair, {bored, alert} expression, town guard, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

**헌터·상단 호위**
```
young {man, woman}, about 20 years old, scarred cheek, worn red leather armor, hooded travel cloak, {wild, braided} {black, rust red} hair, hard eyes, monster hunter, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

**교사·보온석 관리인·징세관**
```
young {man, woman}, about 20 years old, calm experienced eyes, {purple scholar robe, orange work vest with heavy gloves, purple official doublet with a ledger}, neat {black, grey-brown} hair, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

## 2. 미형 캐릭터 (같은 반 친구, 주요 인물)
```
beautiful young {man, woman}, 19 years old, delicate face, {long straight, short layered, wavy shoulder-length} {black, navy blue, silver white, chestnut} hair, {plain school uniform tunic with white collar, simple linen shirt and dark vest, hooded traveler cloak}, {soft smile, cold stare, shy look}, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```
경우의 수가 많으니(2×3×4×3×3) 한 번에 다 돌리지 말고 중괄호를 하나씩 고정해서 나눠 돌린다.

## 3. 옛 세대 (늙은 몸, 몇 장만)
연방 건국 전에 나이 든 채 미다스를 받은 사람만 늙은 얼굴이다(규칙 49). 마을에 한두 명이면 충분하다.
```
old {man, woman}, deep wrinkles, {grey beard, white hair in a bun}, faded {brown, grey} wool coat, sharp knowing eyes, village elder, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, butterflies, text, frame, scenery
```

## 고를 때 기준
- 수염·주름이 깊은 얼굴은 옛 세대 몫이다. 20세 주민 프롬프트에서 늙어 보이게 나오면 버리거나 옛 세대로 돌린다
- 옆모습·뒷모습(지금 7번처럼)은 대화창에서 어색하다. 정면이나 살짝 비스듬한 것만 고른다
- 파일 이름에 태그를 단다: `성별_머리색_직업_번호.png` (예: `f_black_farmer_01.png`). 나중에 인물이 생길 때 태그로 골라 배정한다
