# 대치 전투 적 그림 프롬프트: 곰·도적

대치 전투(`battle.html?foe=bear`, `?foe=bandit`)의 적 그림이다. 지금은 큰 그림이 없어 곰은 지도 도트 그림을 키워 쓰고,
도적은 출연진 정찰꾼 그림(`scout-m-01`)을 뒤집어 임시로 세운다(`battle/foeArt.ts`, `view.ts arenaFoeArt`).

아래 그림을 뽑아 흰 배경을 지운 뒤 이 이름으로 두면 화면이 곧바로 임시 그림 대신 쓴다(코드 고칠 것 없음):

| 파일 | 자세 |
| --- | --- |
| `art/combat/bear-idle.png` | 곰 대기 |
| `art/combat/bear-attack.png` | 곰 공격 (물어뜯기·할퀴기) |
| `art/combat/bandit-idle.png` | 도적 대기 |
| `art/combat/bandit-attack.png` | 도적 공격 (칼 베기) |

흰 배경 지우기: `node scripts/cutout-art.mjs 원본.png art/combat/bear-idle.png --preview 확인.png`

## 쓰는 법 (미드저니 웹)

1. 스타일 칸에 `art/combat/forest-king-idle.png`(숲의 왕 대기)를 둔다. 적끼리 화풍과 크기 감각이 맞는다. raw를 켠다.
2. 적은 오른쪽에 서서 **왼쪽(주인공 쪽)을 본다**. 프롬프트에 `facing left`를 못 박았다. 오른쪽을 보는 그림이 나오면 버린다(뒤집으면 칼 든 손이 바뀐다).
3. 공격 그림은 고른 대기 그림을 편집 칸에 넣고 공격 줄을 돌린다. 몸 크기·색이 대기와 같아야 한다.
4. 둘 다 평소 모습이라 빛나지 않는다(규칙 47). 곰은 그냥 짐승이다(뒤틀린 자 아님).

## 곰

**대기**

```
full body illustration of a huge brown bear from nose to tail, standing on all four legs, three-quarter side view facing left, head low and heavy shoulders hunched, thick shaggy brown fur with darker paws, small mean eyes, wary still pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

**공격**

```
full body illustration of the same huge brown bear rearing up on its hind legs facing left, one front paw swiping toward the left with claws out, jaws wide open showing teeth, fur bristling, dynamic attack pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:4 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

- 대기는 가로로 긴 그림(`3:2`), 공격은 일어선 그림(`3:4`)이다. 화면은 높이로 맞추므로 공격 그림이 더 커 보이는 것이 맞다.

## 도적

길목 도적: 칼(짧은 외날 칼)과 허리에 감은 돌팔매. 더러운 천 두건·목 수건으로 얼굴 아래를 가렸다. 갑옷 없음(몸통 갑옷 0).

**대기**

```
full body standing illustration from head to worn leather boots, three-quarter side profile facing left, lean road bandit, ragged hooded cloak over a patched light linen shirt, dirty cloth scarf over the lower face, short single-edged sword held low in the right hand, a leather sling coiled at the belt with a pouch of stones, crouched ready stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, armor, shield, bow, ground, cast shadow, text
```

**공격**

```
full body illustration of the same road bandit lunging forward to the left, short sword slashing toward the left in a wide arc, cloak flaring behind, weight on the front foot, dynamic action pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, armor, shield, bow, ground, cast shadow, text
```

- 밝은 리넨 셔츠를 남긴 것은 밤 배경에 묻히지 않게 하려는 것이다.

## 지팡이 도적 (파일 `wandBandit-idle.png`·`wandBandit-attack.png`)

도적 무리의 우두머리: 훔친 번개 지팡이(희귀 유물)를 오른손에, 허리에 단검. 유물은 쏠 때 빛나지 않으므로 지팡이에 빛을 그리지 않는다. 갑옷 없음.

**대기**

```
full body standing illustration from head to worn leather boots, three-quarter side profile facing left, wiry bandit leader, long patched dark coat over a pale linen shirt, cloth hood pushed back, scarred face, a gnarled iron-tipped staff held forward in the right hand, a curved dagger at the belt, wary confident stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic effects, armor, shield, ground, cast shadow, text
```

**공격**

```
full body illustration of the same bandit leader thrusting the iron-tipped staff toward the left, a jagged white lightning bolt leaping from the staff tip to the left, coat flaring, dynamic action pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glowing hands, armor, shield, ground, cast shadow, text
```

- 번개는 지팡이 끝에서 나가는 현상만 그린다(쏘는 사람 몸은 빛나지 않는다, 세계관 30번).

## 독사 (파일 `snake-idle.png`·`snake-attack.png`)

**대기**

