# 작업 지시서 · 주인공 배부름 게이지 (Gemini 구현용)

설계: Claude · 2026-12-07. 구현: Gemini. 이 문서만 보고 만들 수 있게 썼다.
답변·계획·결과 요약은 한국어로 쓴다(루트 `GEMINI.md`).

## 0. 먼저 읽을 것

1. 루트 `ARCHITECTURE.md`: 코드 지도. 게임 코드를 고치기 전에 읽는다(`CLAUDE.md` 규칙).
2. `midas/CLAUDE.md`의 세계관 규칙 48번(굶주림으로 죽는다), 53번(하루 안의 폭염·혹한은 없다). 화면 문장 규칙: "변환"이라는 말을 새로 쓰지 않는다. 대사는 건조하고 담담하게 쓴다.
3. 아래 "지금 있는 것"에 적은 파일들.

### 사용자가 바꿀 수 있는 결정 (기본값으로 만든다)

| 결정 | 기본값 | 바꾸면 고칠 곳 |
|---|---|---|
| 이름·방향 | **배부름**(차 있을수록 좋다). 필드 `P.full` | 2장 |
| 하루 끼니 | **집 아침밥 + 집 저녁밥**, 낮에는 들고 다니는 음식 | 3장 |
| 굶어 죽기까지 | 지금과 같이 **굶은 날 7일** | 5장 |
| 빵을 이웃에게 주기 | 따로 만들지 않는다. 가진 빵을 선물하면 내 몫이 줄어드는 것으로 저절로 맞바뀐다 | 없음 |

## 1. 지금 있는 것 (바꾸기 전)

- `P.hunger`(`core/types.ts` `Player`): 게이지가 아니라 **며칠째 굶었는지 세는 수(0~7)**.
- [player/needs.ts](../src/game/player/needs.ts) `playerNeeds()`: 18~21시에 집에 있고 집이 굶지 않으면(`P.home.hunger === 0`) 저녁을 먹는다(`P.ateDay = d`, `P.hunger = 0`, 기력 +15). 21:30에 그날 먹지 않았으면 `P.hunger++`. 3 이상이면 매일 몸통 체력 -1, 7이거나 몸통 체력이 0이면 `die('굶어 죽었다.')`.
- 먹는 다른 길: [ui/bagPanel.ts](../src/game/ui/bagPanel.ts) `eatFromBag()`(소지품 [먹기]), [prologue/ch6.ts](../src/game/prologue/ch6.ts) `eatCrop()`(6장 움막), `needs.ts` 이름 없는 무리의 먹이, [player/month.ts](../src/game/player/month.ts)(한 달 일정 돌리기에서 3냥으로 끼니).
- `P.hunger`를 읽는 곳: [player/stamina.ts](../src/game/player/stamina.ts) `restAmount()`(1 이상이면 잠 회복 -25), [player/transform.ts](../src/game/player/transform.ts) `transformChance()`(2 이상이면 +0.06), [world.ts](../src/game/world.ts) `if (G.tick % 30 === 0 && P.hunger < 3) heal(P.body)`, [ui/panels.ts](../src/game/ui/panels.ts) 내 정보 "N일째 굶었다".
- 음식 값: [village/goods.ts](../src/game/village/goods.ts) `GOODS[id].foodMeals`(빵 4, 따뜻한 식사 4, 고기 3, 밀가루 3, 달걀 2, 우유 2), 작물은 `map/crops.ts` `CROPS[id].foodMeals`. `bagPanel.ts foodInfo(id)`가 둘을 함께 읽는다.
- 세계 한 턴 = 게임 속 2분. `playerNeeds`는 매 턴 불린다. 잠도 턴을 돌린다(`G.sleeping`이 참).

## 2. 새 값: 배부름 `P.full` (0~100)

