# 초상화 미드저니 프롬프트

**옛 문서다.** 지금 뽑을 초상화는 [지금 뽑을 그림](../prompts-now.md), 경비병·기사·징세관·마법사 등은 [나중에 뽑을 초상화](prompts-later.md), 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)이 최신이다.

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

## 4. 마법사·기사·궁수와 영주 (베이직용)

원하는 인물의 코드 블록 한 줄을 그대로 복사해 한 번씩 생성한다. 마법사·기사·궁수는 각각 다른 주민 후보이고, 영주는 마을 회장 역할을 맡는 한 명이다. 영주 후보 이미지 중 한 얼굴을 골라 계속 사용한다.

**마법사 · 유물 지팡이**

```text
young woman mage, short black curls, crooked felt hat, faded plum mantle, carved relic staff beside one cheek, curious half smile, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**마법사 · 냉기 변환**

```text
young man frost mage, sandy undercut, high blue wool collar, one bare finger turning to cloudy ice beside his cheek, focused eyes, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**마법사 · 유물 팔찌**

```text
young woman mage, deep brown skin, copper braids, indigo hood folded back, broad engraved relic bracelet held at her collar, steady gaze, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**기사 · 철의 기사**

```text
young knight, close cropped black hair, slate blue tabard, bare iron knuckles resting against a battered steel breastplate, quiet patient eyes, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**기사 · 방패 기사**

```text
young woman knight, dark brown skin, short coiled hair, squared pauldrons, upper rim of a blue heater shield below one shoulder, level gaze, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**기사 · 기마 기사**

```text
young man cavalry knight, auburn hair tied low, open riding helm pushed back, burgundy neck scarf and mail collar, easy crooked smile, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**궁수 · 숲 사냥꾼**

```text
young woman archer, chestnut braid, moss green hood folded back, curved yew bow beside her shoulder, watchful brown eyes, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**궁수 · 성벽 파수꾼**

```text
young man archer, shaved head, ochre quilted collar, three white arrow fletchings above one shoulder, narrow alert eyes, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**궁수 · 길잡이**

```text
young woman scout archer, windburned cheeks, short ash blond hair, rust red headwrap, dark feathered arrows over one shoulder, quick grin, looks about 20, anime pixel art dialogue portrait, front facing bust, dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, sparkles, scenery, text, frame
```

**영주 · 등잔주 마을 대표, 옛 세대의 노검사 한 명**

```text
elderly village lord and master swordsman resembling Genryusai Shigekuni Yamamoto from Bleach, bald head, crossed scars on his forehead, heavy white brows over narrow watchful eyes, long white beard bound near the tip, broad shoulders beneath a black wrap robe and dark plum mantle fastened with a bronze wheat sheaf clasp, one weathered hand resting lightly on the hilt of his sheathed sword, chin lowered, utterly still, anime pixel art dialogue portrait, front facing bust, bold dark navy outlines, cool muted colors, solid muted teal background --ar 1:1 --no glow, flames, scenery, text, frame
```

## 5. 전투 전신 그림 (옆에서 보는 줄 세우기 전투용)

- 정한 것(2026-12-12): **우리 편은 화면 왼쪽에 서서 오른쪽을 본다. 전신.** 적은 오른쪽에 서서 왼쪽을 본다
- 초상화를 참조 이미지(`--cref` 또는 옴니 참조)로 넣고 뽑는다. 미드저니 파일 이름에는 새 프롬프트만 남아 원래 초상화를 알 수 없으므로, 받은 그림은 **원래 초상화 폴더 이름과 같은 폴더**에 넣거나 파일 이름 앞에 원래 초상화의 고유번호 앞 8자리를 붙인다(예: `0d222c53_전신.png`)
- 단색 배경으로 뽑아야 배경을 지울 수 있다. 빛나는 눈·몸은 버린다(규칙 47)

우리 편 꼬리말:

```
full body, standing in profile facing right, three-quarter side view, feet visible, idle combat stance, anime style pixel art, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 2:3 --style raw --sw 250 --no glow, sparkles, text, frame, scenery, cropped feet
```

적 꼬리말은 `facing right`를 `facing left`로 바꾼다.

## 고를 때 기준