```
illustration of a coiled venomous viper facing left, head raised in an S curve, forked tongue out, dark olive scales with black diamond pattern, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, grass, ground, cast shadow, text, cute, cartoon
```

**공격**

```
illustration of the same viper striking toward the left, body uncoiling, jaws wide open with long fangs, dynamic strike pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, grass, ground, cast shadow, text, cute, cartoon
```

## 큰사슴 (파일 `moose-idle.png`·`moose-attack.png`)

**대기**

```
full body illustration of a huge forest moose standing in side profile facing left, broad palmate antlers, shaggy dark brown coat, head lowered warily, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 4:3 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

**공격**

```
full body illustration of the same moose charging toward the left with antlers lowered, front hooves raised, mud flying, dynamic attack pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 4:3 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

- 그림을 넣으면 `battle.css`의 `data-foe` 키(독사 26%, 큰사슴 46%)를 다시 맞춘다.

## 들개 (무리 야수)

**대기**

```
full body illustration of a gaunt feral wild dog standing in three-quarter side view facing left, mangy dark grey-brown fur, ribs faintly showing, bared teeth, ears pinned back, low tense prowling stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

**공격**

```
full body illustration of the same gaunt feral wild dog lunging forward to the left in mid-leap, jaws wide open lunging to bite, claws outstretched, dynamic attack pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

## 여섯다리 짐승 (변이·기형 야수)

사냥터나 외곽에서 마주치는 날랜 육족 짐승. 평소에는 빛나지 않는다(규칙 47).

**대기**

```
full body illustration of a fierce six-legged dark fantasy predator beast facing left in three-quarter side view, sleek charcoal-brown muscular body with six clawed legs, wolf-like horned skull head, twin scarred shoulders, crouched predatory stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, magic effects, ground, cast shadow, text, cute
```

**공격**

```
full body illustration of the same six-legged dark fantasy predator beast pouncing furiously toward the left, front four clawed legs slashing forward, jaws snapping wide, dynamic action pose, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, magic effects, ground, cast shadow, text, cute
```

## 일반 야생 짐승·사냥감 (여우·오소리·다람쥐)

**야생 짐승 (`beast`, 멧돼지형)**

```
full body illustration of a scarred tusked wild boar facing left in three-quarter side view, bristling coarse black-brown hair, thick curved tusks, low charging stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

**여우 (`fox`) · 오소리 (`badger`) · 다람쥐 (`squirrel`)**

```
full body illustration of a lean red-brown wild fox facing left in three-quarter side view, alert ears, bushy tail held low, wary crouched stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