- `core/types.ts` `Player`에 `full: number; // 배부름 0~100 (player/hunger.ts). 0이면 굶주림` 추가.
- `player/player.ts` 처음 값 `full: 80`.
- `P.hunger`(굶은 날)는 **지우지 않는다.** 아래층으로 남겨 5장처럼 쓴다.
- 새 파일 **`player/hunger.ts`**에 규칙을 모은다. 숫자는 파일 위쪽 상수로 둔다(나중에 맞추기 쉽게).

```ts
export const FULL_MAX = 100;
export const FULL_DECAY_AWAKE = 4;   // 깨어 있을 때 시간당
export const FULL_DECAY_ASLEEP = 1;  // 잘 때 시간당
export const FULL_PER_STAMINA = 0.2; // 손일로 기력 1을 쓸 때마다 더 줄어드는 양
export const FULL_PER_MEAL = 10;     // foodMeals 1 = 배부름 10
export const BREAKFAST = 30;         // 집 아침밥
export const DINNER = 50;            // 집 저녁밥
export const TOO_FULL = 95;          // 이 이상이면 더 먹지 못한다
```

### 줄어드는 속도 (`hunger.ts` `tickFull()`, `needs.ts`에서 매 턴 부른다)

- 턴마다 `시간당 값 / 30`만큼 줄인다. 깨어 있으면 4, 잘 때(`G.sleeping`)는 1.
- 뒤틀린 모습(`pMonster()`)이면 두 배로 줄어든다(세계관: 날뛸수록 굶주린다).
- `P.gone`, `G.monthRun`(한 달 일정 돌리기), 감옥(`P.jailedUntil > G.mins`)에서는 줄이지 않는다. 감옥은 밥을 준다.
- 0 아래로, 100 위로 가지 않는다.

### 손일로 줄어들기

- [rules/stamina.ts](../src/game/rules/stamina.ts) `trySpendStamina()`가 기력을 실제로 뺀 뒤 `actor.full -= cost * FULL_PER_STAMINA`(0 아래 금지).
- `player/stamina.ts drainStamina()`(싸움·몸 바꾸기)도 똑같이.
- `rules/`는 순수 규칙 계층이라 UI를 import하지 않는다. 숫자만 바꾼다.

### 하루 흐름 확인 (이 숫자면 이렇게 된다)

저녁 19시 +50 → 90쯤 → 잠(22~6시) -8 → 아침밥 +30 → 100 → 낮 12시간 -48, 기력 100을 다 쓰면 -20 → 18시에 30 남짓 → 저녁밥. **일을 많이 한 날은 낮에 빵 하나를 먹어야 "배고픔" 구간을 피한다.** 이게 의도한 리듬이다. 두 끼를 다 거르면 이튿날 아침 무렵 0이 된다.

## 3. 채우는 법 (`hunger.ts` `eat(amount, msg)` 하나로 모은다)

`eat()`은 배부름을 올리고(100 위로 가지 않음), `P.ateDay = dayOf()`를 적고, 채운 뒤 배부름이 30 이상이면 `P.hunger = 0`(굶은 날을 끊는다).

| 언제 | 얼마나 | 고칠 곳 |
|---|---|---|
| **집 아침밥(새로)**: 6~9시에 집 안, 집이 굶지 않음(`P.home.hunger === 0`), 하루 한 번(`P.breakfastDay !== d`, 새 필드) | +30 | `needs.ts` 저녁밥 블록 옆. 로그 "식구들과 아침을 먹었다." 숨어 지낼 때(`hiding()`)와 뒤틀린 모습은 없다. 저녁밥과 같은 조건으로 |
| 집 저녁밥 | +50 (기력 +15는 그대로) | `needs.ts` 지금 블록 |
| 소지품 [먹기] | `foodMeals × 10` (빵 40, 달걀 20) | `bagPanel.ts eatFromBag()`. 배부름이 95 이상이면 먹지 않고 로그 "배가 불러 더 들어가지 않는다." |
| 6장 작물 | `foodMeals × 10` | `ch6.ts eatCrop()`. 95 이상이면 같은 처리 |
| 이름 없는 무리의 먹이 | +40 | `needs.ts` |
| 한 달 일정 돌리기 | 끝나면 70으로 맞춘다 | `month.ts` (한 달을 굶지 않고 지냈다고 본다) |