- 수염·주름이 깊은 얼굴은 옛 세대 몫이다. 20세 주민 프롬프트에서 늙어 보이게 나오면 버리거나 옛 세대로 돌린다
- 옆모습·뒷모습(지금 7번처럼)은 대화창에서 어색하다. 정면이나 살짝 비스듬한 것만 고른다
- 파일 이름에 태그를 단다: `성별_머리색_직업_번호.png` (예: `f_black_farmer_01.png`). 나중에 인물이 생길 때 태그로 골라 배정한다

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장)새 파일명 (성별*머리색*직업\_번호.png)...\_bcd94e88-...\_3.jpg남성 · 흑발 · 흰 셔츠, 갈색 조끼, 대각선 가방 끈m_black_carrier_01.png ...\_4257f1f8-...\_2.jpg남성 · 갈색 머리 · 깃 셔츠, 누빔 갈색 조끼m_brown_farmer_01.png ...\_8a1f5175-...\_1.jpg여성 · 흑발 단발 · 흰 상의, 갈색 조끼 끈f_black_farmer_01.png ...\_58e55043-...\_0.jpg여성 · 갈색 단발 · 뺨의 그을음, 밝은 작업 앞치마f_brown_artisan_01.png ...\_7922401f-...\_3.jpg남성 · 갈색 머리 · 회색 두건(망토), 어깨끈m_brown_carrier_01.png ...\_7922401f-...\_2.jpg남성 · 갈색 머리 · 흰 셔츠, 갈색 작업 조끼m_brown_farmer_02.png ...\_58bc7d13-...\_1.jpg남성 · 갈색 머리 · 흙 묻은 작업복, 멜빵, 어깨의 광석/짐m_brown_miner_01.png ...\_afb9b1c2-...\_0.jpg여성 · 갈색 단발 · 작업용 멜빵 상의, 금속/광석 도구f_brown_miner_01.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_a2b367e1-...\_0.jpg여성 · 흑발 단발 · 회색 제복, 돌로 변환된 오른팔f_black_guard_01.png ...\_7a0b45b9-...\_2.jpg남성 · 흑발 스포츠머리 · 회색 제복, 돌로 변환된 오른팔m_black_guard_01.png ...\_a2b367e1-...\_3.jpg여성 · 흑발 단발 · 회색 제복, 뺨 흉터, 돌로 변환된 팔뚝f_black_guard_02.png ...\_62ed4a3f-...\_3.jpg여성 · 갈색 단발 · 흰 작업복 셔츠, 갈색 멜빵f_brown_farmer_01.png ...\_15e79c67-...\_0.jpg여성 · 갈색 웨이브 · 천 두건, 갈색 조끼f_brown_artisan_02.png ...\_d3bba67f-...\_2.jpg여성 · 금발(모래색) · 둥근 안경, 밝은 앞치마f_blonde_scholar_01.png ...\_bbdf89ed-...\_2.jpg남성 · 금발(모래색) · 둥근 안경, 흰 셔츠와 조끼m_blonde_scholar_01.png ...\_cdbf0b0a-...\_0.jpg여성 · 묶은 흑발 · 창백한 피부, 뺨 흉터, 가죽 어깨끈f_black_hunter_01.png ...\_b92f79aa-...\_3.jpg여성 · 갈색 숏컷 · 단정한 셔츠, 패턴 앞치마f_brown_merchant_01.png ...\_25829fb4-...\_3.jpg여성 · 갈색 숏컷 · 흰 블라우스, 짙은 갈색 조끼f_brown_merchant_02.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_0d222c53-...\_3.jpg남성 · 흑발 삭발 · 회색 깃 제복, 돌로 변환된 오른팔m_black_guard_02.png ...\_0d222c53-...\_2.jpg남성 · 흑발 삭발 · 회색 제복, 땀방울, 돌로 변환된 오른팔m_black_guard_03.png ...\_0d222c53-...\_1.jpg남성 · 흑발 삭발 · 회색 제복, 땀방울, 거친 돌 질감 오른팔m_black_guard_04.png ...\_7a0b45b9-...\_3.jpg남성 · 흑발 짧은 머리 · 가슴 포켓 제복, 뺨 상처, 돌 오른팔m_black_guard_05.png ...\_7a0b45b9-...\_1.jpg남성 · 흑발 가르마 · 회색 셔츠, 흰색 배경, 돌로 변환된 왼팔m_black_guard_06.png ...\_7a0b45b9-...\_0.jpg남성 · 흑발 앞머리 · 하이칼라 제복, 땀방울, 돌 오른팔m_black_guard_07.png ...\_581a9ef3-...\_3.jpg여성 · 흑발 삭발 · 회색 깃 제복, 돌로 변환된 왼팔f_black_guard_03.png ...\_581a9ef3-...\_2.jpg여성 · 흑발 삭발 · 가슴 포켓 제복, 이마·뺨 상처, 돌 오른팔f_black_guard_04.png ...\_581a9ef3-...\_0.jpg여성 · 흑발 삭발 · 후드형 회색 제복, 땀방울, 돌 오른팔f_black_guard_05.png ...\_581a9ef3-...\_1.jpg여성 · 흑발 삭발 · 가슴 포켓 제복, 땀방울, 돌 오른팔f_black_guard_06.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_2df5640a-...\_2.jpg여성 · 연갈색 단발 · 뺨 흉터, 회색 제복, 돌 오른팔f_brown_guard_01.png ...\_2df5640a-...\_1.jpg여성 · 연갈색 단발 · 가슴 포켓 제복, 돌 오른팔f_brown_guard_02.png ...\_2df5640a-...\_0.jpg여성 · 연갈색 단발 · 짙은 회색 제복, 거친 돌 주먹f_brown_guard_03.png ...\_656d5f7e-...\_0.jpg여성 · 연갈색 반삭발 · 땀방울, 회색 제복, 돌 오른팔f_brown_guard_04.png ...\_656d5f7e-...\_2.jpg여성 · 연갈색 삭발 · 이마·뺨 상처, 회색 제복, 돌 오른팔f_brown_guard_05.png ...\_656d5f7e-...\_3.jpg여성 · 연갈색 삭발 · 땀방울, 가슴 포켓 제복, 돌 오른팔f_brown_guard_06.png ...\_5582a5ec-...\_0.jpg남성 · 연갈색 짧은 머리 · 하이칼라 밝은 외투, 돌 오른팔m_brown_guard_01.png ...\_5582a5ec-...\_1.jpg남성 · 연갈색 가르마 · 회색 제복, 돌 어깨·팔뚝m_brown_guard_02.png ...\_5582a5ec-...\_2.jpg남성 · 연갈색 5:5 가르마 · 가슴 포켓 제복, 돌 오른팔m_brown_guard_03.png ...\_5582a5ec-...\_3.jpg남성 · 연갈색 짧은 머리 · 땀방울, 회색 제복, 돌 오른팔m_brown_guard_04.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_3e02dfa3-...\_2.jpg남성 · 갈색 머리 · 베이지 셔츠, 갈색 작업 앞치마m_brown_artisan_01.png ...\_3e02dfa3-...\_1.jpg남성 · 갈색 머리 · 흰 셔츠, 짙은 회색 작업 멜빵·광석 도구m_brown_miner_02.png ...\_3e02dfa3-...\_0.jpg남성 · 갈색 머리 · 흰 셔츠, 밝은 천 앞치마m_brown_artisan_02.png ...\_62ed4a3f-...\_3 (1).jpg여성 · 갈색 단발 · 흰 작업복, 갈색 멜빵 (2차 f_brown_farmer_01 중복)중복 파일 (삭제 권장) ...\_62ed4a3f-...\_2.jpg여성 · 갈색 단발 · 크림색 셔츠, 갈색 체크 조끼f_brown_farmer_02.png ...\_62ed4a3f-...\_1.jpg여성 · 갈색 단발 · 깃 셔츠, 대각선 가죽 가방 끈f_brown_carrier_01.png ...\_53aa4ec4-...\_3.jpg여성 · 갈색 단발 · 작업용 앞치마 상의, 좌측 하단 금속 도구f_brown_miner_02.png ...\_53aa4ec4-...\_2.jpg여성 · 갈색 단발 · 베이지 셔츠, 짙은 멜빵, 하단 곡식·풀 표현f_brown_farmer_03.png ...\_53aa4ec4-...\_1.jpg여성 · 갈색 단발 · 베이지 셔츠, 밝은 공방 앞치마f_brown_artisan_03.png ...\_2df5640a-...\_3.jpg여성 · 연갈색 단발 · 회색 경비병 제복, 돌로 변환된 오른팔f_brown_guard_07.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_b805e5fa-...\_0.jpg남성 · 묶은 흑발 · 창백한 피부, 뺨 흉터, 흰 작업 앞치마m_black_artisan_01.png ...\_cdbf0b0a-...\_2.jpg여성 · 묶은 흑발 · 창백한 피부, 뺨 흉터, 가죽 대각선 끈f_black_hunter_02.png ...\_8f9f5501-...\_2.jpg여성 · 묶은 흑발 · 창백한 피부, 뺨 흉터, 밝은 공방 앞치마f_black_artisan_01.png ...\_8f9f5501-...\_3.jpg여성 · 묶은 흑발 · 창백한 피부, 뺨 흉터, 베이지 상의·흰 앞치마f_black_artisan_02.png ...\_a1e1c93f-...\_0.jpg남성 · 짙은 갈색 웨이브 · 흰 천 두건, 깃 셔츠와 갈색 조끼m_brown_merchant_01.png ...\_15e79c67-...\_0 (1).jpg여성 · 짙은 갈색 웨이브 · 천 두건, 갈색 조끼 (2차 f_brown_artisan_02 중복)중복 파일 (삭제 권장) ...\_ae65abe5-...\_3.jpg여성 · 짙은 갈색 웨이브 · 흰 천 두건, 베이지 셔츠·짙은 앞치마f_brown_artisan_04.png ...\_af690a91-...\_3.jpg남성 · 갈색 짧은 머리 · 흰 셔츠, 갈색 조끼, 짙은 옷깃m_brown_farmer_03.png ...\_af690a91-...\_2.jpg남성 · 갈색 짧은 머리 · 흰 브이넥 셔츠, 갈색 작업 조끼m_brown_farmer_04.png ...\_af690a91-...\_0.jpg남성 · 갈색 짧은 머리 · 흰 셔츠, 갈색 조끼m_brown_farmer_05.png

