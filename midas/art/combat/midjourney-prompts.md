# 전투 일러스트 미드저니 프롬프트

대치 전투 화면(`battle.html`)에 세울 온몸 그림이다. 직업마다 남녀 한 명씩, 지금 있는 초상화(`art/portraits/`)와 같은 사람으로 뽑는다.
뽑은 그림은 `node scripts/cutout-art.mjs 원본.png art/combat/이름-자세.png --preview 확인.png`로 흰 배경을 지운다.

> **2026-12-13 바뀜**: 미드저니 v9에서 시험해 보니 아래 0~1장의 `--oref`·`--ow`·긴 꼬리 방식은 무릎에서 잘리고 테두리가 깨졌다. 지금은 `prompts-all.md`의 짧은 틀과 쓰는 법(초상화는 편집 칸, 스타일은 여주 대기 한 장)을 따른다. 이 파일은 직업별 연장·자세와 고르는 기준을 볼 때만 쓴다. 출연진 공격 그림은 `prompts-attack.md`(`node scripts/gen-attack-prompts.mjs`)를 쓴다.

## 0. 준비

1. 화풍 참고 두 장을 미드저니에 올려 URL을 얻는다: 여주인공 대기(`heroine-idle.png`), 숲의 왕 대기(`forest-king-idle.png`).
   둘을 함께 걸어야 여주인공의 흰 망토·긴 머리·부츠가 남의 그림에 묻어 나오지 않는다.
2. 그 직업 초상화 URL을 얻는다(남자 그림, 여자 그림 따로).
3. `--oref`(인물 참고)는 V7 기능이다. V6이면 `--oref <URL> --ow 80` 대신 `--cref <URL> --cw 40`을 쓴다.
4. 인물 참고는 한 번에 한 장이라 `{man, woman}` 순열을 쓰지 않는다. 남자 줄과 여자 줄을 따로 돌린다.

## 1. 공통 꼬리말

모든 프롬프트 끝에 붙인다. `<HEROINE>` `<KING>` `<PORTRAIT>` 자리에 URL을 넣는다.

```
full body from head to feet, adult proportions about 7 heads tall, three-quarter view facing right, dark fantasy ink illustration, heavy black outlines, rough cross hatching, muted colors, at least one light-colored piece of clothing, light from upper left, pure white background --ar 2:3 --style raw --sref <HEROINE> <KING> --sw 200 --oref <PORTRAIT> --ow 80 --no glow, glowing eyes, pixel art, teal background, ground, floor, cast shadow, ink splatter, text, frame, scenery, chibi, child
```

- `at least one light-colored piece of clothing`: 온통 검으면 밤 배경에 묻힌다. 셔츠·앞치마·천 띠 하나는 밝게
- `glow`: 평소에는 아무도 빛나지 않는다(규칙 47)
- `ground, floor, cast shadow, ink splatter`: 발밑 먹물 그림자는 흰색이 아니라서 배경 지우기로 안 지워진다
- 화풍이 너무 세게 따라오면(여주인공을 닮아 가면) `--sw 150`, 약하면 `250`
- 초상화의 도트 느낌이 따라오면 `--ow 50`, 얼굴이 딴사람이면 `120`

## 2. 다른 자세 (대기를 고른 뒤)

대기 그림 하나를 골라 URL을 얻고, 꼬리말에서 `--oref <PORTRAIT> --ow 80`만 `--oref <IDLE> --ow 300`으로 바꾼다. `--sref`·`--sw`는 대기 때와 똑같이 둔다.
맨 앞의 인물 설명은 대기와 같게 두고, 자세 문장만 갈아 끼운다.

| 자세 | 자세 문장 |
| --- | --- |
| 공격 | `lunging forward to the right in a big attack, {직업 연장} swinging toward the right, dynamic action pose, weight on the front foot` |
| 피격 | `recoiling backward to the left after being hit, flinching, one arm raised to protect the face, off balance` |
| 방어 (주요 인물만) | `bracing defensively, {직업 연장} held up across the body, crouched, feet planted` |
| 쓰러짐 (주요 인물만) | `collapsed on one knee, exhausted, head lowered, {직업 연장} dropped beside the foot` |

- 공격은 대기보다 크게 뻗어야 화면이 당겨질 때 산다
- 미드저니가 방향을 무시하면 뒤집어도 되지만, 그 인물의 모든 자세를 함께 뒤집는다(돌 팔·흉터가 반대편으로 가지 않게)

## 3. 직업별 인물 설명