- 집밥은 지금처럼 집 곳간을 줄이지 않는다(밥상은 식구 몫으로 이미 계산된다).
- 아침밥이 기력을 채우지는 않는다. 잠이 채운다.

## 4. 구간마다 효과 (`hunger.ts` `fullBand()`)

```ts
export type FullBand = '든든함' | '보통' | '배고픔' | '몹시 배고픔' | '굶주림';
// 80 이상 든든함 · 30~79 보통 · 10~29 배고픔 · 1~9 몹시 배고픔 · 0 굶주림
```

| 구간 | 효과 | 고칠 곳 |
|---|---|---|
| 든든함 | 없음(표시만) | |
| 보통 | 없음 | |
| 배고픔 | 손일 기력 비용 ×1.2 | `rules/stamina.ts handCost()` 끝에 곱한다. 배부름을 받는 순수 함수 `hungerCostMul(full)`을 `rules/stamina.ts`에 둔다 |
| 몹시 배고픔 | 손일 기력 비용 ×1.4, 몸 바꾸다 실수할 확률 +0.03 | `handCost`, `transform.ts transformChance()` |
| 굶주림 | 손일 기력 비용 ×1.4, 실수 확률 +0.06, 상처가 저절로 낫지 않는다 | `transformChance()`(기존 `P.hunger >= 2` 줄은 지우고 이 규칙으로 바꾼다), `world.ts` heal 조건에 `P.full > 0` 추가 |

- 잠 회복: `stamina.ts restAmount()`의 "배가 고팠다" -25 조건을 `P.hunger >= 1`에서 **잠들 때 배부름 < 30**으로 바꾼다. `sleep()`이 잠들 때의 값을 기억해 넘긴다(잠자는 동안 배부름이 줄어들기 때문).
- 구간이 바뀌는 순간 로그를 한 줄만 남긴다(같은 구간에 머무는 동안 반복 금지). 예: 배고픔 "배가 고프다. 뭘 좀 먹어야겠다." / 몹시 배고픔 "속이 쓰리다. 손끝이 떨린다." / 굶주림 "배가 등에 붙었다. 이대로면 몸이 상한다." 마지막 구간을 저장할 필드 `P.fullBandLogged`.

## 5. 굶은 날(`P.hunger`)과 잇기

`needs.ts` 21:30 결산을 바꾼다.

- **전**: 그날 먹지 않았으면(`P.ateDay !== d`) `P.hunger++`.
- **후**: **21:30에 배부름이 0이면** `P.hunger++`. 그 뒤(3 이상이면 몸통 -1, 7이면 죽음)는 그대로.
- 이유: 아침에 배불리 먹었으면 저녁을 걸러도 굶은 날이 아니다. 게이지가 바닥난 채 밤을 맞아야 굶은 날이다.
- 21:30 로그 "오늘은 아무것도 먹지 못했다."는 "하루 종일 굶었다."로 바꾼다. 2일째 문장은 그대로.

## 6. 화면

- **기력 막대 옆에 배부름 막대**: [ui/hud.ts](../src/game/ui/hud.ts) `drawStamina()`와 같은 모양으로 `drawFull()`을 만든다. 아이콘 `iconFood`(이미 있다), 틀 `hpFrame`, 채우기 색은 50 초과 `hpFillGreen`, 30 초과 `hpFillYellow`, 그 밖 `hpFillRed`. 숫자도 적는다. 위 상자 폭(`boxW`)을 계산하는 `stamW`처럼 막대 폭을 더한다. 전투 중(`CB`)과 `P.gone`일 때는 기력처럼 숨긴다.
- **[내 정보]** [ui/panels.ts](../src/game/ui/panels.ts) 179줄 근처: `배부름 N (구간)`을 넣고, 굶은 날이 있으면 "N일째 굶었다"를 덧붙인다.
- **이웃이 먼저 거는 말**: [village/npcCare.ts](../src/game/village/npcCare.ts) `situationOf()`의 `playerHungry` 조건을 `(P.home.hunger >= 1 || P.full < 30)`로 넓힌다. 대사는 `remarks.json`에 이미 있다.
- **기력 막대 색 규칙과 헷갈리지 않게** 아이콘을 꼭 붙인다.

