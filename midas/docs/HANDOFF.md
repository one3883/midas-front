# 인수인계 (2026-12-02)

다음 작업자(Codex 등 다른 AI 에이전트)가 바로 이어서 일할 수 있도록 정리한 문서다.

## 먼저 읽을 것

1. [../CLAUDE.md](../CLAUDE.md): 프로젝트 규칙과 세계관 핵심 규칙 1~56번. 글과 코드 모두 이 규칙을 지켜야 한다. 루트 `c:\midas-front\CLAUDE.md`는 같은 내용의 사본이다. 고칠 때는 **두 파일을 똑같이** 고친다
2. [player-day.md](player-day.md): 계절·날씨·기력·잠, 농사 계획과 남은 순서
3. [npc-ai.md](npc-ai.md): NPC 일과와 성향 행동 구조
4. [worldbuilding.md](worldbuilding.md): 전체 설정

사용자 쪽 원칙:
- 사용자는 한국어를 쓴다
- 지금은 게임 완성이 먼저다. 기능은 끝까지 구현하고, 연습 문제로 남기지 않는다
- 사용자가 설정을 고쳐 주면 CLAUDE.md 핵심 규칙에 한 줄로 추가한다

## 프로젝트 구조

- 게임 본체는 `midas/src/game/`이다. React가 아니라 **직접 만든 캔버스 엔진**이다 (320×180, 한 칸 8px, Minifantasy 에셋)
- `midas/src/engine/`과 `App.tsx`는 예전 관찰 모드 시제품(React)이다. 이번 작업과는 관계없다
- 에셋 원본은 `c:\midas-front\Minifantasy-as\`에 있다. `assets.json`에 적은 파일만 `npm run dev` 때 `public/assets/minifantasy/`로 복사된다
- 시간: `G.mins`가 흐른 분이고, 1턴은 2분이다. 플레이어가 움직일 때마다 `stepWorld()`가 돈다
- **git**: 브랜치 `feat/npc-traits-seasons-stamina`. `midas/` 전체가 이 브랜치의 첫 커밋(51582d4)에 한꺼번에 들어갔다. 그래서 이번 세션에서 바뀐 부분만 diff로 따로 볼 수 없다. 아래 파일 목록을 기준으로 삼는다. 사용자가 요청하기 전에는 커밋하지 않는다

## 확인 방법

```bash
cd midas
npx tsc -b          # 타입 검사 (지금 통과)
npx eslint src/game # lint (지금 통과)
npm run dev         # 브라우저 실행 (이번 세션에서는 한 번도 화면으로 확인하지 못했다)
```

브라우저 없이 로직만 확인하려면 `npx tsx`로 스크립트를 돌린다. 이때 아래가 필요하다.
- 지도 모듈 import: `map/map`, `map/traces`, `map/furniture`
- `initPeople()` → `initPlayer()` 순서로 호출
- `matchMedia`, `document`, `Image` 같은 브라우저 전역 흉내

이번 세션의 시험 스크립트는 모두 지웠다.

## 이번 세션에서 바꾼 것

### 새 파일
| 파일 | 내용 |
| --- | --- |
| `midas/src/game/units/leisure.ts` | NPC 쉬는 시간에 할 일을 성향 점수로 고른다 (`choosePastime`) |
| `midas/src/game/player/stamina.ts` | 주인공 기력, 잠자기, 새벽 2시 쓰러짐 |
| `midas/docs/npc-ai.md` | NPC 행동 구조 문서 |
| `midas/docs/player-day.md` | 주인공 하루·농사 계획 문서 |
| `midas/docs/HANDOFF.md` | 이 문서 |
| `AGENTS.md` (루트) | Codex용 안내. CLAUDE.md와 이 문서를 가리킨다 |

### 고친 파일
| 파일 | 바뀐 점 |
| --- | --- |
| `src/game/units/schedule.ts` | `plan()` 끝에서 `withPastime()`: 쉬는 시간이나 쉬는 날(7일에 하루)이면 leisure.ts로 고른다. `zone: 'to'`(특정 건물로 가기) 처리. NOON 문구 |
| `src/game/units/npcAI.ts` | 비상 반응 추가. 양심이 높으면 초소에 알리고(`alarm='foe'` → `foe.hunted`), 세뇌도가 높으면 뒤틀린 플레이어를 신고한다(`G.reportUntil`). 달아나는 거리는 생존 본능에 비례 |
| `src/game/village/economy.ts` | 품삯: 쉬는 날 일 안 하면 0, 평일 품삯 인상, `otDay`면 +2. 보온석은 **겨울에만** 산다. 얼어 죽는 문구 |
| `src/game/core/time.ts` | 달력 `calOf` (0일 = 412년 11월 1일). 계절 `seasonOf`, 날씨 `pickWeather`·`isWet`, 계절 기온 `tempAt`. 하루 폭염·혹한 삭제 |
| `src/game/core/state.ts` | `G.reportUntil`, `G.weather`, `G.sleeping`, `G.passOut` 추가 |
| `src/game/core/types.ts` | `Plan.to`, `Npc.pastime/why/otDay/alarm`, `Player.stamina/maxStamina/tiredLogDay` 추가 |
| `src/game/world.ts` | 맨 앞에서 `G.passOut` 처리. 자정에 날씨 뽑기, 계절 바뀜 알림, 새해 나이 +1(주인공 20세 알림). 시간 알림 문구. 폭염·혹한 경고 삭제 |
| `src/game/player/needs.ts` | 폭염·혹한 피해 삭제. `tickStamina` 호출. 품삯 일에 기력 5. 저녁밥 기력 +15 |
| `src/game/player/actions.ts` | 기력 0이면 걸음이 무거움 (`exhausted()`) |
| `src/game/player/transform.ts` | 변환에 기력 10 (`drainStamina`) |
| `src/game/player/player.ts` | 나이 19, 기력 100 |
| `src/game/save.ts` | `reportUntil`·`weather` 저장. `pastime`은 저장하지 않음. 옛 저장 불러올 때 기력 기본값 |
| `src/game/ui/hud.ts` | 계절·날씨·기온 줄, 기력 막대, 잠자기 버튼, NPC 정보창 "왜: 유대 82" 줄 |
| `src/game/ui/objective.ts` | 폭염·혹한 목표 삭제 |
| `src/game/render/render.ts` | 폭염 화면 효과 끔(`light.HEAT = 0`). 비·눈 오는 날 어둡게 |
| `src/game/render/sprites.ts` | 새 일 key 아이콘 (visit, care, tell, gaze, lock, book, scrounge, borrow, alarm) |
| `src/game/units/people.ts` | 같은 반 아이 나이 12 → 19 |
| `src/game/village/judgment.ts` | 심판 뒤 나이 12 → 19 |
| `src/game/units/dialogue.ts` | 나이 조건 12 → 19. 한낮·보온석 대사 |
| `src/game/main.ts` | 시작 문구 (열아홉 살, 열다섯에 주입) |
| `src/game/map/tiles.ts`, `map/furniture.ts` | 폭염·혹한 설명 문구 |
| `CLAUDE.md` (두 사본) | 시간 2층 구조, 주인공네 농부 집, 스타듀식 체력·농사, 규칙 53~56, 문서 링크 |
| `docs/worldbuilding.md` | 사철원 기둥(하늘막), 폭염·혹한 서술을 계절 기준으로 바꿈, 등잔주 농사·우물·씨앗 |

## 해결 안 된 문제 / 주의점

**이번 작업 때문에 생긴 것**
1. **브라우저로 확인하지 못했다.** 기력 막대 위치(왼쪽 위 2번째 줄 오른쪽), 잠자기 버튼, 정보창이 4줄로 늘어난 것, 비 오는 날 밝기를 화면에서 봐야 한다. 기력 막대가 긴 날씨 글자와 겹치거나 화면 밖으로 나갈 수 있다
2. **같은 반 친구 직업 이름이 아직 `'아이'`다.** 19세인데 식비가 1로 계산되고, 모르는 사이면 "이름 모를 아이"로 나오며, 아이 옷 그림을 입는다. 걸린 곳은 schedule.ts, sprites.ts, portrait.ts, dialogue.ts, economy.ts(식비), leisure.ts, npcAI.ts(`adult`), people.ts(`who`)다. `'학생'`으로 바꿀 때 이 파일들을 함께 고쳐야 한다
3. **주인공네 집(houses[5], h6) 식구가 농부 + 흙꾼이다.** 결정은 "농부 집"이므로 흙꾼을 농부로 바꿔야 한다 (people.ts `initPeople`)
4. **경제 균형이 바뀌었다.** 보온석을 겨울에만 사서 봄·여름·가을엔 집마다 하루 2냥이 남는다. 농사 수입이 들어온 뒤 함께 맞춰야 한다
5. **비 오는 날 빗방울 그림이 없다.** 어둡게만 한다
6. **안 쓰는 필드가 남았다.** `P.envAcc`, `G.envWarnAt`, `light.HEAT`(항상 0)는 폭염·혹한 피해용이었다. 지워도 된다
7. **잠은 `stepWorld`를 최대 1000번 연속으로 돌린다.** 그동안 화면을 그리지 않고 기록이 한꺼번에 쌓인다. 화면에 어떻게 보이는지는 확인하지 못했다
8. **`n.why`가 이전 쉬는 시간 값으로 남아 있을 수 있다.** hud.ts는 `u.plan === u.pastime.plan`일 때만 보여주므로 화면에는 문제가 없다. 다른 곳에서 `why`를 쓸 때는 같은 조건을 확인해야 한다
9. **순환 import가 있다.** leisure ↔ economy, stamina → world → needs → stamina. 함수 안에서만 서로 쓰므로 지금은 문제없다. 파일 맨 위(모듈을 불러오는 순간)에서 상대 모듈의 값을 읽으면 깨진다

**원래 있던 문제 (이번에 건드리지 않음)**
- save.ts 주석에 적힌 대로, 불러온 뒤 경비대장(`G.captain`)을 다시 연결하지 않아 체포가 일어나지 않는다
- judgment.ts: 플레이어 재질이 정해진 뒤 함수가 먼저 끝나서, 11:20 "심판이 끝났다" 기록이 나오지 않는다
- player/month.ts "한 달 보내기"는 화면에 연결되어 있지 않다. 품삯 숫자가 옛 값이고 기력도 반영하지 않는다
- CLAUDE.md의 기술 스택 줄 가운데 "저장은 IndexedDB(Dexie)"와 "사건은 `data/events/*.json`"은 아직 사실이 아니다. 지금은 localStorage에 저장하고, 사건은 코드 안에 있다

## 다음 작업자가 바로 할 일 (순서대로)

농사 시스템이다. 결정 사항은 player-day.md "농사 계획"과 CLAUDE.md 54~56번에 있다. 단계마다 `tsc`·`eslint`를 돌리고 실행해서 확인할 수 있는 크기로 나눈다.

1. **정리 (작은 것부터)**
   - h6의 흙꾼 → 농부 (people.ts)
   - 같은 반 친구 `'아이'` → `'학생'` (위 2번의 파일들. 식비 2, 어른 옷, "이름 모를 학생")
2. **인벤토리와 단축칸**
   - `Player`에 `inv: { id: string; n: number }[]`와 `hand`(고른 칸 번호)를 추가한다
   - 화면 아래에 단축칸을 그린다 (hud.ts. 조이스틱 자리 `JOY_W`는 비운다)
   - 지금 숫자로만 있는 `G.pdew`(사흘 이슬)와 `G.pknots`(핵)를 옮길지 정한다. 옮기면 save.ts도 고친다
   - 도구(괭이, 물뿌리개, 낫)와 씨앗을 아이템으로 둔다
3. **땅 갈기·물 긷기·물 주기**
   - 바라보는 칸(`P.facing` 또는 마지막 이동 방향)에 도구를 쓰는 동작과 버튼을 만든다
   - 칸마다 상태를 저장한다: 맨땅 / 간 땅 / 물 준 땅 (`Uint8Array`, traces.ts의 `crop`과 같은 방식). save.ts에도 넣는다
   - 기력: 땅 갈기 2, 물 주기 1 (`spendStamina`)
   - **우물** 타일을 새로 만들어 집 근처에 둔다. 물뿌리개는 우물에서만 채운다. 강물은 쓸 수 없다(규칙 19, actions.ts에 이미 강물 경고가 있다)
4. **작물 1종**
   - 작물 데이터는 코드 밖 `midas/data/crops.json`에 둔다 (자라는 날 수, 씨앗값, 판매가, 다시 열리는지, 계절, 그림 줄·칸)
   - 그림은 `Minifantasy_FarmSeedsAndCrops.png`를 쓴다 (`Crops/Info.txt`에 배치 설명이 있다). `assets.json`에 넣어야 복사된다
   - 새벽 결산(world.ts 자정 블록)에서 물 준 칸만 하루 자란다. `isWet(G.weather)`면 모든 밭에 물을 준 것으로 친다. 결산 뒤 물 표시를 지운다
   - 지금 NPC 농부가 다 익은 작물을 거두는 코드(npcAI.ts 6번 끝)는 플레이어 밭을 건드리면 안 된다. 칸 주인을 저장해서 구분한다
5. **판매**: 장터 상인(actions.ts `shop`)과 무역주 상단에서 작물을 판다. 하룻밤 씨앗은 비싼 특수 씨앗으로 상단에서 판다
6. **지도 넓히기와 버려진 밭**
   - 지금 지도는 64×44다 (map.ts `W`, `H`). 분지를 넓히고, 돌·잡초·그루터기가 덮인 버려진 밭 타일을 둔다
   - 치우는 데 기력이 든다(3 정도). 흙 자체는 늘지 않는다(규칙 36). 이미 깔린 흙을 되살리는 것이다
   - 지도를 바꾸면 씨앗 난수(`R`) 소비 순서가 바뀌어 마을 사람이 달라진다 (people.ts 주석 참고)
7. 계절별 작물, 물을 안 줘 시듦, 경제 균형 다시 맞추기 (위 4번 문제)

## 지켜야 할 것 (요약)

- 세계관 핵심 규칙과 어긋나는 글이나 코드를 쓰지 않는다. 특히 17·51번(근원지 비밀)은 초중반에 드러내지 않는다
- 글은 건조하고 담담하게 쓰고, 쉬운 말을 쓴다. 어려운 한자 조어를 새로 만들지 않는다
- NPC 쉬는 시간 고르기에 `Math.random`이나 씨앗 난수 `R`을 쓰지 않는다 (npc-ai.md "지켜야 할 것")
- `stepWorld` 안에서 `stepWorld`를 부르지 않는다. 필요하면 `G.passOut`처럼 표시만 해 두고 다음 턴 맨 앞에서 처리한다
- 장르 방식(땅 갈기·물 주기·날마다 자람)은 가져와도 되지만, 스타듀밸리의 작물 이름·화면·숫자를 그대로 베끼지 않는다