꼬리말 앞에 `young man, about 20 years old,` 또는 `young woman, about 20 years old,`를 붙이고 아래 설명을 잇는다.
옷은 초상화에 보이는 윗옷에 맞추고, 초상화에 없는 아래옷·신발·연장은 여기 적은 대로 정한다. 신발이 모두 같은 부츠가 되지 않게 직업마다 다르게 적었다.

| 직업 | 인물 설명 + 대기 자세 |
| --- | --- |
| 농부 | `village farmer, plain linen shirt with a brown work vest, rolled-up trousers, worn cloth shoes, a long iron hoe resting on one shoulder, relaxed stance, slightly tired` |
| 흙꾼 | `soil hauler, sweat-stained shirt with rolled sleeves, suspenders, dusty knee-length trousers, straw sandals, a square spade planted in front with both hands on the handle` |
| 운반꾼 | `carrier, collared shirt, heavy leather strap bag across the chest, thick padded leather gloves, wooden carrying pole held across the shoulders, sturdy short boots` |
| 강꾼 | `river worker, wet grey work coat, broad shoulders, the left forearm and hand turned to rough grey stone, the stone hand frozen in a cupped scooping shape that cannot grip, the right hand is normal flesh and empty, rubber-like wading boots, standing heavy` |
| 경비병 | `town guard, grey padded jacket with a dented iron breastplate, a short spear held upright in one hand, round wooden shield on the other arm, leather leg wraps, plain boots, bored but alert` |
| 성벽 파수꾼 (경비병 풀) | `wall sentry archer, shaved head, ochre quilted jacket, longbow held at the side, three white-fletched arrows over one shoulder, leather bracer, plain boots, narrow alert eyes` |
| 길잡이 | `scout archer, windburned cheeks, rust red headwrap, short recurve bow, dark feathered arrows over one shoulder, light leather jerkin, soft wrapped boots, quick grin` |
| 헌터 | `monster hunter, scar on one cheek, worn red leather armor, hooded travel cloak thrown back, a serrated short blade held low, belt of small pouches, soft leather boots, hard eyes` |
| 숲 사냥꾼 | `forest hunter, moss green hood folded back, quilted vest, curved yew bow held loosely in the left hand, quiver of white-fletched arrows, fur-trimmed boots, watchful` |
| 상인 | `traveling merchant, {yellow, faded red} wool doublet, coin pouch on a strap, a brass hand scale in one hand, a short walking cane in the other, buckled shoes, sly friendly smile` |
| 교사 | `school teacher, long purple scholar robe, a thick book held against the chest, a plain wooden staff in the other hand, cloth slippers, calm` |
| 보온석 관리인 | `heat stone keeper, orange work vest, heavy fireproof gloves, long iron tongs held at the side, soot on the cheek, thick-soled work shoes` |
| 징세관 | `tax collector, purple official doublet, ledger tucked under one arm, short black baton in the other hand, polished shoes, cold polite expression` |
| 대장장이 | `blacksmith, scorched leather apron over a bare-armed shirt, muscular forearms, a heavy forging hammer hanging from one hand, heavy boots, soot marks` |
| 목수 | `carpenter and cartwright, canvas apron full of nails, wood shavings in the hair, a felling axe resting on one shoulder, hand saw at the belt, work boots` |
| 재봉사 | `village tailor, tidy vest with a measuring tape around the neck, pins on the sleeve, large iron shears held open in one hand, soft shoes, precise posture` |
| 여관 주인 · 조리사 | `innkeeper, rolled sleeves, long white apron with stains, a meat cleaver in one hand and a wooden tray in the other, clogs, warm but tired smile` |
| 제빵사 | `baker, flour-dusted shirt and apron, kerchief, a long wooden rolling pin held like a club, flour on the shoes` |
| 방앗간 | `miller, flour-dusted work clothes, sack of grain slung over one shoulder, a wooden grain flail in the other hand, heavy clogs` |
| 의원 | `village physician, long dark coat over a clean shirt, medicine satchel at the hip, rolled bandage in one hand, a small bone saw in the other, neat boots, serious` |
| 기사 출신 교사 | `former knight turned school teacher, plain teacher robe over an old padded gambeson, a sheathed old sword at the hip, a book in one hand, worn riding boots, calm tired eyes` |
| 학자 (둥근 안경) | `young scholar, round glasses, linen shirt with a dark vest, satchel full of papers, a book and a quill in hand, a thin walking stick, cloth shoes, curious` |
| 공방 장인 | `workshop artisan, stained workshop apron, rolled sleeves, a wooden mallet in one hand and a chisel in the other, leather wrist wraps, work shoes` |
| 마법사 · 유물 지팡이 | `mage, crooked felt hat, faded plum mantle, a carved relic staff held upright (the relic does not glow), soft boots, curious half smile` |
| 마법사 · 냉기 | `frost mage, high blue wool collar, one fingertip permanently turned to cloudy ice (not glowing), long coat, gloves on the other hand, focused eyes` |
| 마법사 · 유물 팔찌 | `mage, indigo hood folded back, broad engraved relic bracelet on the right wrist (not glowing), layered travel robes, sandals, steady gaze` |
| 같은 반 친구 (미형) | `beautiful 19 year old student, delicate face, outfit matching the portrait, school satchel on one shoulder, a wooden practice staff held loosely, simple shoes, adult proportions` |
| 기사 | `federation knight, battered steel breastplate and slate blue tabard, longsword held point-down in front with both hands on the pommel, armored greaves, quiet patient eyes` |

