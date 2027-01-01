# 새 이야기 인물 · 초상화 셋과 전투 그림 하나

**초상화 셋도 골라 게임에 넣었다**(2027-01-01).

**4번 멜키오르 전투 대기는 끝났다**(2027-01-01 사용자가 고름). 손 위에 마법진을 더하는 5번은 쓰지 않기로 해서 지웠다.

2027-01-01 사용자 요청. 생김새는 [주민 표](../../docs/residents.md)와 지금 게임의 머리색에 맞춰 Claude가 적은 제안이다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다.

- 상자 하나를 통째로 붙인다. 스타일 칸과 편집 칸은 비워 둔다.
- 초상화를 먼저 고른다. 받은 이름을 지우지 말고 앞말만 붙여 `art/portraits/src/new/`에 넣는다. 전투 그림은 `art/combat/idle/`에 넣는다.
- 떠돌이 학자는 [나중에 뽑을 초상화](prompts-later.md)에 있던 글 대신 여기 것을 쓴다.
- 약초꾼의 집 네 사람은 [따로](../combat/prompts-odd-house.md) 있다.

## 1. 셀린 · 초상화 → 받은 이름 앞에 `celine-`

영주의 딸. 웃고 있지만 선을 긋는 얼굴이다. 목에 건 작은 거울은 거울 유리 재질과 등 뒤를 살피는 버릇에서 가져온 제안이다.

```text
beautiful young woman, looks about 20, long straight silver hair with one thin side braid, pale grey eyes, composed polite face with a faint guarded closed-mouth smile, elegant but plain slate blue dress with a high white collar, dark navy shawl, a small round silver mirror hanging from a thin chain at her chest, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, crown, tiara, armor --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

## 2. 멜키오르 · 초상화 → 받은 이름 앞에 `melchior-`

마법사 저택 당주. 나긋나긋하고 권태롭다. 늙은 티, 벗겨지는 살갗, 흉터가 보이면 비밀이 드러나므로 버린다.

```text
handsome young man, looks about 20, long glossy black hair tied in a low ponytail over one shoulder, flawless pale skin, languid half-lidded dark eyes, faint bored closed-mouth smile, black high-collared robe with thin silver embroidery, white inner collar, heavy dark cloak with a silver clasp, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, wrinkles, scars, peeling skin, beard, crown --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

## 3. 떠돌이 학자 · 노인 초상화 → 받은 이름 앞에 `scholar-`

2027-01-01 사용자 결정으로 옛 세대 노인이 되었다. 젊은 얼굴로 고른 그림(d81e2b59)은 쓰지 않는다. 겉옷·붕대·약병·비뚤어진 웃음은 그대로 둔다. 인자한 할아버지로 나오면 버린다.

```text
dangerous charismatic old man, looks about 65, deep wrinkles, gaunt sharp face with sunken cheeks, long ash grey hair streaked with white tied loosely back with loose strands falling over one eye, rough short grey stubble, narrow piercing amber eyes with dark circles, one corner of the closed mouth raised in a crooked knowing smirk, chin slightly raised, frayed black high-collared coat worn open over a stained dark shirt, dirty bandages wrapped around his neck, small corked vials of dark liquid on a leather chest strap, anime style pixel art portrait, bust shot, facing viewer, dark navy outlines, cool muted palette, flat plain muted teal background, no scenery --no glow, sparkles, butterflies, text, frame, scenery, glasses, young face, smooth skin, kind grandfather, long beard, staff, wizard hat, blood --ar 1:1 --raw --sref https://s.mj.run/Yuqep8B2IXE --sw 250 --v 9
```

## 4. 멜키오르 · 전투 대기 → 받은 이름 앞에 `manorMaster-m-01-`

마지막 결전에서 싸우는 사람이라 전신이 필요하다. 셀린과 학자는 싸움에 나서지 않으므로 전신을 만들지 않는다.

```text
full body standing illustration from head to polished black shoes, three-quarter side profile facing right, handsome young man, looks about 20, long glossy black hair tied in a low ponytail over one shoulder, flawless pale skin, languid half-lidded dark eyes, faint bored closed-mouth smile, black high-collared robe with thin silver embroidery, white inner collar, heavy dark cloak with a silver clasp, the robe reaching his ankles, no weapon, one pale hand raised lazily with relaxed fingers, the other hand behind his back, upright and unhurried, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --no pixel art, glow, weapon, staff, wrinkles, peeling skin, cast shadow, cropped feet, text --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```
