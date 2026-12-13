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