원본 파일명 (끝자리 ID)판별 특징 (성별 · 머리색 · 복장 및 외형)새 파일명 (성별*머리색*직업\_번호.png)...\_0ec967f4-...\_3.jpg남성 · 단정한 갈색 머리 · 베이지 셔츠, 얼룩무늬 공방 앞치마m_brown_artisan_03.png ...\_25829fb4-...\_0.jpg여성 · 단정한 갈색 숏컷 · 흰 블라우스, 버클 달린 짙은 갈색 조끼f_brown_merchant_03.png ...\_b92f79aa-...\_2.jpg여성 · 단정한 갈색 숏컷 · 베이지 상의, 대각선 가방 어깨끈f_brown_carrier_02.png

## 5. 도적·몬스터 초상화 (전투·조우용)

대화창·상태창 규격(`1:1` 흉상, 단색 청록 배경)으로 뽑는 적·몬스터 초상화다. 스타일 참고(`<SREF>`)는 0장 기준과 같다.

**도적 (남 · 여)**

```text
lean road bandit, ragged dark hood, dirty cloth scarf covering the lower face, hard scarred eyes, patched pale linen collar, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, sparkles, text, frame, scenery
```

**지팡이 도적 (도적 우두머리)**

```text
wiry bandit leader, hood pushed back, scarred weathered face, cold arrogant stare, patched dark coat over a pale linen shirt, top of an iron-tipped wooden staff beside one shoulder, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, lightning, sparkles, text, frame, scenery
```

