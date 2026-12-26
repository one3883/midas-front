# 남은 전투 그림 한눈에 보기 (2026-12-14)

> **지금 먼저 뽑을 것은 [prompts-next.md](prompts-next.md)에 있다(2026-12-26).** 글만 붙여 넣으면 참고 그림이 함께 들어가는 형식이다. 아래 표는 그 전의 목록이다.

뽑을 순서대로 적었다. 프롬프트가 이미 다른 파일에 있는 것은 그 파일을 가리키고, 여기에만 있는 새 프롬프트(5번 의수 동작)는 아래에 그대로 적었다.
쓰는 법(스타일 칸·raw·편집 칸)은 각 파일 머리에 있는 것과 같다. 사람 그림은 공통으로:

- **스타일** 칸: `art/combat/heroine-attack.png` 한 장, **raw** 켬
- **편집** 칸: 그 사람의 **대기 원본**("영감으로 사용" 끔, 앞 사람 그림은 뺌)
- 받은 그림이 왼쪽을 보면 다시 뽑지 말고 이름 끝에 `_L`
- 직업·성별이 같고 얼굴만 다른 사람들은 그림 한 장을 함께 쓴다(`battle/cast.ts poseIds`). 그래서 직업·성별마다 한 장이면 된다

| 순서 | 무엇 | 몇 장 | 프롬프트 | 받은 그림 둘 곳 |
| --- | --- | --- | --- | --- |
| 1 | ~~사람 공격 그림 (영주, 남자 숲 사냥꾼)~~ 받아 넣음 | 0 | 아래 1번 | `art/combat/attack/<id>-attack.png` → `node scripts/build-cast.mjs` |
| 2 | 사람 피격 그림 | 37 | [prompts-hit.md](prompts-hit.md) (직업·성별마다 한 줄) | `art/combat/attack/<id>-hit.png` → `node scripts/build-cast.mjs` |
| 3 | 적 큰 그림 (대기·공격) | 곰 공격 1 + 6종 × 2 + 뒤틀린 자 재질별 | [prompts-foes.md](prompts-foes.md) | `art/combat/<foe>-idle.png`·`<foe>-attack.png` (흰 배경은 `node scripts/cutout-art.mjs`로 지움) |
| 4 | 장소 배경 | 10 | [prompts-backgrounds.md](prompts-backgrounds.md) | `art/combat/bg/bg-<이름>.png` |
| 5 | 주인공 의수 동작 (새로 씀) | 4 | 아래 5번 | `art/combat/hero/hero-m-01-<이름>.png` |
| 6 | 주인공 기술 동작 | 남 12 · 여 12 | [prompts-hero-skills.md](prompts-hero-skills.md) | `art/combat/hero/` |
| 7 | 출연진에 없는 직업 대기 그림 | 6 (직업·성별마다 1) | [prompts-all.md](prompts-all.md)의 `공방 장인`·`성벽 파수꾼`·`학자` 절에서 남·여 한 줄씩 | `art/combat/idle/` → `cast.json`에 한 줄 |

## 1. 사람 공격 그림 2장 (✅ 2026-12-14 받아 넣음)

**`lord-m-01` 영주** · 편집 칸 `art/combat/idle/sdf_full_body_standing_illustration_from_head_to_black_boots__4e4f870e-a075-4439-9791-546387cbf447_1.png`