### 늙은 몸 (앞에 `young man, about 20 years old,` 대신 아래 말을 붙인다. 꼬리말은 그대로)

| 인물 | 앞에 붙일 말 + 설명 |
| --- | --- |
| 옛 세대 | `old {man, woman}, deep wrinkles, faded wool coat, a gnarled walking stick in one hand, slightly bent back, sharp knowing eyes` (규칙 49: 늙은 몸은 연방 건국 전 사람뿐) |
| 영주 (한 명) | `old village lord and master swordsman, bald head, crossed scars on the forehead, heavy white brows, long white beard bound near the tip, black wrap robe under a dark plum mantle with a bronze wheat sheaf clasp, one weathered hand resting on the hilt of a sheathed sword, utterly still` |

### 초상화 폴더와 줄 맞추기

게임이 초상화를 고르는 묶음(`ui/portrait.ts`)과 위 줄을 맞춘 표다. 묶음마다 남녀 한 장씩 고르면 모든 초상화 인물이 전투 그림을 갖는다.

| 초상화 | 쓸 줄 |
| --- | --- |
| `경비병/` | 경비병 |
| `궁수,성 벽파수꾼/` | 성벽 파수꾼 |
| `궁수,길잡이/` · `궁수.숲 사냥꾼/` | 길잡이 · 숲 사냥꾼 |
| `교사·보온석 관리인·징세관/` | 주황 조끼면 보온석 관리인, 아니면 교사·징세관 |
| `상인,행상/`, `npc/`의 상인 | 상인 |
| `헌터,호위/`, `npc/`의 흉터 헌터 | 헌터 |
| `마법사 …/` 셋 | 마법사 셋 |
| `미형 캐릭터/` | 같은 반 친구 |
| `옛 세대/`, `마을 영주 남작.png` | 옛 세대, 영주 |
| `npc/` 돌 팔뚝 (`one_forearm_and_hand_turn`) | 강꾼 |
| `npc/` 둥근 안경 | 학자 |
| `npc/` 광석·삽 든 작업복 | 흙꾼 |
| `npc/` 가방 끈 | 운반꾼 |
| `npc/` 공방 앞치마 | 공방 장인 |
| `npc/` 나머지 조끼·멜빵 | 농부 |
| 맨 위 파일들 (blacksmith, tailor, innkeeper, physician, miller, knight, knight_turned_schoolteacher) | 대장장이, 재봉사, 여관 주인, 의원, 방앗간, 기사, 기사 출신 교사 |

목수·제빵사·징세관처럼 따로 초상화가 없는 직업은 비슷한 초상화(공방 장인·여관 주인·교사 묶음)에서 골라 쓴다.

## 4. 고를 때 기준

- 얼굴이 초상화와 같은 사람인가 (머리색·머리 모양·흉터·피부색)
- 키가 7등신 언저리인가. 머리가 크면 아이처럼 보여 같은 줄에 세우면 어색하다
- 밝은 옷이 한 군데는 있는가 (밤 배경에서 묻히지 않게)
- 빛나는 데가 없는가 (눈·무기·돌 팔 모두)
- 강꾼·경비병의 돌 팔은 한쪽뿐인가, 돌 손이 무언가를 쥐고 있지 않은가 (규칙 5·42)
- 발끝까지 나왔는가, 발밑에 그림자·먹물이 없는가
- 파일 이름: `직업-성별-자세.png` (예: `farmer-m-idle.png`, `farmer-m-attack.png`)