```
full body illustration of a stocky striped wild badger facing left in three-quarter side view, thick claws, snarling snout, bristled dark fur, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

```
full body illustration of a wild forest squirrel perched upright facing left in side profile, dark russet fur, alert dark eyes, curled bushy tail, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 1:1 --no pixel art, glow, ground, cast shadow, text, cute, cartoon
```

## 뒤틀린 자 (재질별)

겉은 그 재질의 갑옷이고 속은 살아 있는 장기다(규칙 43). 평소 대기 때는 몸이 빛나지 않는다(규칙 47).

**단단한 재질 (화강암·뼈·금 — 느리고 묵직한 갑옷 몸)**

```
full body standing illustration from head to feet, three-quarter side profile facing left, twisted humanoid aberration encased in cracked rough grey granite stone armor plates over sinewy flesh, asymmetric oversized stone right arm and heavy clawed hand, hunched menacing stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, glowing eyes, ground, cast shadow, text
```

**무른 재질 (진흙·기름 — 뭉그러지고 끈적한 몸)**

```
full body standing illustration from head to feet, three-quarter side profile facing left, twisted humanoid aberration with body partly dissolved into thick dripping dark mud and tar-like clay, asymmetric elongated muddy limbs, hunched feral posture, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, glowing eyes, ground, cast shadow, text
```

**원거리 재질 (불·냉기·전기·독 — 한쪽 팔/어깨가 원소·결정 갑옷으로 뒤틀린 몸)**

```
full body standing illustration from head to feet, three-quarter side profile facing left, twisted humanoid aberration with pale frost-crusted jagged ice armor encasing the left arm and shoulder over dark scarred flesh, jagged ice shards along the forearm, tense stalking stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, glow, magic particles, ground, cast shadow, text
```

## 호수 생물 (`shark` · `kraken` · `tentacle` · `frogfolk` · `dolphin` · `otter`)

**상어 (`shark`) · 큰문어 (`kraken`) · 문어 다리 (`tentacle`)**

```
full body illustration of a scarred freshwater lake shark swimming in side profile facing left, dark slate skin, jagged teeth slightly bared, dorsal fin torn, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, water, waves, glow, ground, text
```

```
full body illustration of a colossal dark abyssal kraken octopus facing left, bulbous scarred mantle, fierce deep-set eyes, writhing thick suckered tentacles splayed forward, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 4:3 --no pixel art, water, glow, ground, text
```

```
illustration of a single thick dark kraken tentacle rising upward and curling menacingly toward the left, jagged suckers along the underside, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 2:3 --no pixel art, water, glow, ground, text
```

**개구리인간 (`frogfolk`) · 돌고래 (`dolphin`) · 수달 (`otter`)**

```
full body standing illustration from head to webbed feet, three-quarter side profile facing left, hunched amphibious frogfolk warrior with mottled dark olive-green skin, wide slit eyes, holding a rusted barbed harpoon spear, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 11:16 --no pixel art, water, glow, ground, cast shadow, text
```

```
full body illustration of a sleek grey lake dolphin leaping in side profile facing left, scar marks along the flank, fierce intelligent eye, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, water, splashes, glow, text
```

```
full body illustration of a lithe dark-brown river otter facing left in side profile, sharp teeth, wet sleek fur, crouched alert stance, heavy black ink outlines, gritty dark fantasy anime art style, deep shadows, isolated on a pure white background, no background elements --ar 3:2 --no pixel art, water, glow, ground, cast shadow, text
```

## 남은 적 그림 (2026-12-17 다시 짬, 뒤틀린 자 그림과 같은 화풍)

뒤틀린 자 대치 그림(`art/combat/twisted/`)을 뽑을 때 쓴 꼬리와 스타일 참조를 그대로 썼다. 위의 옛 프롬프트보다 이것을 쓴다.
받은 그림은 흰 배경을 지워 `art/combat/<파일>`에 두면 코드 고칠 것 없이 바로 쓴다(`battle/view.ts FOE_ART`): `node scripts/cutout-art.mjs 원본.png art/combat/shark-idle.png --trim --height 900 --preview 확인.png`.
모두 **왼쪽을 본다**(적 자리, 뒤집지 않는다). 짐승은 평소에 빛나지 않는다(규칙 47). 호수 생물은 알둥지 마법사가 빚은 생물이 야생이 된 것이라 조금 낯설게 생겼다. 물속 싸움 배경은 해자·호수 배경 그림이 깔리므로 그림에는 물을 그리지 않는다.

### 곰 (공격만 없음) → `bear-attack.png`

**공격**

```
2D RPG combat enemy sprite, huge brown bear rearing up on hind legs mid-swipe, one massive front paw slashing forward with claws spread, jaws open in a roar, thick shaggy brown fur, full body from ears to hind paws, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 독사 → `snake-idle.png · snake-attack.png`

**대기**

```
2D RPG combat enemy sprite, large venomous viper coiled in a tight S-curve, head raised and hood slightly flared, mottled olive and dark brown scales, slit pupils, forked tongue out, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, large venomous viper striking forward with its whole front body stretched out, jaws wide open showing long curved fangs, mottled olive and dark brown scales, coils trailing behind, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 큰사슴 → `moose-idle.png · moose-attack.png`

**대기**

```
2D RPG combat enemy sprite, massive bull moose standing tall, enormous broad palmate antlers, dark brown shaggy coat with a long hanging dewlap, head slightly lowered and wary, full body from antlers to hooves, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, massive bull moose charging forward with head down and enormous palmate antlers leveled, front legs mid-stride kicking up, breath steaming, dark brown shaggy coat, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 들개 → `dog-idle.png · dog-attack.png`

**대기**

```
2D RPG combat enemy sprite, gaunt feral wasteland dog with ribs showing, patchy grey-brown fur, ears pinned back, lips curled over yellow fangs, low stalking crouch, scarred muzzle, full body from nose to tail, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, gaunt feral wasteland dog leaping forward mid-air, jaws wide open, front paws reaching, patchy grey-brown fur bristling, full body from nose to tail, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 상어 (해자·호수) → `shark-idle.png · shark-attack.png`

**대기**

```
2D RPG combat enemy sprite, large freshwater shark bred by a creature-making sage, sleek dark slate-grey body with pale belly, slightly too many teeth showing, faint bony ridge along the back, small cold eyes, swimming pose seen from the side, full body from snout to tail fin, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, large freshwater shark lunging forward with jaws fully open in rows of jagged teeth, body twisting, tail fin whipping, sleek dark slate-grey body with pale belly, full body from snout to tail fin, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 큰문어 (해자·호수) → `kraken-idle.png · kraken-attack.png`

**대기**