**곰 · 들개 · 독사 · 큰사슴**

```text
huge shaggy dark brown bear head and hunched shoulders, scarred snout, small fierce eyes, teeth slightly bared, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, text, frame, scenery
```

```text
gaunt feral grey-brown wild dog head and neck, torn ear, snarling bared fangs, fierce yellow eyes, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, text, frame, scenery
```

```text
coiled dark olive venomous viper head and raised neck, black diamond scales, slit eyes, forked tongue, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, text, frame, scenery
```

```text
huge dark brown forest moose head and broad palmate antlers, shaggy neck, wary dark eyes, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, text, frame, scenery
```

**여섯다리 짐승 · 뒤틀린 자 (단단한·무른·원거리)**

```text
fierce dark charcoal-brown six-legged predator monster head and horned wolf-like skull face, twin scarred shoulders, grimacing fangs, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, text, frame, scenery
```

```text
twisted humanoid aberration, half the face and shoulder encased in cracked rough grey granite stone armor, hollow desperate eyes, anime style pixel art portrait, bust shot, front facing, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, glowing eyes, text, frame, scenery
```

```text
twisted humanoid aberration, half the face and shoulder melting into thick dark mud and tar-like clay, sunken haunted eyes, anime style pixel art portrait, bust shot, front facing, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, glowing eyes, text, frame, scenery
```

**호수 생물 (개구리인간·큰문어·상어)**

```text
hunched amphibious frogfolk warrior bust, mottled dark olive skin, wide slit eyes, rusted harpoon tip beside shoulder, anime style pixel art portrait, bust shot, front facing, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, water, text, frame, scenery
```

```text
colossal dark abyssal kraken head and eyes, scarred bulbous mantle and writhing tentacle tips framing the lower edge, anime style pixel art portrait, bust shot, front facing, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, water, text, frame, scenery
```

```text
scarred freshwater lake shark head and gill slits, jagged teeth, fierce dark eye, anime style pixel art portrait, bust shot, three-quarter front view, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --ar 1:1 --style raw --sw 250 --no glow, water, text, frame, scenery
```