```
full body action illustration from head to black boots, three-quarter side profile facing right, drawing the sword from the hip in one fast horizontal slash to the right, robe and mantle swept by the motion, calm face, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

**`forestHunter-m-01` 남자 숲 사냥꾼** · 편집 칸 `art/combat/idle/sdf_full_body_standing_illustration_from_head_to_fur-trimmed__ad973197-66e3-47d1-b078-a3935ccc56b6_3.png`

```
full body action illustration from head to fur-trimmed boots, three-quarter side profile facing right, drawing the curved yew bow to full draw aiming to the right, arrow nocked, string at the cheek, feet planted, dynamic action pose, weight on the front foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, ground shadow, motion blur
```

## 3. 적 큰 그림 파일 이름

[prompts-foes.md](prompts-foes.md)에 대기·공격 두 줄씩 있다. 이미 있는 것은 `bear-idle.png`(곰 대기)와 숲의 왕뿐이다.

- 곰 `bear-attack.png`
- 도적 `bandit-idle.png`·`bandit-attack.png`
- 지팡이 도적 `wandBandit-idle.png`·`wandBandit-attack.png`
- 독사 `snake-idle.png`·`snake-attack.png`
- 큰사슴 `moose-idle.png`·`moose-attack.png`
- 들개 `dog-idle.png`·`dog-attack.png` (무리로 서므로 셋이 나란히 서도 어색하지 않은 크기)
- 뒤틀린 자: 단단한·무른·쏘는 몸마다 한 쌍 (파일의 "뒤틀린 자 (재질별)" 절). 이 그림은 넣어도 바로 쓰이지 않고 화면에 잇는 코드가 따로 필요하다(지금은 지도 도트 그림을 키워 쓴다)
- 위 파일 이름(곰·도적·지팡이 도적·독사·큰사슴·들개)은 넣기만 하면 화면이 임시 그림 대신 쓴다(`battle/view.ts FOE_ART`). 넣은 뒤 크기는 `battle.css`의 `data-foe` 키로 맞춘다
- 여섯다리 짐승·호수 생물은 아직 대치 전투로 넘어오지 않으므로 나중에 뽑아도 된다

## 5. 주인공 의수 동작 4장 (새 프롬프트)

남자 주인공(`hero-m-01`)은 오른팔이 뒤틀린 친구(제트점토)라 의수는 **왼팔**에 낀다. 편집 칸 `art/combat/idle/주인공.png`.
의수는 유물이 아니라 장인이 짠 쇠 기계라 빛나지 않는다. 피·상처는 그리지 않는다. 그림을 받으면 화면에 잇는 것은 코드에서 한다(지금은 기본 공격 그림이 나온다).

**쇠뇌 팔** → `hero-m-01-limbbolt.png`

```
full body action illustration from head to worn canvas sneakers, three-quarter side profile facing right, the left forearm is a dark iron prosthetic with a small crossbow built into it, short steel bow limbs folded along the forearm and a taut string, the left arm thrust straight out toward the right firing a short bolt, the bolt leaving the arm, the right arm is a twisted armored limb of dark grey clay plates with exposed red muscle fibers and cords held close to the body, staff slung on the back, feet braced, cold focused eyes, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic effects, ground shadow, motion blur
```

**화포 팔** → `hero-m-01-limbcannon.png`

```
full body action illustration from head to worn canvas sneakers, three-quarter side profile facing right, the left forearm is a thick dark iron prosthetic barrel like a short hand cannon, firing toward the right with a burst of grey gunpowder smoke and sparks from the muzzle, heavy recoil shoving the left shoulder back, knees bent to brace, the right arm is a twisted armored limb of dark grey clay plates with exposed red muscle fibers and cords, staff slung on the back, gritted teeth, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic effects, ground shadow, motion blur
```

**쇠갈고리 팔** → `hero-m-01-limbhook.png`

```
full body action illustration from head to worn canvas sneakers, three-quarter side profile facing right, the left forearm is a dark iron prosthetic ending in a heavy curved hook, swinging the hook forward toward the right in a hard snagging motion, leaning back to drag something toward himself, the right arm is a twisted armored limb of dark grey clay plates with exposed red muscle fibers and cords, staff slung on the back, weight on the back foot, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic effects, ground shadow, motion blur, chain, rope
```

**방패 팔 (막는 순간)** → `hero-m-01-limbshield.png`

```
full body action illustration from head to worn canvas sneakers, three-quarter side profile facing right, the left forearm is a dark iron prosthetic with a thick riveted iron plate bolted along it like a small shield, raising the plated left arm across the face toward the right to take a heavy blow, the impact shoving him half a step back, chin tucked behind the plate, the right arm is a twisted armored limb of dark grey clay plates with exposed red muscle fibers and cords held low, staff in the right hand, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic effects, ground shadow, motion blur, wooden shield, round shield
```

## 7. 출연진에 없는 직업

[prompts-all.md](prompts-all.md)는 초상화마다 한 줄(188줄)이지만, 이제 직업·성별마다 한 장이면 된다. 아래 절에서 남·여 한 줄씩만 뽑는다.

- `공방 장인` (남·여)
- `성벽 파수꾼` (남·여)
- `학자` (남·여)

이 직업들은 대치 전투 싸움꾼 정보(`battle/fighters.ts`)도 없어서 지금은 학생 싸움꾼으로 선다. 대기 그림을 받으면 싸움꾼 정보와 공격 그림 프롬프트를 함께 만든다.