## 7. 저장

- `save.ts`는 `pd`의 모든 키를 `P`에 그대로 복사한다(366줄 근처). 그래서 새 필드는 저절로 저장된다.
- **옛 저장**에는 없다. 복사 뒤에 기본값을 넣는다: `if (typeof P.full !== 'number') P.full = 70;`, `P.breakfastDay ??= -1;`, `P.fullBandLogged ??= undefined`.

## 8. 하지 않는 것

- **NPC에게는 게이지를 주지 않는다.** NPC는 지금처럼 집 단위 `home.hunger`로 경제와 함께 돈다. 바꾸면 1,000일 시뮬레이션 밸런스가 다 흔들린다.
- 도둑이 빵을 훔치게 하는 것, 곳간 칸 위치 만들기는 이번 작업이 아니다.
- 집밥이 곳간을 줄이게 하는 것도 아니다.

## 9. 나눠서 만들기 (단계마다 확인)

각 단계가 끝날 때마다 `midas` 폴더에서 `npx tsc -b`, `npx eslint src/game`, `npm test`를 돌린다. 하나라도 실패하면 다음 단계로 가지 않는다.

1. `P.full` 필드, `player/hunger.ts`(상수·`tickFull`·`fullBand`), `needs.ts`에서 매 턴 줄이기, HUD 막대. **아직 아무 효과 없음.** 저장 기본값도 이 단계에 넣는다.
2. 채우기: `eat()`과 3장 표의 모든 길(아침밥 새로).
3. 손일로 줄어들기(`trySpendStamina`, `drainStamina`).
4. 구간 효과(4장)와 구간 로그.
5. 굶은 날 판정 바꾸기(5장), 잠 회복 조건, [내 정보], 이웃 말풍선.
6. 테스트(10장)와 문서.

## 10. 테스트 (scripts/test-gameplay.ts 맨 끝, 24번)

다른 시나리오처럼 `assert`로 쓴다. 최소한:

1. 깨어 있는 3시간(90턴) 동안 배부름이 약 12 줄고, 잠든 동안은 약 3 준다.
2. 빵 [먹기] → +40. 배부름 95 이상이면 먹지 않고 빵도 줄지 않는다.
3. 아침 7시 집 안 → 아침밥 +30, 같은 날 두 번은 안 먹는다. 집이 굶으면(`P.home.hunger = 2`) 안 먹는다.
4. 구간 경계: 30 → '보통', 29 → '배고픔', 0 → '굶주림'. 배고픔에서 손일 비용이 1.2배.
5. 21:30에 배부름 0 → `P.hunger` +1. 배부름 10 → 그대로.
6. 저장했다 불러와도 `P.full`이 남는다. `P.full`을 지운 옛 저장을 불러오면 70.

## 11. 끝나면 확인

- 시뮬레이션이 바뀌지 않아야 한다. 주인공이 없는 관찰 시뮬레이션이라 바뀌면 어딘가에서 `P.gone` 검사가 빠진 것이다.
  - `npm run sim -- --days 1 --seeds 412 --verify` → "하루 재현 일치", 해시 `4f90c48d…`
  - `npm run sim -- --days 7 --seeds 412` → 인구 61, 굶는 집 0
- 이 문서와 다르게 만든 곳, 숫자를 바꾼 곳은 `docs/HANDOFF.md` 맨 위에 이유와 함께 적는다.
- `ARCHITECTURE.md` 코드 지도에 `player/hunger.ts`를 한 줄 넣는다.
- 커밋은 사용자가 말할 때만 한다. 루트 `GEMINI.md`는 커밋하지 않는다.