```
2D RPG combat enemy sprite, giant lake octopus bred by a creature-making sage, bulbous mottled purple-brown head with large intelligent eyes, eight thick tentacles spread and curling, pale suckers, body floating upright, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, giant lake octopus rearing up with one thick tentacle raised high to slam down and the others lashing forward, suckers bared, large eyes narrowed, mottled purple-brown skin, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 큰문어 다리 (해자·호수) → `tentacle-idle.png · tentacle-attack.png`

**대기**

```
2D RPG combat enemy sprite, single giant octopus tentacle rising vertically like a serpent, mottled purple-brown skin, rows of pale suckers along the inner side, tip curling, the base cut off cleanly at the bottom edge, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 2:3 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, single giant octopus tentacle whipping forward in a wide curve to grab, tip coiling to wrap, rows of pale suckers bared, mottled purple-brown skin, the base cut off cleanly at the bottom edge, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 2:3 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 개구리 짐승 (해자·호수) → `frogfolk-idle.png · frogfolk-attack.png`

**대기**

```
2D RPG combat enemy sprite, hunched amphibious frog beast the size of a man, an animal not a person, crouching on powerful folded hind legs, wide mouth, bulging eyes, slick mottled green and black skin, webbed hands and feet, no clothes, no weapons, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, hunched amphibious frog beast the size of a man leaping forward with mouth wide open and webbed claws reaching, powerful hind legs fully extended, slick mottled green and black skin, an animal not a person, no clothes, no weapons, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 여섯다리 짐승 (지도 `sixleg`, 지금은 대치로 넘어가지 않는다) → `sixleg-idle.png · sixleg-attack.png`

**대기**

```
2D RPG combat enemy sprite, misshapen six-legged beast discarded by a creature-making sage, the size of a large dog, low wide body with three pairs of jointed clawed legs, sandy brown segmented chitin plates over coarse fur on the back, blunt eyeless-looking head with small black eyes and wide crushing jaws, wary low stance, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, misshapen six-legged beast discarded by a creature-making sage rearing up on its four back legs with the front pair of clawed legs slashing forward, wide crushing jaws open, sandy brown segmented chitin plates over coarse fur, full body, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 여우 (지도 `fox`, 지금은 대치로 넘어가지 않는다) → `fox-idle.png · fox-attack.png`

**대기**

```
2D RPG combat enemy sprite, lean red fox with a thick bushy tail, rust-red fur with black legs and a white chest, ears pricked forward, narrow amber eyes, low wary crouch ready to bolt, full body from nose to tail tip, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

**공격**

```
2D RPG combat enemy sprite, lean red fox springing forward mid-leap, jaws open showing small sharp teeth, front paws reaching, bushy tail streaming behind, rust-red fur with black legs and a white chest, full body from nose to tail tip, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle
```

### 들인 그림 (2026-12-17)

- 곰 공격, 독사·큰사슴·들개·상어·큰문어·큰문어 다리·개구리 짐승·여섯다리 짐승·여우의 대기·공격을 `scripts/cutout-art.mjs`로 오려 `art/combat/<적>-idle|attack.png`에 넣었다(공격은 대기 그림 높이에 맞춤, 모두 왼쪽을 봐서 뒤집지 않음). 원본은 git 밖 `art/combat/foes/src/`. 상어는 두 장 모두 대기 프롬프트라 입을 벌린 쪽을 공격으로 썼다.

### 돌고래 (우리 편) → `dolphin-idle.png · dolphin-attack.png`

헤엄치다 싸우면 주인공 편에 붙는 짐승이라 다른 적과 반대로 **오른쪽을 본다**(우리 편 2번 칸). 알둥지 마법사가 빚은 호수 돌고래라 바다 돌고래보다 조금 낯설다: 잿빛에 옆구리 흉터, 등에 짧은 지느러미가 줄지어 난다. 아직 코드는 돌고래를 대치 화면에 세우지 않는다(그림이 오면 2번 칸 동료로 잇는다).

**대기**

```
2D RPG combat ally creature sprite, sleek slate-grey lake dolphin hovering in a gentle S-curve, a row of short spiny ridges along its back, old pale scar marks on the flank, calm intelligent dark eye, slightly long toothy snout, full body from snout to tail fluke, three-quarter side profile facing right, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle, splash
```

**공격**

```
2D RPG combat ally creature sprite, sleek slate-grey lake dolphin lunging forward to ram with its snout, body arched hard and tail fluke whipped back for power, jaws parted showing rows of small sharp teeth, a row of short spiny ridges along its back, old pale scar marks on the flank, full body from snout to tail fluke, three-quarter side profile facing right, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no water surface, no glow --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --v 9 --no pixel art, cute, cartoon, text, cast shadow, person, rider, saddle, splash
```

들인 그림 (2026-12-17): `art/combat/dolphin-idle.png`·`dolphin-attack.png`. 프롬프트와 달리 왼쪽을 보고 나와서 `battle.css .bt-ally[data-beast='dolphin']`가 뒤집는다. 원본은 git 밖 `art/combat/foes/src/`.
