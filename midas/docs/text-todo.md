# 제미나이에게 맡길 문장 목록

게임 코드에 `[임시]`로 시작하는 자리표시 문장을 넣어 두고, 실제 문장은 나중에 제미나이로 한꺼번에 쓴다(2026-12-13 사용자 결정).

## 쓰는 법

- 새 `[임시]` 문장을 코드에 넣으면 이 문서의 "남은 문장"에 한 항목을 더한다.
- 문장을 채우면 그 항목을 "채운 문장"으로 옮기고, 코드의 `[임시]` 자리표시를 바꾼다.
- 남은 `[임시]` 확인: `grep -rn "\[임시\]" midas/src midas/data`
- 한꺼번에 채우기: `cd midas && node scripts/temp-text.mjs extract`로 `tmp-text/묶음-*.md`(번호·맥락·배경 설명이 붙은 목록)를 만들어 제미나이에 하나씩 붙여 넣는다. 답(`번호 | 문장` 줄)을 `tmp-text/답-1.txt`처럼 `답`으로 시작하는 파일에 저장하고 `node scripts/temp-text.mjs apply --dry`로 검사, 이상 없으면 `apply`로 코드에 넣은 뒤 `npm run check`. 같은 원문은 번호 하나로 묶여 모두 함께 바뀌고, `${…}`·`{name}` 빈칸이 원문과 다르면 그 줄은 넣지 않는다. `tmp-text/`는 git에 올리지 않는다

## 제미나이에 붙여 넣을 머리말

```
다크 판타지 마을 시뮬레이션 게임의 한국어 문장을 써 줘. 항목마다 후보 3개씩.
톤: 건조하고 담담하게. 과장된 감탄 없이. 중세 농사 마을.
"변환"이라는 말은 쓰지 않는다. 사람을 부르는 "기둥"은 "마법사"로 쓴다. "현자"는 쓰지 않는다.
빈칸({name}, {house} 등)은 그대로 두고, 조사는 "{name}이"처럼 받침 있는 쪽으로 써 줘(코드가 고친다).
```

## 남은 문장

2026-12-31에 남은 57개를 `tmp-text/제미나이-프롬프트.md` 하나로 묶었다(번호는 `tmp-text/items.json`과 같다. 답을 넣기 전에 `extract`를 다시 돌리지 않는다). 채운 뒤에는 `scripts/test-schoolmate-fight.ts`의 `[임시]` 제목 기대도 고친다.

- `village/bodySpoils.ts`의 소문: 이웃이었던 뒤틀린 자({name})의 굳은 몸을 쓰러뜨린 주민({who})이 가져가 식구가 묻을 몸이 없다.
- (낱말만 바꾼 문장, 어색하면 다시 쓰기) 핵을 굳은 몸으로 바꾼 것: `data/dialogue/lines.json`의 상인 1·헌터 4, `data/dialogue/village.json twistedKilled` 2, `player/actions.ts` 헌터의 동행 대사, `village/lifeStories.ts` 헌터, `data/codex/relics.json` 헌터의 도끼, `player/transform.ts` 헌터에게 죽은 끝. 두고 간 금 몸 곁의 말(`map/corpses.ts pickUpCorpse`, `units/npcAI.ts`)도 고쳤다.
- `player/bodySale.ts`와 `ui/storePanel.ts`의 잡화점 신체 탭, 가격·비공개 거래 설명, 거래 불가 사유, 영구 손실 확인과 구매 결과. 확인 뒤 주인공이 스스로 해당 부위를 금으로 바꿔 잘라 파는 장면이다. 거래를 소문으로 내지 않는다. `${part}`와 `${BODY_SALE_PRICE}`는 부위와 금액에 맞춘다.
- `player/limbs.ts`의 나무 팔 이름·쓰임·설명·내구도 0 문장. 도구를 쥐는 팔이다.

- `player/hunger.ts`의 배부름 30 경고, 잠을 깨우는 배부름 10 경고, 배부름 0의 오른팔 사망 사유. 남은 끼니와 오른팔의 위험을 알린다.
- `battle-dd/engine.ts whyNot`의 배부름 부족. 배부름이 5 이하면 개방 단추에 표시한다.
- `ui/objective.ts`의 끼니 목표 제목과 다음 행동. 오른팔과 나눌 끼니가 급한 상황이다.
- `player/stamina.ts`의 취침 거절과 허기로 깼을 때의 부분 회복 기록. 아침까지 버틸 수 없는 경우와 잠을 일부만 잔 경우다.
- `ui/objective.ts`의 함께 먹을 음식 고르기 안내, `prologue/cookie.ts`의 존중 단계 묘사·기록과 `{p}`의 몸을 살피는 대화·묘사.
- `prologue/scholar.ts`의 학자 탐색 목표와 첫 만남에서 배부름이 바닥나는 위험을 알리는 대사, `prologue/cookie.ts`의 과자 먹기 선택지, `combat/outing.ts`의 상처가 없는 경우 도시락 기록.
- `village/npcStores.ts`의 대장간 도구 탭, 보유·강화 중 및 가방 부족 사유, 도구 구매 결과. 구매 결과의 이름과 값 표현은 유지한다.

- `combat/duel.ts joinFieldDuel`의 `[임시] 싸움에 끼어든다.` 주인공이 이미 맞붙은 마을 대열의 우리 편에 들어가는 순간의 기록 한 줄.

- 라그나와 올리버의 대사 여섯, 라그나의 소문, 근육 2단계 설명은 사용자가 쓴 글이라 `[임시]`가 없다 (2026-12-29)

- 주인공의 오른팔 (2026-12-29)
  - `battle-dd/engine.ts crack`: 잇달아 분사해 점토에 금이 갈 때 머리 위에 뜨는 짧은 말. `battle-dd/words.ts`: 그 규칙을 알리는 기술 설명
  - `combat/duel.ts`: 성 안이라 오른팔을 감추고 싸울 때의 기록
- 샤를로트의 재질 `뻗어 나가는 강철` 설명 (`data/lore/materials.json`): 사용자 설정을 줄여 적어 `[임시]` 없이 넣었다

- 다듬으면 좋은 글: 카스퍼의 재질이 밀랍에서 `잔재주를 부리는 가루`로 바뀌어 `materials.json`의 [원리]·[바꾸는 자리]와 `village/questPartyLines.ts` 대사 셋에서 밀랍만 가루로 고쳤다 (2026-12-28, `[임시]` 없음)
- 재질로 할 수 있는 일 24줄 (2026-12-28)
  - `rules/materials.ts POWER`·`materialPower()`: 재질마다 한 줄(예: 석회석 `몸이 잘 부서지는 흰 돌이 된다`)과, 심판 전인 사람·무엇인지 모르는 재질. 작은 창에 들어가는 짧은 글이라 `[임시]` 없이 넣었다. 한 줄에 20자 안쪽이면 좋고 두 줄까지 보인다

## 더 쓰면 좋은 글: 함께 걷는 동료의 말 (2026-12-28)

`data/dialogue/banter.json`. 지금은 주민 수다와 한마디에 있던 문장을 빌려 쓴다. 줄을 더하면 바로 나온다. 40자 이내.

- `walk` 걸으며 심심해서 꺼내는 혼잣말, `pairs` 두 동료가 주고받는 [말, 대답], `outside` 성 밖, `wet` 비 오는 날, `evening` 해 질 무렵, `hurt`·`tired` 주인공이 다치거나 지쳤을 때
- `pass` 친한 사람이 스쳐 가며 건네는 말(아는 사이·친한 사이·가까운 사람)

## 더 쓰면 좋은 글: 인물 창 [재질] 탭 (2026-12-28)

토벌대 네 사람의 재질은 사용자가 준 글로 채웠다. 아래 재질은 한 줄·계열·사회의 평가만 나온다. `data/lore/materials.json`의 그 재질에 `"more": [["원리", "…"], ["약점", "…"], ["사회의 평가", "…"]]`를 더하면 길어진다. 제목은 마음대로 정해도 되고, 말끝은 "~다"로 쓴다. `[임시]` 자리표시는 넣지 않았다.

- 화강암, 모래, 진흙, 점토, 석회석, 이끼 낀 돌, 기름, 연기, 근육, 뼈, 소금, 잿가루, 불, 전기, 쇠, 강철, 금, 기름진 흙

## 채운 문장

### 2026-12-29 Claude가 채움 (사용자 요청)

유물 1~4단계, 유물의 내력, 내구도, 기벽 기술 이름, 식구를 뒤따르려는 소문 등 남아 있던 `[임시]`를 모두 채웠다(코드 75줄, 남은 `[임시]` 0곳). 대부분은 자리표시 문장을 그대로 쓰고 열 줄 남짓만 다듬었다. 이미 저장된 연대기에 남은 옛 문장은 그대로 보일 수 있다.

### 2026-12-28 주민 재질과 마법사 사건 (Claude가 채움, 사용자 요청)

- 주민 재질 31가지의 한 줄·약점·[바꾸는 자리] 등 (`data/lore/materials.json`), 브루노의 정보 창 한 줄 (`village/lifeStories.ts`)
- 마법사 살해범의 동기 넷 (`village/mystery.ts caseDetailsFor`), 마법사 집안에 당한 이야기 둘을 저택 마법사들에게 당한 이야기로 고친 것 (`data/dialogue/secrets.json` `pillar_wrong_land`·`pillar_wrong_debt`)

### 2026-12-28 토벌대의 마지막 싸움 (사용자 요청)

- `village/questPartyLines.ts`에 물러날 때 본 모습과 한 방의 결과, 더디게 아무는 상처 및 오래된 이야기의 끝말을 네 사람의 말투로 채웠다. `TALE_AFTER` 48줄, `TALE_BLAST` 60줄, `TALE_HEAL` 8줄, `TALE_OLD` 4줄이다. 검토하며 Claude가 `TALE_FADE` 8줄과 쏘지 못한 날의 `NO_SHOT` 7줄을 더했다.

### 2026-12-28 토벌대 네 사람 대사 전면 재작성 (사용자 요청)

- 토벌대 네 사람(메이브·다프네·아리아·카스퍼)의 모든 대사 847줄을 새로 채웠다 (`village/questPartyLines.ts`: `DAILY` 40×4, `HOME` lodger 12×2 / housed 12×2, `MORNING` 10×4, `INN` 12×4, `REST` 10×4, `WET` 비·눈·폭풍 각 4×4, `OUT` 10×4, `PLACE` 6곳×4×4 / `PLACE_REST` 2×4, `TODAY` 3×4, `WAS` 5종×4×4, `WON` 10×4, `LOST` 10×4, `EMPTY` 5×4, `RIM_OUT` 5×4, `RIM_BACK` 5×4, `SPENT` 15, `CARRYING` 8×3, `CORE_HELD` 4×4, `CORE_STOCKED` 8×4). `WET`을 비·눈·폭풍으로 나누고 `PLACE`·`TODAY`·`WAS`를 배열로 확장했다 (`village/questParty.ts`).

### 2026-12-28 Claude가 채움 (사용자 요청)

- 남아 있던 `[임시]` 104줄을 모두 채웠다(코드 20개 파일. 학교·계약, 바라는 것, 탓과 값 받기, 온몸 바꾸기, 식구 유물, 재질 기술, 라그나, 여관 약속). 대부분은 자리표시 문장을 그대로 쓰고 20줄 남짓만 다듬었다. `moods.json event.blame`은 세 줄이 되었다. 남은 `[임시]` 0

- 토벌대 네 사람의 모든 대사를 새로 썼다 (`village/questPartyLines.ts`). 아래 Gemini 항목의 `PARTY_LINES`·`HOME_LINES`·`TRIP_LINES` 등은 이 파일로 바뀌었다.
- 숲의 왕의 핵: 잡화점에 맡기러 가는 상태 문구 (`village/questParty.ts`), 구매 문구 (`ui/storePanel.ts`), 학자가 산 핵을 확인하는 말과 입단을 권하는 까닭 (`prologue/scholar.ts`)

### 2026-12-28 Gemini가 채움 (사용자 요청)

감정 카드 조합 문장 `data/dialogue/moods.json`을 새로 작성하고, 밀린 `[임시]` 문장 57줄(토벌대·의뢰 게시판·배달/재료·점술사)을 모두 채웠다. 그 뒤 Claude가 `moods.json`을 검토해 어색한 조각 22개를 고치고, 끝난 일을 말하는 조각 `after` 18개를 새로 썼다. `after`는 마음에 들지 않으면 제미나이로 다시 쓴다.

- 토벌대 네 사람의 토벌 나간 날 문장 22줄 (`village/questParty.ts TRIP_LINES`·`EMPTY_LINE`·`RIM_LINES`·`WAS_LINES`·`tripLine`, `player/actions.ts playerAttack`, `ui/questPanel.ts REFUSED.out`)
- 여관 의뢰 게시판 토벌대 네 사람 대사 19줄 (`village/questParty.ts PARTY_LINES`·`HOME_LINES`)
- 여관 게시판 안내·기록과 배달·재료 의뢰 (`village/questBoard.ts`, `ui/questPanel.ts`, `player/actions.ts openHouseholdHelp`)
- 광장의 점술사 9줄 (`village/fortune.ts LINES`, `data/dialogue/lines.json` `점술사`)

### 2026-12-27 Claude가 채움 (사용자 요청)

가게 새 식구(의수상점·목수의 집)의 대사와 이야기, 산딸기 설명, 말 파는 여관 주인, 가게 이어받기 문장도 함께 채웠다.

- 회관 비밀 벽과 지하실 4줄 (2026-12-27)
  - `village/hallDungeon.ts pullLever`: 누가 보고 있어 레버에 손댈 수 없다({name}) / 레버를 당겨 벽이 열린다 / 레버를 되돌려 벽이 닫힌다
  - `village/secrets.ts noticeCellarKin`: 남의 집 지하실에서 숨긴 뒤틀린 식구를 봤다({집 이름}, {식구 이름})

- 대열 전투 아래 창 7줄 (2026-12-27). 화면에서는 `[임시]`를 떼고 보인다. 아주 짧게 쓴다
  - `battle-dd/view.ts`: 후퇴 단추 설명(싸움에서 빠져나간다 / 지금은 물러날 수 없다), 고른 물건 설명(이 싸움에서는 쓰지 못한다 / 지금은 쓸 수 없다 / 이 상대에게는 통하지 않는다 / 상대를 누르면 쓴다)
  - `combat/rowDuel.ts`: 상대가 먹지 않는 것을 골랐을 때(이것은 받지 않는다)

- 클라라 되돌리기 여름 재료 2줄 (2026-12-27). 큰문어 먹물주머니를 상어 이빨로 바꿨다
  - `player/inventory.ts`: 물건 이름(상어 이빨)
  - `ui/bagPanel.ts`: 가방 설명 한 줄(물속에서 쓰러뜨린 상어에게서 건진 이빨. 떠돌이 학자에게 가져간다)

- 여관에서 앉아 먹기 7줄 (2026-12-27). 짧고 담담하게 쓴다
  - `village/dishes.ts`: 여관에서 저녁을 먹는다(외지인을 골랐을 때 보이는 "지금 하는 일")
  - `village/playerDining.ts`: 주문을 받으러 오는 사람이 없다 / 무엇을 시킬까? (가진 돈 N닢) / 앉아서 음식을 기다린다 / 돈이 모자라 음식을 도로 물렸다 / {음식} 한 그릇이 앞에 놓였다. N닢을 치렀다 / 그릇을 깨끗이 비웠다
- 집 저녁상 5줄 (2026-12-27). 주민을 골랐을 때 보이는 "지금 하는 일" 한 줄이다. 짧게 쓴다
  - `village/supper.ts`: 저녁상에 둘러앉는다
  - `village/supperService.ts`: 저녁상을 차린다 / 빈 저녁상 앞에 앉아 있다(먹을 것이 없는 집) / 식구와 저녁을 먹는다 / 저녁을 먹고 식구와 앉아 있다

- 외출 `combat/outing.ts` (2026-12-26). 도시락을 싸 들고 남문을 나서 가을빛 구릉에서 싸움 셋을 지나 돌아온다. 숫자와 자리 이름(구릉 어귀·구리 바위·작은 바위산)은 남긴다
  - 창 3개: 도시락 싸기(셋까지, 외출 중에는 도시락만 먹는다는 뜻), 길목에서 짐승이 막고 있음, 갈림목(다음 자리, 쓰러지면 주운 것을 잃는다는 뜻)
  - 기록 12줄: 떠남, 외출 중 다른 것을 먹으려 할 때, 숨기 성공·실패, 도시락 던져 줌, 내가 먹음, 동료가 먹음, 더 간다, 돌아선다, 쓰러져 잃음·잃은 것 없음, 마침
  - [목표] 창: 제목 1개, 다음 할 일 2줄, 남은 도시락 1줄
  - 선택지 단추(몸을 숨겨 지나간다·맞서 싸운다·더 간다·돌아간다 등)는 쉬운 말로 바로 써 두었다. 바꾸고 싶으면 함께 고친다

- 마르지 않는 물뿌리개 3줄 (2026-12-26). 희귀 유물. 마개를 한 번 뽑은 뒤로 맑은 물이 그치지 않는다
  - `ui/bagPanel.ts ENDLESS_CAN_DESC`: 그림 카드·가게 설명. 우물에 가지 않고 물을 주지만 기력은 그대로 든다는 뜻은 남긴다
  - `village/npcStores.ts` 산 뒤 한 줄: 400닢에 샀고, 쓰던 물뿌리개는 상인이 가져갔다
  - `rules/farming.ts` 우물에서 쓸 때 한 줄: 길을 필요가 없다

- `combat/duel.ts startDuel` 1줄 (2026-12-26): 가시등 도마뱀과 싸움이 시작될 때의 기록. 앞에 `가시등 도마뱀이`가 붙는다. 뜻: 가시 돋은 등을 세우고 이쪽을 노린다

- 5장부터의 대사를 오프닝에 맞춤 (2026-12-25, 사용자 요청으로 Claude가 직접 씀)
  - `prologue/ch6.ts`: 부모의 한마디 `parentLine` 6줄, 시작 소문, 감시꾼 기록, 오른팔이 어깨를 무는 기록 2줄
  - `prologue/classmate.ts`(지붕 위로 날아가는 걸 봤다, 어깨까지 갑옷), `restore.ts`(같이 날았지), `cookie.ts`(어깨. 아파?), `scholar.ts`(네 어깨부터 다 먹는다)
  - `village/playerLife.ts`(버려진 집에 숨어 살기), `units/dialogue.ts` 철의 기사 한 줄
- 대열 전투의 모든 낱말과 안내 (2026-12-25, 사용자 요청으로 Claude가 직접 씀, 남은 `[임시]` 0)
  - 1장 골목 안내 3줄과 사내 둘을 모두 눕혔을 때 1줄(`prologue/ch1.ts`), 숲의 왕 요령 4줄·기록·[목표](`prologue/ch6.ts`)
  - 직업 15개와 기술·마음 상태(`battle-dd/roster.ts`), 적 99종과 기술(`bestiary.ts`), 갈 곳(`monsters.ts`), 장신구 490개(`trinkets.ts`), 싸움 중 짧은 말(`engine.ts`·`view.ts`), 말 걸기와 짐승 기술 이름(`combat/rowDuel.ts`)
- 5장 첫날 도적과 반 친구의 구조 (2026-12-24, 사용자 요청으로 Claude가 직접 씀). 맥락: 숨어 지내는 첫날 집 앞, 혼자 다니는 도적이 주인공의 오른팔을 노린다. 혼자 싸워 지면 클라라의 반 친구(남색 긴 머리, 흰 망토, 말수 적음)가 제 머리카락을 굳혀 칼을 막고 함께 싸운다
  - `prologue/ambush.ts`: 도적 등장·대사·선택지, 패배 문장, 구조 장면, 함께 졌을 때, 이긴 뒤 동료 튜토리얼(“혼자서는 이기지 못하는 적도 동료가 있으면 이길 수 있다”는 뜻은 꼭 남긴다. 테스트가 이 문장을 찾는다)
  - `battle/view.ts battleEndCopy`: 진 판의 끝 카드 제목과 한 줄
  - `battle/fighters.ts classmate`: 기술 설명 셋
- 2026-12-28 토벌대 네 사람의 대열 전투 기술 이름 24개(`village/questBattle.ts`)와 구경 화면의 단추·카드 글(`ui/fightWatch.ts`, `battle-dd/view.ts`): 사용자가 맡겨 Claude가 직접 채움
- 2026-12-24 한꺼번에 채움(사용자 요청으로 Claude가 직접 작성, `[임시]` 175개, 남은 `[임시]` 0곳). 무기 기술 이름 다섯을 다듬었다: 정수리 내려베기·갑옷 부수기·팔 깊이 베기·다리 크게 베기·창대로 밀치기.

  - 위태로운 집 `units/leisure.ts`·`village/plea.ts`·`village/economy.ts wearHardHouses`·`village/askNews.ts`·`player/actions.ts`(2026-12-24, `docs/emergent-story.md` "위태로운 집"): ① 하는 일 표시 2줄(이웃 `${이름}`네에 먹을 것을 청하러 감 / 보온석 값을 빌리러 감) ② 청했지만 그 집도 내줄 것이 없었다는 개인 기록 1줄 ③ 춥고 굶어 쓰러짐 3줄(개인 기록 / 주인공 집 식구일 때 기록창 / 마을 소문) ④ 안부를 물었을 때 대답 6줄(굶는 집 2, 냉골 2, 별일 없음 2) ⑤ 대화 선택지 1개(별일 없는지 묻기).
  - 대치 전투 자르기 `battle/engine.ts`·`battle/foes.ts`(2026-12-17, `docs/combat.md` 8장 "자르기와 쓰러진 뒤"): ① 기술 이름 1개(`팔다리 자르기` 결) · 기본 예고 1줄 · 기본 동작 1줄 · 닿지 않아 빗나감 1줄 ② 막기로 막아냈을 때 외침 1줄(`칼날을 막아냈다 — 깊은 상처만 남았다` 결) · 묶인 오른팔(클라라) 막아냄 외침 1줄 · 잘렸을 때 외침 1줄(빈칸 `${iga(p.name)}`, `○○가 잘려 나갔다` 결) ③ 지팡이 도적 왼손 단검 자르기 예고·동작 2줄.
  - 기본 나무 의족 `player/limbs.ts LIMBS.woodLeg`·`WORN_OUT.woodLeg`(2026-12-17): 이름 1개(`나무 의족`), 용도 1줄(`잃은 다리의 걸음을 되찾는다`), 상점·가방 설명 1줄, 내구도 소진 기록 1줄.
  - 대치 패배 의원(5장 자기 집) 깨어남 · 의족 빚 `player/debt.ts`·`ui/objective.ts`(2026-12-17, `docs/combat.md` 8장 "자르기와 쓰러진 뒤"): ① 빚 사유 1개(`의족 값`), 의수 장인 대화 선택지 1개(`빚을 갚는다 (남은 N닢)`), 빚 갚기 대사 3줄(빈손 / 일부 상환 / 완납) 및 기록 2줄 ② 본편 의원 깨어남 기록 2줄·나레이션 2줄·의원 대사 2줄(의족을 달았을 때 / 안 달았을 때) ③ 5장(`ch6`) 자기 집 깨어남 기록 2줄·나레이션 2줄(반 친구 동료 이름 있을 때 / 없을 때) ④ [목표] 제목·안내 2줄(`의족 빚 갚기` / `${creditor}에게 남은 N닢을 갚는다`) · 상황 칸 꼬리(`빚 N닢`).
  - 대치 전투 무리 대응 기술 `battle/engine.ts`·`battle/foes.ts`(2026-12-18, `docs/combat.md` 8장 "무리 대응 균형"): ① `thrash`(숲의 왕·곰·큰문어) 기술 이름 1개(`마구 휘두르기` 결) · 기본 예고 1줄 · 기본 동작 1줄 · 멀리 빗나감 1줄 ② `flurry`(도적·지팡이 도적) 기술 이름 1개(`몰아 베기` 결) · 기본 예고 1줄 · 기본 동작 1줄 · 멀리 빗나감 1줄 ③ 적별 변형 예고·동작 6줄(곰 2줄, 지팡이 도적 2줄, 큰문어 2줄).
  - 도끼·곡괭이 가방 설명 `ui/bagPanel.ts describeItem`(2026-12-18): 처음부터 가진 도구라 어디서 샀는지 말하지 않는 도구 설명 2줄(도끼 1줄, 곡괭이 1줄 — `[E]`로 사용·아이템 줄에서 손에 들어야 쓴다는 안내로).
  - 남서 영역 곰 경고 `units/foes.ts updateFoe`(2026-12-18): 주인공이 곰 영역에 들어와 처음 들켰을 때 곰이 쫓지 않고 으르렁거리며 경고하는 기록창 문장 1줄.
  - 대치 전투 결과 창 · 적 정보판 기술 목록 `battle/engine.ts formatFoeResultLines`·`battle/view.ts`(2026-12-18, `docs/combat.md` 8장 "예고 창 → 결과 창"): ① 결과 창 머리말 2개(`결과` / `방금 한 행동` 결) · 행동 전 문구 1줄(`아직 움직이지 않았다` 결) ② 결과 한 줄 형식(`{적} · {기술} — {부위}로 · {칸}번 칸 {이름}의 {부위} {결과}` 결) ③ 적 정보판 기술 목록 제목 1개(`가진 기술` 결) · 무리 전용 꼬리표 1개(`우리 편 N명+` 결, 빈칸 `${m.minParty}` = 2 또는 3).
  - 대치 전투 쏘는 무기 칸 감점 안내 `battle/engine.ts heroActions slotNote`(2026-12-18, `docs/combat.md` 8장 2차): 1번 칸에서 쏘는 기술을 쓸 때 명중이 깎인다는 안내 1줄(`${mySlot}번 칸에서는 명중 -${pen} (2~4번 칸에서 잘 맞는다)` 결).
  - 도구를 손에 들라는 안내 `rules/gathering.ts applyGather`(2026-12-18): 도끼·곡괭이를 가졌지만 아이템 줄에서 고르지 않고 찍었을 때 기록 1줄(빈칸 도구 이름 `${TOOL_NAME}`, `도끼를 손에 들어야 한다. 아이템 줄에서 도끼 칸을 고른다.` 결).
  - 대치 전투 2단계 칸 이동·밀기/당기기·도망 문구 `battle/engine.ts`(2026-12-18, `docs/combat.md` 7장 "대치 전투 개편 2단계"): ① 기술 설명 4줄(`다가가기`·`물러서기`·`도망치기`·`쇠갈고리 팔`) ② 칸 사거리 불가 사유 5줄(이미 맨 앞 칸에서 맞붙어 있다 / 이미 맨 뒤 칸이다 / 이미 맞붙어 있다 / 앞 칸으로 옮겨야 닿는다 / 칸이 멀어 닿지 않는다 / 갈고리가 닿지 않는다) ③ 쇠갈고리 끌어내기 외침 1줄(`${iga(b.foe.name)} 앞 칸으로 끌려 나왔다` 결).
  - 대치 전투 3단계 부위 파괴 효과 문구 `battle/engine.ts`·`battle/view.ts`(2026-12-18, `docs/combat.md` 7장 "대치 전투 개편 3단계"): ① 출혈 시작·진행·지혈 외침 4줄(적 깊은 상처 출혈 / 우리 몸통 출혈 / 차례 시작 출혈 피해 / 출혈 막음) ② 적 부위 파괴 외침 3줄(머리 휘청임·명중 하락 / 다리 주저앉음·이동 불가·회피 하락 / 무기 떨어뜨림) ③ 우리 부위 파괴 외침 4줄(머리 문턱·휘청임 / 왼팔 힘 약해짐 / 오른팔 무기 놓침 / 다리 넘어짐·이동·도망 불가·회피 하락) ④ 상태 칩 3줄(`출혈 N차례 — 천으로 막는다` / `팔 부상 · 힘 약해짐` / `무기 떨어뜨림`).
  - 대치 전투 4단계 무기별 기술 4개 문구 `battle/weaponSkills.ts`·`battle/engine.ts`(2026-12-18, `docs/combat.md` 7장 "대치 전투 개편 4단계"): 단검·봉·손도끼·도리깨·롱소드·창·전투도끼·대검 8종 × 4기술 = 이름 32개 + 설명 32줄, 효과 외침 3줄(`다리가 꺾여 넘어졌다 — 다음 행동이 끊긴다` / `뒤 칸으로 밀어냈다` / `앞 칸으로 끌어당겼다`), 왼팔 무기 놓침 1줄(`왼팔을 못 쓴다 — 무기를 놓쳤다`).
  - 대치 전투 무기 떨어뜨리기·주먹질 문구 `battle/engine.ts`(2026-12-18, 검토 수정 A): ① 맨손 대체 공격 `HERO_SKILLS.punch` 이름·설명 2줄(`주먹질` / `무기를 놓쳐 맨주먹으로 붙어서 친다` 결) ② 무기 기술 불가 사유 1줄(`무기를 놓쳤다`) ③ 응급 지혈 시 무기 회수 외침 1줄(`무기를 다시 쥐었다`).
  - [제작] 탭 화면 낱말 `rules/recipes.ts craftRows`, `ui/bagPanel.ts drawCraftList`(2026-12-18): ① 배운 제작법 이름 옆 "지금 `${count}`개 만들 수 있다" 결 짧은 꼬리표. ② 안 배운 제작법 줄 "`${teacher}`에게 배운다 · `${learnCost}`닢" 결(빈칸은 직업 첫마디와 값). ③ "먼저 `${이름}` 만드는 법을 배워야 한다" 결. ④ 인연·날짜 조건이 있을 때 내용을 밝히지 않는 한 줄("더 가까워지면 가르쳐 준다" 결). ⑤ 가구를 하나라도 알면 목록 아래 놓는 법 한 줄("만든 가구는 손에 들고 놓을 곳을 바라보며 [E]를 누른다" 결). 모두 좁은 칸이라 짧게.
  - 목수에게 맡기는 집 공사 `player/actions.ts` 목수 대화·`openHomeWorkMenu`, `village/homeWorks.ts HOME_WORKS`(우리 집 늘리기 2단계, 2026-12-18): ① 공사 중에 목수에게 말을 걸면 하는 첫마디 1줄. 빈칸 `${doing.name}`(공사 이름, 예: 오른쪽 외양간)과 `${homeOrderDaysLeft()}`(남은 날 수)를 넣어 무엇을 짓는지와 며칠 남았는지 말한다(지금 "X 공사 중이다. N일 남았다." 결). ② "집을 손본다"를 누르면 목수가 공사 목록을 내밀며 하는 말 1줄(빈칸 없음, 지금 "어디를 손볼까?" 결). ③ 오른쪽 외양간이 다 지어졌을 때 기록창 줄 1개(빈칸 없음. 왼쪽은 "목수가 집 옆 축사를 다 지었다. 장터 좌판에서 가축을 사 들일 수 있다."를 그대로 쓴다).
  - 대장장이 대화 선택지 `player/actions.ts`(2026-12-18, tools-hotbar-ore-request 3장): 어느 지역에서 무슨 광석이 나는지 듣는 짧은 선택지 1개(`광맥 얘기를 듣는다` 결). 대답은 원래 있던 대사에 새로 붙은 한 줄만 채운다: 석탄과 주석은 구리 곡괭이부터 캘 수 있고, 돌 광맥은 네 곳 어디에나 있다.
  - 대장장이 [도구 강화]·석탄 창 `player/actions.ts openUpgradeMenu`·`openCoalMenu`(2026-12-18, tools-hotbar-ore-request 5·6장):
    - 맡긴 연장이 다 되었을 때 첫 줄 / 아직 벼리는 중일 때 첫 줄 / 가진 연장 가운데 더 벼릴 것이 없을 때 한 줄
    - 곡괭이를 올리면 더 캘 수 있는 것을 알리는 한 줄(단계 이름, 광맥 이름들이 들어간다)
    - 대장간에 남은 석탄 수를 알리는 한 줄
  - 석탄을 사려는데 대장간에 모자랄 때 `player/gathering.ts buySmithCoal`(2026-12-18): 남은 수가 들어간 한 줄.
  - 곡괭이 단계가 모자란 광맥을 쳤을 때 `rules/gathering.ts applyGather`(2026-12-18): 이 곡괭이로는 캘 수 없고 어느 단계부터 되는지 한 줄(광맥 이름, 단계 이름).
  - 도끼·곡괭이 설명 `ui/bagPanel.ts describeItem`(2026-12-18 고침): 손에 들고 쓰는 법. 곡괭이는 돌·구리·철은 쇠 곡괭이로, 석탄·주석은 구리 곡괭이부터 캔다는 것도.
  - 용광로 창에서 주괴가 다 녹았을 때 `ui/furnacePanel.ts`(2026-12-18, home-horse-smelting-request 2단계): 가득 찬 막대 밑에 붙는 아주 짧은 말(열 글자 안쪽). 녹는 중에는 같은 자리에 "두 시간쯤 남았다"가 나온다. 빈칸 없음.
  - 서랍이 다섯 가지로 찼을 때 `player/storageMenu.ts DRAWER_FULL_MSG`(2026-12-18, home-horse-smelting-request 1단계): 주인공 집 서랍에 새 종류를 넣으려다 막힐 때 넣기 메뉴 머리에 붙는 한 줄. 같은 종류는 더 넣을 수 있다는 뜻도 담는다. 빈칸 없음(`서랍`, 5는 코드가 넣는다).

- 2026-12-17 한꺼번에 채움(사용자 요청으로 직접 작성, `scripts/temp-text.mjs apply` 320개 + 따옴표 중첩 5곳 직접 수정, 총 325개 · 코드 357곳, 남은 `[임시]` 0곳). 옛 자리표시 문구를 비교하던 `scripts/test-gameplay.ts` 7곳을 새 문장에 맞게 고치고 `npm run check` 통과. 아래는 이번에 채운 항목들이다.

  - 프롤로그 4장 첫머리 `prologue/ch5.ts chapter5`(2026-12-17): 클라라가 뒤틀리는 그림 두 장에 붙인 나레이션 2줄.
  - 들짐승 대치 전투 `battle/foes.ts WILD_FOES`(여섯다리 짐승·여우), `battle/view.ts OUTCOME`의 같은 둘, `combat/duel.ts startDuel opening`(2026-12-17).
  - 물속 대치 전투 `battle/foes.ts WATER_FOES`(상어·큰문어·큰문어 다리·개구리 짐승), `battle/view.ts OUTCOME`의 같은 넷, `combat/duel.ts startDuel opening`(2026-12-17).
  - 반 친구의 스무 살 `village/judgment.ts runJudgment`·`village/comingOfAge.ts`(2026-12-17, `docs/classmate-paths.md`).
  - 본편 반 친구 동료 `village/classmateCompanion.ts`·`battle/engine.ts`(2026-12-17).
  - 대치 전투 무기 길이 `battle/engine.ts reachWhy`(2026-12-17, `docs/combat.md` 8장).
  - 대장장이 나무 봉 `rules/weapons.ts GEAR.staff`(2026-12-17).
  - 대치 전투 자리 바꾸기 `battle/engine.ts`(2026-12-17, `docs/combat.md` 8장).
  - 대치 전투 적 부위-기술 표 `battle/engine.ts brokeLinks`·`kingTell`, `battle/view.ts renderIntent`(2026-12-17, `docs/combat.md` 8장 2단계).
  - 클라라 되돌리기 1단계 `prologue/restore.ts`·`ui/objective.ts`(2026-12-17, `docs/clara-restore.md`).
  - 떠돌이 학자가 엿듣는 첫 만남 `prologue/scholar.ts meet(overheard)`(2026-12-17, `prologue.md` 5장).
  - 클라라 되돌리기 2단계 `prologue/restore.ts`·`ui/objective.ts`(2026-12-17).
  - 클라라 되돌리기 3단계 사람 칸 `prologue/restore.ts`·`player/inventory.ts`·`ui/bagPanel.ts`(2026-12-17).
  - 클라라 되돌리기 4단계 큰문어 칸 `player/inventory.ts`·`ui/bagPanel.ts`(2026-12-17).
  - 대치 전투 우리 편 넷 `battle/engine.ts`(2026-12-17, `docs/combat.md` 8장 4단계).
  - 대치 전투 잘 잡는 적 `battle/fighters.ts`·`battle/view.ts`(2026-12-17, `docs/combat.md` 8장 4단계 균형).
  - [인연] 창 반 친구 쪽 `ui/socialPanel.ts`·`village/classmateCompanion.ts`(2026-12-17).

- 2026-12-17 한꺼번에 채움(사용자 요청으로 제미나이 대신 Claude가 썼다, `scripts/temp-text.mjs apply`, 87개 · 코드 93곳). 옛 자리표시 문구를 확인하던 테스트 일곱 곳은 같은 뜻을 새 문장으로 확인하게 고쳤다. 머리 위 "비켜 감" 꼬리표는 "외면", 현자 살해 이야기 제목은 "현자가 죽은 밤", 관계 말 "제 식구"·"제 연인"은 "한집 식구"·"연인"이 되었다. 아래는 그때 남아 있던 항목들이다.

  - 말 걸기 첫마디로 꺼내는 제 기억 `units/dialogue.ts MEMORY_TALK`(6단계 보이게 하기, 2026-12-16): 그날 처음 말을 건 주민이 직접 겪은 일 가운데 가장 큰 것을 한 줄로 말한다. 기억 종류 11가지(몸싸움·싸워 다침·식구가 맞붙음·사과 받음·화해·앙갚음 마침·겁·묵은 앙금·진 빚이 걸림·사과를 거절당함·신세 짐)마다 두 줄씩 22줄이다. 하나는 남과 얽힌 일로 상대 이름 `{name}`을 넣고, 하나는 주인공에게 직접 하는 말이라 이름 없이 "너"로 쓴다. 따옴표 없이 말하는 사람의 대사 그대로 쓴다. 주인공에게 하는 말은 차가운 인사나 누그러진 인사가 되어야 한다. 조사는 `{name}과`·`{name}이`처럼 받침 있는 쪽으로 쓰면 코드가 맞춘다.
  - 붕대 `units/dialogue.ts BANDAGE_TALK`, `units/mood.ts moodOf`(6단계 2a 부상 표식, 2026-12-16): 몸싸움에서 다쳤거나 쓰러졌다 의원 손에 일어난 사람이 일손을 다시 잡은 뒤 며칠 머리에 붕대를 감고 다닌다. ① 그 사람에게 말을 걸면 하는 제 붕대 이야기 3줄(아직 아프다, 며칠 더 감으라더라, 다 나았는데 붕대만 남았다 같은 결. 누구에게 왜 다쳤는지는 말하지 않는다. 그건 기억 말하기 몫이다). ② 인물 카드 기분 낱말 1개("붕대를 감고 다닌다" 결, 까닭 없음).
  - 털림 기억 `units/dialogue.ts MEMORY_TALK.robbed`, `units/mood.ts THOUGHT_MOOD.robbed`(6단계 3 주인공을 상대 후보에, 2026-12-16): 집을 털리거나 품을 털린 사람의 기억. ① 말 걸기 첫마디 2줄: 남에게 털린 일(`{name}`)과, 주인공에게 직접 하는 말(우리 집을 턴 게 너라는 걸 안다는 결). ② 인물 카드 기분 낱말 1개와 까닭 2개(턴 사람 이름 `{name}`을 아는 까닭, 모르는 까닭).
  - 비켜 감 `village/socialDrama.ts maybeAvoid`·`avoidPlayer`, `units/mood.ts DRAMA_MOOD.avoid`, `render/sprites.ts npcBubbleOf`(6단계 2b, 2026-12-16): 원한이 깊거나 겁이 나는 상대와 마주친 사람이 한 칸 비켜서서 등을 돌린다. ① 주인공이 곁에서 볼 때의 기록창 줄 1개(`{a}`가 `{b}`를 보고 길을 비켜 간다 결). ② 주인공 자신을 피할 때의 기록창 줄 1개(`{a}`가 나를 보더니 비켜 간다 결). ③ 인물 카드 기분 낱말 1개와 까닭 1개(`{o}`를 마주치기 싫어서 결). ④ 머리 위 표시 꼬리표 1개(두세 글자, 지금 "비켜 감").
  - 닫힌 가게 `village/shopClosure.ts shutNote`, `player/actions.ts TRADE_REFUSE`(6단계 2c, 2026-12-16): ① 영업시간인데 가게 어른이 모두 일을 못 해 닫은 날의 문 쪽지 2개(다쳐서 며칠 쉰다 결 / 그냥 오늘 쉰다 결. "문에 쪽지가 붙어 있다:" 뒤에 오는 말, 문 잠김 기록과 영업시간 팻말에 같이 쓴다). ② 주인공에게 원한이 깊은 장사꾼이 거래를 거절하는 대사 3줄(지금 "너한테는 안 판다" 결, 하루 단위로 하나 고른다).
  - 굶던 날 거절당한 기억 `units/dialogue.ts MEMORY_TALK.refused`, `units/mood.ts THOUGHT_MOOD.refused`(다음 단계 2, 2026-12-16): ① 말 걸기 첫마디 2줄(남 이야기: 굶던 날 `{name}`이 매정하게 돌아선 걸 잊지 않았다 결 / 주인공에게: 굶던 날 네가 돌아선 걸 결). ② 인물 카드 기분 낱말 1개(서운하다 결)와 까닭 2개(`{name}`에게 거절당해서 / 이름 없이 거절당해서).
  - 소리만 들은 몸싸움 `village/chronicleText.ts CHRONICLE_TEMPLATES.brawl[1]`(다음 단계 3 사건 구조화, 2026-12-16): 연대기 창에서 주인공이 소리만 들은 몸싸움을 이름 없이 보여 주는 줄 1개. 빈칸은 `{place}`(장소)뿐이고 누가 싸웠는지는 쓰지 않는다(지금 "`{place}` 쪽에서 누군가 몸싸움을 벌이는 소리가 났다" 결).
  - 소리만 들은 도둑 붙잡힘·난동 `village/chronicleText.ts CHRONICLE_TEMPLATES.theft[1]`·`theftAt[1]`(같은 줄)·`rampage[1]`(다음 단계 3 둘째 판, 2026-12-16): 연대기 창에서 이름 없이 보이는 줄 2개. ① 밤중 도둑이 붙잡힐 때 멀리서 들린 고함(빈칸 없음, 지금 "밤중에 멀리서 고함과 발소리가 났다" 결). ② 난동 소리(빈칸 `{room}` 방·집 이름, 지금 "`{room}` 쪽에서 무언가 깨지고 부서지는 소리가 났다" 결).
  - 이야기 묶음 `village/stories.ts STORY_TITLES`·`STORY_ENDED`·`STORY_TELL`(다음 단계 4, 2026-12-16): ① 연대기 창 이야기 제목 4개(두 사람 사이의 원한 `{a}`·`{b}` / `{house}` 집이 기운 일 / 현자 살해 사건 / `{a}`의 일). ② 끝난 이야기 꼬리표 1개(지금 "(지난 일)"). ③ 주민이 이야기를 처음부터 들려주는 말 1줄(빈칸 `{title}` 제목, `{first}` 첫 일 문장, `{when}` 오늘·어제·며칠 전, `{latest}` 최근 일 문장. 지금 "`{title}` 알지? 시작은 이랬어. `{first}` 그러다 `{when}`, `{latest}`" 결).
  - 관계 빈칸 `village/chronicleText.ts RELATION_WORDS`(관계 빈칸, 2026-12-16): 연대기 줄에서 대상 이름 앞에 붙는 관계 말 4개. 행위자 쪽에서 본 관계이고, 바로 뒤에 이름이 온다("○○와 [말] △△ 사이에 몸싸움이 났다", "○○가 묵은 원한으로 [말] △△를 찾아갔다", "[말] △△ 쪽에서 받아들였다"). ① 한 집 식구(지금 "제 식구") ② 연인("제 연인") ③ 원수("원수") ④ 친구("오랜 벗"). 행위자가 주인공일 때도 같은 말을 쓰므로 "제"가 어색하지 않은 말이면 좋다.
  - 상대 없는 기억 `units/mood.ts THOUGHT_MOOD.hunger`·`grief`·`cold`·`festive`, `units/dialogue.ts MEMORY_TALK` 같은 넷(다음 단계 5-1 감정 넓히기, 2026-12-16): 누구 탓도 아닌 일로 생긴 마음. ① 굶주림(집이 끼니를 거르기 시작함) ② 슬픔(식구나 가까운 벗이 죽음) ③ 냉골(보온석 없이 겨울밤을 남) ④ 잔치 상(잔치 겨루기에서 1~3등). 종류마다 인물 카드 기분 낱말 1개와 까닭 1개(이름 빈칸 없음, 지금 "기운이 없다 / 며칠 끼니를 걸러서", "슬픔에 잠겼다 / 가까운 사람을 잃어서", "몸이 시리다 / 냉골에서 밤을 나서", "들떠 있다 / 잔치에서 상을 받아서"), 그리고 말 걸기 첫마디 1줄(주인공에게 털어놓는 말, 이름 없음. 지금 "요 며칠 끼니를 걸러서 기운이 없다" 결). 코드는 두 칸(남 이야기·주인공에게)에 같은 줄을 넣어 두었다.
  - 우울 `units/mood.ts moodOf`(다음 단계 5-1, 2026-12-16): 마음의 상처(트라우마)가 오래 깊은 사람의 인물 카드 기분 낱말 1개. "울적하다"(35)보다 무거운 단계(50, 지금 "우울하다").
  - 섬뜩함 `units/mood.ts THOUGHT_MOOD.shaken`, `units/dialogue.ts MEMORY_TALK.shaken`(다음 단계 7 상태 전염, 2026-12-16): 곁에서 난동·뒤틀림·시체를 보고 섬뜩해진 사람(상대 없음, 며칠 감). ① 인물 카드 기분 낱말 1개와 까닭 1개(지금 "섬뜩해한다 / 끔찍한 것을 보아서"). ② 말 걸기 첫마디 1줄(무엇을 봤는지 말하지 않는다. 지금 "그걸 본 뒤로 눈만 감으면 떠오른다" 결).
  - 달라짐 `units/traitShift.ts SHIFT_WORDS`(다음 단계 6 겪은 일이 사람을 바꾸기, 2026-12-16): 강한 일을 겪고 성향이 조금 옮겨 간 사람의 인물 내력 줄 꼬리. "[달라짐] (날) (그 일 문장) — (꼬리)" 꼴로, 꼬리는 그 일 뒤로 어떻게 달라졌는지 짧게 쓴다. 성향 6개 × 오르내림 2 = 12개(자기보호 오름 "몸을 더 사리게 되었다", 내림 "제 몸을 덜 아끼게 되었다", 인정 오름 "남의 어려움에 마음이 더 쓰이게 되었다", 내림 "남의 처지에 더 모질어졌다", 의리 오름 "맺은 인연을 더 아끼게 되었다", 내림 "사람을 덜 믿게 되었다", 사교성 오름 "사람들 사이에 더 끼게 되었다", 내림 "사람을 덜 찾게 되었다", 야망·연방신뢰 오름/내림은 지금 옮기는 감정이 없어 나오지 않는다). 주어 없이 쓴다.

- 2026-12-15 한꺼번에 채움(`scripts/temp-text.mjs`, 제미나이 답 225개, 코드 239곳). 아래는 그때 남아 있던 항목들이다. 변수 뒤 조사가 틀어지는 곳은 고쳐 넣었다(이웃 도움·보답 연대기는 `${item} 한 몫`, 대치 끝 카드 항복·호소 제목은 `J()`, 날씨 튜토리얼은 `날씨는 ${w}.`). 옛 자리표시 문구를 확인하던 테스트 넷은 같은 뜻을 새 문장으로 확인하게 고쳤다.

  - 철의 기사 셋째 시간 `prologue/ch3.ts lesson3`(그림 수업): 3단계 시연. 굳은 쇠 손(검지를 세운 손)의 검지 끝을 칼날 모양으로 빚었다가 다시 손가락으로 돌리는 나레이션 1줄(그림 `art/story/iron-hand-blade.webp`. 예전 문장은 "갈고리 모양으로 휘었다가 다시 펴진다"). 2단계 시연. 쇠 껍질이 떨어져 나가고 살과 뼈가 다시 차오르는 동안의 고통을 담담하게 보여 주는 나레이션 1줄(그림 `iron-hand-revert.webp`, 살로 되돌릴 때 가장 아프다).

  - 마음의 빚이 바꾼 전투 편성 `combat/combat.ts`: 중립 주민의 합류 이유를 알려 주는 전투 시작 기록과, 전투가 끝난 뒤 가장 큰 빚 기억을 원인으로 잇는 보답 연대기. 주민 이름을 넣는다.
  - 도움 기억으로 소문 막기 `village/rumor.ts withholdHostileRumor`: 곁에서 볼 수 있거나 엿들을 수 있을 때만 뜨는 짧은 반박 말풍선.

  - 인물 카드 `units/mood.ts THOUGHT_MOOD.helped`: 도움을 받아 고마운 기분 낱말, 도움 준 사람을 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 주민 보답 `village/repay.ts`, `village/socialDrama.ts`: 찾아가는 일과 1줄, 물건이나 돈을 건넨 연대기, 주인공이 비웠을 때 집 문 앞에 음식을 둔 연대기, 거짓 소문 반박을 한 보답의 설명. 연대기는 주는 사람·받는 사람·품목을 쓴다.
  - 주민이 남에게 준 도움 연대기 `village/lifeStories.ts recordNeighborAid`, `village/tradeEconomy.ts doctorTreatDowned`: 곡식, 4닢, 의원이 깎아 준 약값. 주는 사람과 받는 사람을 넣는다.

  - 상대에게 지은 빚을 풀려는 사과 `village/socialDrama.ts`: 이동 일과 1줄, 사과하는 사람의 말 1줄, 받아들이거나 물리치는 말 각 1줄. 수락·거절 연대기 각 1줄도 필요하며, 사과하는 사람과 받는 사람의 이름을 넣는다. 몸싸움 이외의 출처에도 맞는 말을 쓴다.
  - 인물 카드 `units/mood.ts THOUGHT_MOOD.brawl`: 몸싸움의 기분 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.injury`: 싸워 다친 뒤의 기분 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.kinBrawl`: 식구가 몸싸움한 뒤의 기분 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.apology`: 사과를 받은 뒤의 기분 낱말, 사과한 사람을 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.reconcile`: 화해한 뒤의 기분 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.revengeDone`: 앙갚음으로 분을 푼 뒤의 기분 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.fear`: 앙갚음하러 갔다가 다친 뒤의 겁을 나타내는 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.oldGrudge`: 묵은 원한을 나타내는 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.remorse`: 몸싸움·부풀린 소문·도둑질 적발·굶는 친구의 부탁 거절 뒤 공통으로 뉘우치는 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.
  - 인물 카드 `THOUGHT_MOOD.apologyRejected`: 사과를 거절당한 사람이 느끼는 낱말, 상대를 아는 까닭(`{name}`), 이름을 모르는 까닭.

  - 도둑이 들키지 않고 돌아간 뒤의 피해 연대기 `village/economy.ts storeAtHomeSpot`: 누가 훔쳤는지 밝히지 않고 피해 집 호칭과 건물 이름을 전한다. 식구 대화와 아침 소식에도 쓰이는 한 문장.
  - 집안 도움 대화 `player/actions.ts openHouseholdHelp`: 한 끼 거른 집의 짧은 형편 설명과 도둑질 피해 집에 기존 20닢을 보태는 선택지.
  - 집안 도움 연대기 4줄 `village/gifts.ts giveGift`, `player/actions.ts openHouseholdHelp`: 먹을 것(품목 이름), 보온석 대납, 굶는 집에 20닢, 도둑질 피해 집에 20닢. 주인공과 받는 식구의 이름이 들어간다. 도둑질 피해 도움 줄은 인연 기억과 즉시 기록에도 쓰인다.

  - 쇠뇌 팔·화포 팔 기술 설명 `battle/engine.ts HERO_SKILLS` (`limbBolt`·`limbCannon` `desc`): 지금 자리표시 "원거리 화살 한 발, 쏜 뒤 한 턴 장전" / "앞 범위를 터뜨린다. 소리가 커서 둘레가 알아챈다". 다른 기술 설명처럼 한 문장, 마침표로 끝.
  - 대치 전투에서 팔 의수 공격을 못 쓰는 이유 `battle/engine.ts heroActions` (버튼 아래 짧은 말 4개): 의수가 부서졌을 때 / 내구도가 0이라 멈췄을 때 / 화살·화약이 없을 때 / 쏜 바로 다음 차례(장전 중)
  - 대치 전투 중 의수가 다 닳아 멈출 때 외침 `battle/engine.ts` (`call`, 나쁜 일): "의수가 닳아 멈췄다"
  - 쇠갈고리 팔 기술 설명 `battle/engine.ts HERO_SKILLS.limbHook` `desc`: 지금 자리표시 "한 걸음 떨어진 맨 앞 적에 갈고리를 걸어 서로 붙는다"
  - 대치 전투에서 갈고리를 못 거는 이유 `battle/engine.ts heroActions`: 노린 적이 맨 앞(1번 칸)이 아닐 때 (짧은 말)
  - 대치 전투 방패 팔 외침 `battle/engine.ts damageHero` (`call`, 좋은 일): 방패를 낀 자리를 맞아 통째로 막았을 때
  - 지도 전투 갈고리 기록 `combat/combat.ts pullIn` 2줄: 건 상대가 끌려올 때 (`{name}`) / 상대가 무거워 주인공이 끌려갈 때 (`{name}`·상대 이름)
  - 지도 전투 방패 팔 기록 `combat/combat.ts applyDmg`: 방패를 낀 자리(`{part}`)를 맞아 살이 다치지 않았을 때
  - 농부 동료 기술 이름·설명 `battle/fighters.ts farmer.labels` 4개: 괭이 휘두르기(가까운 부위를 찍는다) / 괭이 내려찍기(어깨 위로 들어 힘껏 내려찍는다, 기력이 많이 들고 잘 빗나간다). 흙꾼의 삽 문장과 같은 꼴
  - 화포 소리 기록 `combat/limbArms.ts cannonNoise` 2줄: 둘레 12칸 안의 잠든 짐승·사람이 깨어 이쪽을 볼 때 / 깬 것이 없을 때(소리만 퍼짐)
  - 대치 전투 마을 사람 적 프로필 `battle/foes.ts personFoe.texts`: `win`·`subdued`·`calmTalk`·`fled`·`fleeRun`·`fleeFail`·`stunned`·`approach`·`approachTell`·`rest`·`talkNo`·`backoff`·`broke`(`head`/`larm`/`rarm`/`legs`)
  - 대치 전투 마을 사람 적 기술 `battle/engine.ts`: `KING_MOVES` (`pSlash`~`pBite` 11개 `tell`), `OPENING_MOVES` (`pCleave`·`pStone`의 `act`/`whiff`/`gap`), `kingTurn` (`pSlash`·`pThrust`·`pLunge`·`pSpear`·`pBow`·`pBracelet`·`pWand`·`pFrost`·`pBite` 행동 줄), `damageKing` 문턱 버티기 알람(`{name} 버텼다`), `heroActions` `surrender` 사람 적 설명
  - 대치 전투 끝 카드(마을 사람) `battle/view.ts OUTCOME.person` & `showEnd`: `title` 4개(`win`/`subdued`/`calm`/`fled`), `world` 4줄, `arena` 4줄, `showEnd` 내 `foe.person` `surrender`/`bond`/`gearEnd`/`deal` 줄
  - 마을 사람과 대치 시작·생포 기록 `combat/duel.ts`: `startDuel` `opening.person` 1줄, `applyPerson` 힘 조절 기절 제압 1줄
  - 치료비 대납 뒤 기억 `data/dialogue/care.json callback.injuryAid` 4줄 정도: 몸싸움으로 다쳐 누웠을 때 주인공이 치료비를 대신 내 줬고, 2~5일 뒤 다 나아 일하러 나온 그 사람이 먼저 꺼내는 말. `{days}`(며칠 전)를 쓰는 줄과 안 쓰는 줄을 섞는다. 같은 묶음의 `revived`·`moneyHelp` 줄과 같은 꼴
  - 몸싸움 소문에 붙는 다친 사람 `village/socialDrama.ts playConflict` (`hurtNote`): 소문 끝에 붙는 한마디. 다친 사람이 한 명(`{name}`)일 때와 둘(`{name}`·`{other}`)일 때. 예: "…{name}은 얻어맞고 집에 누웠다더라."
  - 프롤로그 새 3장(코드 4장) 소문·기록창 튜토리얼 `prologue/ch4.ts startRumorTutorial`·`onRumorLogViewed`, `ui/objective.ts`: 심판 날 금광인 등록 직후 구경꾼 수군거림을 들은 뒤 기록창 `[소문]` 탭을 열어 보게 하는 안내(`나레이션` 2줄, `choose` 질문 1줄 + 선택지 2개, `[목표]` 제목·안내 2줄). 현재 `[임시]` 문장:
    - `prologue/ch4.ts startRumorTutorial`: `[임시] 방금 들은 수군거림이 소문으로 남았다. 메뉴의 [기록]을 열고 위쪽 [소문]을 누르면 들은 소문만 따로 모아 볼 수 있다.`
    - `prologue/ch4.ts startRumorTutorial`: `[임시] 기록창에서 방금 들은 소문을 찾아볼까?` / `[임시] 기록창에서 찾아본다` / `[임시] 건너뛴다`
    - `prologue/ch4.ts onRumorLogViewed`: `[임시] 들은 소문은 이렇게 기록창의 [소문]에 모인다. 저녁 일곱 시 전까지 마을을 둘러보거나 집으로 돌아가면 된다.`
    - `ui/objective.ts mainGoal`: `[임시] 기록창에서 소문 확인` / `[임시] 메뉴의 [기록]에서 [소문]을 눌러 방금 들은 소문을 본다`
  - 프롤로그 새 2장(코드 3장) 인물 고르기·인물 카드 튜토리얼 `prologue/ch3.ts startCardTutorial`·`onClassCardOpened`, `ui/objective.ts`: 첫째 시간 끝 쉬는 시간에 교실 안 반 친구를 눌러 고른 뒤 `[정보]`로 인물 카드를 열어 보게 하는 안내(`나레이션` 2줄, `choose` 질문 1줄 + 선택지 2개, `[목표]` 제목·안내·상세 3줄). 현재 `[임시]` 문장:
    - `prologue/ch3.ts startCardTutorial`: `[임시] 쉬는 시간이다. 교실 안의 반 친구를 한 번 눌러 고른 뒤, 화면 왼쪽 위 정보 상자의 [정보]를 누르면 그 사람의 인물 카드를 볼 수 있다.`
    - `prologue/ch3.ts startCardTutorial`: `[임시] 반 친구의 인물 카드를 열어 볼까?` / `[임시] 열어 본다` / `[임시] 건너뛴다`
    - `prologue/ch3.ts onClassCardOpened`: `[임시] 이렇게 인물의 재질과 사이, 겪은 일을 카드에서 볼 수 있다. 이제 교실 앞 철의 기사에게 말을 걸면 둘째 시간이 시작된다.`
    - `ui/objective.ts mainGoal`: `[임시] 반 친구의 인물 카드 보기` / `[임시] 교실 안 반 친구를 누른 뒤 왼쪽 위 [정보]를 누른다` / `[임시] 바로 둘째 시간을 들으려면 철의 기사에게 말을 건다.`
  - (2026-12-28 안내 나레이션을 없애 쓰지 않음) 프롤로그 새 5장(코드 6장) ① 날씨·계절, ② 인연 튜토리얼 `prologue/ch6.ts`, `ui/objective.ts`: 둘째 날 아침 왼쪽 위 계절·날씨 HUD 확인과 집 앞 밭일(`나레이션` 2줄(완료 시 날씨별 2갈래), `choose` 질문 1줄 + 선택지 2개, `[목표]` 3줄), 방문 뒤 인연 상승과 카드·`[내 정보]` 확인(`나레이션` 2줄, `choose` 질문 1줄 + 선택지 2개, `log` 1줄, `[목표]` 6줄). 현재 `[임시]` 문장:
    - `prologue/ch6.ts startWeatherTutorial`: `[임시] 오늘 아침 계절은 {s}, 날씨는 {w}다. 왼쪽 위에서 계절과 날씨를 늘 볼 수 있다. 비나 폭풍이 오면 밭 고랑이 저절로 젖어 우물물을 주지 않아도 되고, 계절이 바뀌면 철 지난 덜 자란 작물은 말라 죽는다.`
    - `prologue/ch6.ts startWeatherTutorial`: `[임시] 오늘 날씨에 맞춰 집 앞 밭에서 일을 한 번 해 볼까?` / `[임시] 밭에서 해 본다` / `[임시] 건너뛴다`
    - `prologue/ch6.ts onCh6WeatherFarm`: `[임시] 비가 오는 날엔 고랑이 빗물에 젖어 우물물을 따로 주지 않아도 된다.` / `[임시] 마른 날엔 집 앞 우물에서 물을 길어 줘야 자정마다 자란다. 계절이 바뀌기 전에 익은 작물부터 거두자.`
    - `prologue/ch6.ts onCh6VisitEnded`: `[임시] 방금처럼 행동이나 대화가 쌓이면 사람과의 인연이 바뀐다. 아무 주민에게나 하루에 한 번 말을 걸어 인연을 조금씩 쌓을 수 있다.`
    - `prologue/ch6.ts onCh6VisitEnded`: `[임시] 주민에게 말을 걸어 인연이 오른 뒤, 인물 카드나 [내 정보]에서 확인해 볼까?` / `[임시] 확인해 본다` / `[임시] 건너뛴다`
    - `prologue/ch6.ts onCh6BondTalk`: `[임시] 인연이 올랐다. 이제 그 사람의 [정보] 카드나 메뉴의 [내 정보]에서 [인연]을 열어 보자.`
    - `prologue/ch6.ts onCh6BondViewed`: `[임시] 이렇게 쌓인 인연은 상대의 인물 카드와 [내 정보]에서 볼 수 있다. 인연이 깊어지면 속내를 듣거나 도움을 청할 수도 있다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 오늘 날씨에 맞춰 밭 돌보기` / `[임시] 집 앞 밭에서 괭이·씨앗·물뿌리개·낫 중 하나를 써 본다` / `[임시] 왼쪽 위에서 계절과 날씨를 보고 집 앞 밭에 나가 일 한 번 해 본다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 주민에게 말을 걸어 인연 쌓기` / `[임시] 아무 주민에게나 말을 걸어 인연을 올린다` / `[임시] 주민을 향해 [말 걸기]를 누르면 하루 한 번 인연이 오른다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 인연 확인하기` / `[임시] 주민을 눌러 [정보] 카드를 보거나 [내 정보]를 연다` / `[임시] 인물 카드나 메뉴의 [내 정보] [인연] 줄에서 오른 인연을 확인할 수 있다.`
  - (2026-12-28 안내 나레이션을 없애 쓰지 않음) 프롤로그 새 6장(코드 6장 전반) 채집 → 장인 판매 → 닢 → 장터 튜토리얼 `prologue/ch6.ts`, `ui/objective.ts`: 오른팔이 살을 갉기 시작한 뒤(`P.arm.bites >= 1`) 맨손 채집 → 장인 판매 → 장터/가게 구매 흐름 안내(`나레이션` 2줄, `choose` 질문 1줄 + 선택지 2개, `log` 2줄, `[목표]` 9줄). 현재 `[임시]` 문장:
    - `prologue/ch6.ts startGatherTutorial`: `[임시] 집 앞 밭만으로는 빠듯하다. 성 안 풀밭이나 성 밖에서 약초·섬유·풀을 맨손([E])으로 뜯어 의원이나 재봉사에게 팔면 닢을 벌 수 있다. 번 닢으로는 장터나 잡화점에서 먹을 것과 씨앗을 살 수 있다.`
    - `prologue/ch6.ts startGatherTutorial`: `[임시] 채집해서 장인에게 팔고, 번 닢으로 장터나 가게에서 물건을 사 볼까?` / `[임시] 해 본다` / `[임시] 건너뛴다`
    - `prologue/ch6.ts onCh6GatherDone`: `[임시] 채집을 마쳤다. 이제 의원에게 [약초를 판다]나 재봉사에게 [섬유·풀을 판다]로 팔아 닢을 받아 보자.`
    - `prologue/ch6.ts onCh6GatherSold`: `[임시] 장인에게 팔아 닢을 받았다. 이제 장터 상인이나 잡화점에서 물건을 하나 사 보자.`
    - `prologue/ch6.ts onCh6StoreBought`: `[임시] 이렇게 채집해 장인에게 팔고 번 닢으로 장터와 가게를 오갈 수 있다. 도끼나 곡괭이를 사면 나무와 광석도 캘 수 있다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 맨손으로 재료 채집하기` / `[임시] 성 안이나 성 밖에서 약초·섬유·풀을 바라보고 [E]로 뜯는다` / `[임시] 꽃은 팔 수 없다. 약초는 의원이, 섬유와 풀은 재봉사가 사 준다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 장인에게 채집물 팔기` / `[임시] 의원이나 재봉사에게 말을 걸어 채집한 재료를 판다` / `[임시] 의원에게 [약초를 판다], 재봉사에게 [섬유·풀을 판다]를 고른다.`
    - `ui/objective.ts` (`ch6TutorialObjective`): `[임시] 장터나 가게에서 물건 사기` / `[임시] 장터 상인이나 잡화점에서 [사기]로 물건 하나를 산다` / `[임시] 번 닢으로 씨앗이나 먹을 것을 살 수 있다.`
  - (2026-12-28 안내 나레이션을 없애 쓰지 않음) 프롤로그 새 8장(코드 6장, 약을 먹인 뒤) 아침 소문·꽃 선물·연대기 튜토리얼 `prologue/ch6.ts`, `ui/objective.ts` 및 본편 첫 제작법 `[제작]` 안내 `player/actions.ts`: 약을 먹인 다음 날 낮에 소문 엿듣기(아침 한마디 포함)·꽃 선물(겨울엔 아무 선물)·`[연대기]` 열기를 순서 없이 해 보게 하는 안내(`나레이션` 2줄(계절별 선물 구절 2갈래), `choose` 질문 1줄 + 선택지 2개, `log` 3줄, `[목표]` 3줄) + 첫 제작법 학습 시 `[제작]` 단추·`[C]` 키 안내 `log` 1줄. 현재 `[임시]` 문장:
    - `prologue/ch6.ts startMindTutorial`: `[임시] 오른팔이 가라앉은 뒤부터 마을의 하루도 다시 눈에 들어온다. 주민 둘이 나누는 대화를 가까이서 엿들으면 마을 소문을 들을 수 있고, 성 밖이나 풀밭에서 꺾은 꽃을 주민에게 선물해 보자. (겨울: 겨울이라 꽃이 시들었으니 가진 물건 가운데 하나를 주민에게 선물해 보자.) 들은 일과 마을의 큰 흐름은 [연대기] 탭에 차곡차곡 쌓인다.`
    - `prologue/ch6.ts startMindTutorial`: `[임시] 마을 소문 듣기, 선물 건네기, [연대기] 열어 보기를 차례없이 하나씩 해 볼까?` / `[임시] 해 본다` / `[임시] 건너뛴다`
    - `prologue/ch6.ts onCh6MindGossip`: `[임시] 마을 소문을 들었다. 아침에 아는 사람 곁을 스치거나 주민끼리의 말을 엿들으면 이렇게 소식이 들어온다.`
    - `prologue/ch6.ts onCh6MindFlower`: `[임시] 주민에게 선물을 건넸다. 좋아하는 물건을 자주 챙겨 주면 인연이 더 빨리 깊어진다.`
    - `prologue/ch6.ts onCh6MindChronicle`: `[임시] [연대기]를 열어 마을에 쌓인 큰일을 살펴보았다.`
    - `prologue/ch6.ts completeMindStep`: `[임시] 아침 소문과 엿듣기, 선물, [연대기]까지 모두 살펴보았다. 마을 사람들이 겪는 일은 이렇게 서로 이어져 흘러간다.`
    - `prologue/ch6.ts ch6TutorialObjective`: `[임시] 마을 소문·선물·연대기 살피기` / `[임시] 남은 일: {left}` / `[임시] {hints}`
    - `player/actions.ts learnRecipe`: `[임시] 첫 제작법을 배웠다. 소지품의 [제작] 단추나 [C] 키로 배운 물건을 만들 수 있다.`
  - (2026-12-28 안내 나레이션을 없애 쓰지 않음) 프롤로그 새 7장(코드 6장 후반, 숲의 왕 첫 대치) 대치 전투 본격 튜토리얼 `prologue/ch6.ts startDuelTutorial`·`onCh6DuelFinished`·`ch6TutorialObjective`: 숲의 왕 첫 대치 직전 요령 안내(`나레이션` 5줄, `choose` 질문 2줄 + 선택지 3개, 완료 `log` 1줄, `[목표]` 3줄). 현재 `[임시]` 문장:
    - `prologue/ch6.ts startDuelTutorial`: `[임시] 바위산 꼭대기의 숲의 왕은 지금까지 맞선 것들과 격이 다르다.`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] 맞서기 전에 대치 전투의 요령을 떠올려 볼까?` / `[임시] 요령을 떠올린다` / `[임시] 바로 싸운다`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] ① 부위 노리기: 공격 기술을 고른 뒤 오른쪽 적 판의 [머리]·[왼팔]·[오른팔]·[다리] 단추를 누르면 그 부위를 노린다. 부위가 부서지면 적은 그 부위 공격을 못 쓴다.`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] ② 긴장 다루기: 왼쪽 판의 [긴장]이 100에 차면 몸이 굳거나 흔들린다. [방어·도주]의 [숨 고르기]나 [봉 세워 막기]로 긴장을 낮출 수 있다.`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] ③ 몸 바꾸기: [재질·기술]의 [팔을 굳혀 막기]는 다음 두 공격의 피해를 반으로 줄인다. 다만 한 번 굳힌 팔은 되돌릴 수 없다.`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] ④ 오른팔 기술: [재질·기술]의 [분사 돌진]·[팔 내려찍기]·[분사 쏘기]·[분사 비행]은 기력 대신 [오른팔] 굶주림을 써서 거리와 흐름을 바꾼다.`
    - `prologue/ch6.ts startDuelTutorial`: `[임시] 준비가 끝났다. 숲의 왕과 맞설까?` / `[임시] 맞선다`
    - `prologue/ch6.ts onCh6DuelFinished`: `[임시] 숲의 왕과의 대치에서 부위 노리기·긴장 다루기·몸 바꾸기·오른팔 기술 가운데 하나를 실전에 써 보았다.`
    - `prologue/ch6.ts ch6TutorialObjective`: `[임시] 숲의 왕 대치 요령 써 보기` / `[임시] 숲의 왕과 맞서 부위 노리기·긴장 다루기·오른팔 기술 중 하나를 써 본다` / `[임시] 오른쪽 적 부위 단추, [방어·도주]의 [숨 고르기]·[봉 세워 막기], [재질·기술]의 오른팔 기술 가운데 하나를 쓰면 끝난다.`
  - 프롤로그 새 1장(코드 2장, 16세 골목 싸움) 대치 전투 기본 안내·전용 프로필·버팀 끝 카드 `prologue/ch1.ts`, `battle/engine.ts`, `battle/fighters.ts`, `battle/view.ts`: 기존 `say('조작', …)`을 대체하는 기본 안내(`나레이션` 4줄, `choose` 질문 2줄 + 선택지 2개, 완료 `log` 1줄), `alleyYouth`/`alleyThug`/`throwStone` 설명·부제목, 5라운드 버팀 끝 카드 제목·설명. 현재 `[임시]` 문장:
    - `prologue/ch1.ts chapter2`: `[임시] 아직 아무것도 바꾸지 못한다. 주먹질과 돌 던지기, 숨 고르기와 도망치기뿐이다. 쓰러져도 죽지는 않는다.`
    - `prologue/ch1.ts chapter2`: `[임시] 사내 하나가 돌아본다. “꼬맹이는 꺼져.” 싸움 전에 대치 화면 보는 법을 짧게 알아둘까?` / `[임시] 안내 보기` / `[임시] 바로 싸우기`
    - `prologue/ch1.ts chapter2`: `[임시] 아래 가운데 기술 칸에서 [주먹질]·[돌 던지기]·[숨 고르기]·[도망치기]를 골라 실행한다.`
    - `prologue/ch1.ts chapter2`: `[임시] 상대와의 거리는 [붙음]·[한 걸음]·[멀리] 세 칸이다. [다가가기]로 붙어 [주먹질]을 하거나, 떨어져서 [돌 던지기]를 쓸 수 있다.`
    - `prologue/ch1.ts chapter2`: `[임시] [물러서기]로 [멀리]까지 물러나면 [도망치기]를 쓸 수 있고, 5라운드를 버티거나 쓰러져도 죽지 않고 이야기가 이어진다.`
    - `prologue/ch1.ts chapter2`: `[임시] 사내 둘이 성큼 다가선다.`
    - `prologue/ch1.ts fight2`: `[임시] 뒷골목 사내 · 사람` / `[임시] 사내들이 숨을 몰아쉰다. 끝까지 버텨 냈다.` / `[임시] 첫 대치 전투에서 직접 행동을 골라 치러 보았다.`
    - `battle/engine.ts HERO_SKILLS.throwStone`: `[임시] 발밑의 돌을 주워 떨어진 상대에게 던진다.`
    - `battle/engine.ts advance`: `[임시] 끝까지 버텨 냈다.`
    - `battle/fighters.ts alleyYouth`·`alleyThug`: `[임시] 붙어서 주먹을 내지른다.` / `[임시] 주먹과 몽둥이로 거칠게 휘두른다.`
    - `battle/view.ts battleEndCopy`: `[임시] 끝까지 버텨 냈다` / `[임시] 사내들이 숨을 몰아쉬며 멈칫한다.`

- 부상 상태 낱말 `units/mood.ts`: "몸을 추스르고 있다"(이유: "몸싸움에서 다쳐서")
- 부상 연대기 `village/socialDrama.ts recordBrawlInjury`: "몸싸움 끝에 {name}이 다쳐 이틀 동안 일손을 놓았다."
- 치료비 집 장부 `village/economy.ts treatInjury`: 기존 장부 형식으로 직접 씀("○○: 몸싸움 부상 치료비 -2닢", "(의원): 다친 ○○ 치료 +2닢"). 주인공이 대신 냈을 때도 양쪽 집 장부에 낸 사람을 적는다.
- 굶주림 연대기 `village/economy.ts settle()`: `` `${houseName(h)} 집 곳간이 비어 식구들이 끼니를 굶었다.` ``
- 부상 중 집에서 쉬는 일과 `units/schedule.ts plan()`: `'다친 몸을 추스르며 집 안에서 쉰다'`
- 다친 주민의 몸 상태·일 걱정 대사 `data/dialogue/talk.json` `injured` (4줄):
  - `"몸싸움 끝에 얻어맞은 데가 아직 욱신거려. 조금만 움직여도 숨이 차네."`
  - `"뼈가 부러진 건 아닌데 멍이 시퍼렇게 들어서 도무지 힘을 쓸 수가 없어."`
  - `"이 몸으로 나가 봤자 짐만 되지. 오늘 품삯도 공치게 생겼어."`
  - `"손이 놀면 당장 곳간이 빠듯해지는데, 하루 이틀이 길게 느껴지네."`
- 다친 주민 식구의 부상·살림 걱정 대사 `data/dialogue/talk.json` `injuredKin` (4줄):
  - `"{who:이/가} 다쳐서 들어온 뒤로 안색이 영 안 좋아. 괜히 곪기라도 할까 봐 걱정이네."`
  - `"{who} 몸이 얼른 아물어야 할 텐데. 밤새 끙끙 앓는 소리에 잠을 설쳤어."`
  - `"{who:이/가} 며칠 일손을 놓아야 해서 당장 이번 주 장 볼 돈부터 빠듯해졌어."`
  - `"{who} 몫 일까지 혼자 메우려니 벅차네. 어서 툭툭 털고 일어나야 살림이 돌 텐데."`
- 부상 치료비 대납 선택지 `player/actions.ts openNormalTalk()`: `` `치료비를 대신 내준다 (${INJURY_FEE}닢)` ``
- 부상 치료비 대납 기록 `player/actions.ts sponsorInjury()`: `` `${n.name}의 부상 치료비 ${INJURY_FEE}닢을 의원에게 대신 치러 주었다.` ``
- 치료비 대납 뒤 주민 대답 `player/actions.ts sponsorInjury()`: `'“치료비까지 내 주다니… 이 빚은 잊지 않을게. 얼른 추스르고 일터로 돌아가야지.”'`
- 치료비 대납 기억 `player/actions.ts sponsorInjury()`: `` `몸싸움으로 다쳐 일손을 놓았을 때 ${J(P.name, '이', '가')} 치료비를 대신 내 주었다.` ``
- 부상 치료비 대납 연대기 `player/actions.ts sponsorInjury()`: `` `${J(P.name, '이', '가')} 몸싸움에서 다친 ${n.name}의 치료비를 대신 치렀다.` ``
- 강꾼이 된 연대기 `village/economy.ts finishTransform` `stoneHand`: "{name}이 식구를 먹이려고 왼손을 돌로 굳혀 강꾼이 되었다." (사용자 요청으로 Claude가 직접 씀)
- 팔을 판 연대기 `village/economy.ts finishTransform` `armSold`: "{name}이 식구를 먹이려고 {재질}로 굳힌 왼팔을 잘라 40닢에 팔았다." (사용자 요청으로 Claude가 직접 씀)
- 대치 전투 적 무리 화면 낱말 `battle/view.ts renderFoe()`:
  - 오른쪽 적 판 이름 옆 표: `` `${foeRank(b, b.target) + 1}번 · 노리는 적` ``
  - 적 판 아래 안내 한 줄: `'다른 적을 누르면 노릴 적을 바꾼다'`
- 대치 전투 들개 `battle/foes.ts FOES.dog`:
  - `sub`: `'황무지 들개 · 짐승'`
  - `texts`: `win`·`subdued`·`calmFeed`·`fled`·`fleeRun`·`fleeFail`·`stunned`·`approach`·`approachTell`·`rest`·`talkTired`·`talkNo`·`broke`(`head`/`larm`/`rarm`/`legs`)·`runOff` 전부 채움
- 대치 전투 들개 기술 `battle/engine.ts KING_MOVES` & `actKing`:
  - `dogBite` (`'물어뜯기'`): 예고 `'목덜미를 낮추고 이빨을 드러낸다'`, 행동 `'들개가 달려들어 물어뜯는다.'`
  - `dogLunge` (`'뛰어들어 물기'`): 예고 `'뒷다리를 웅크리고 틈을 노린다'`, 행동 `'들개가 빈틈으로 뛰어들어 문다.'`
- 대치 전투 끝 카드 들개 `battle/view.ts OUTCOME.dog`: 제목(`win`/`subdued`/`calm`/`fled`), `world` 4줄, `arena` 4줄 채움
- 마을에서 들개와 맞설 때 첫 기록·적 무리 둘째 기록 `combat/duel.ts startDuel()`:
  - `opening.dog`: `'이빨을 드러내며 앞을 가로막는다. 으르렁거리는 소리가 낮다.'`
  - `pack`: `` `뒤쪽에 ${pack.length} 더 붙어 서 있다.` ``
- 대열 전투 시험판(`/battle-dd.html`) 화면 낱말. 원본에는 `[임시]`가 붙어 있고 시험 화면에서만 떼어 보여 준다. 재미있다고 정한 뒤에 채운다:
  - `battle-dd/roster.ts`: 직업 15개의 이름, 기술 이름, 붕괴 일곱과 각성 다섯의 이름
  - `battle-dd/bestiary.ts`: 적 99종의 이름과 기술 이름(파일에는 `[임시]` 없이 적고 읽을 때 붙인다), `battle-dd/monsters.ts PLACES`: 갈 곳 9개의 이름
  - `battle-dd/trinkets.ts`·`gear.ts`: 장신구 490개의 이름(기념품 293개는 효과를 보고 기계로 붙인 이름이라 먼저 손볼 것), 등급·불빛 이름, 못 끼우는 까닭
  - `battle-dd/engine.ts`: 효과 표시(기절·출혈·중독·밀려남 등), 못 쓰는 까닭, 제멋대로 구는 말(모진 말·동료를 때린다·제정신이 든다·뿌리침 포함), 지원군이 온다는 말, 차례 넘기기·후퇴 실패
  - `combat/rowDuel.ts`(마을 싸움, 2026-12-25): 말 걸기 단추 이름과 못 하는 까닭, 짐승·뒤틀린 자·돌고래 기술 이름. 항복·돈·먹을 것·겁주기로 물러날 때의 기록은 옛 대치 전투 문장을 그대로 쓴다
  - 지팡이 도적의 번개 기술 이름 7개 `combat/rowDuel.ts WAND`(2026-12-25, Claude가 직접 씀). 5장 첫날 도적의 [안내 보기] 3줄은 1장 골목과 숲의 왕 요령 문장을 그대로 가져왔다(`prologue/ambush.ts guide`)
  - `battle-dd/view.ts`(마을 싸움에서만): 싸움을 거둔다·사로잡았다·싸움이 그쳤다·쓰러졌다·동료들이 이겼다·빠져나왔다, `engine.ts`의 '통하지 않는다'
  - `battle-dd/view.ts`·`setup.ts`·`words.ts`: 큰 알림(기습·치명타·죽음의 문턱·숨이 끊어졌다·버틴다), 싸움 사이·끝 화면, 편성 화면(의지·무기·갑옷·기술 단계 포함), 단추와 기술 설명
- [목표] 클라라 되돌리기 (2026-12-26, 사용자 요청 기능이라 Claude가 직접 씀. 마음에 안 들면 고칠 것):
  - `ui/objective.ts`: `○○를 사람으로 되돌리기`, `오른팔의 ○○를 먹이며 사람으로 되돌릴 길을 찾는다`, `엠버리에서 살아남아라`
  - `prologue/scholar.ts scholarObjective()`: `해가 바뀌면 떠돌이 학자의 집에 가서 약 재료를 묻는다`, `오른팔이 말을 하게 되었다. 떠돌이 학자가 찾아오기를 기다린다`
- [인연] 창 [찾아가기] (2026-12-26, 사용자 요청 기능이라 Claude가 직접 씀. 마음에 안 들면 고칠 것):
  - 버튼 `ui/socialPanel.ts`: `'찾아가기'`
  - `ui/input.ts visitNpc()`: `` `${n.name}에게 가는 길이 막혀 있다.` ``, `` `${J(n.name, '은', '는')} 이 집 안에 있다. 지금은 들어갈 수 없다.` ``
  - 부를 수 없는 까닭 `village/classmateCompanion.ts`: `` `${MATE_MAX}명까지만` ``
- 새 마을 (2026-12-27, 새 마을 옮기기):
  - 산딸기 가방 설명 `ui/bagPanel.ts`: `[임시] 성 안 풀밭 덤불에서 딴 산딸기. 따서 바로 먹는다. 겨울에는 열리지 않는다.`
  - 가게 이어받기 소문·기록 `village/succession.ts`: `[임시] ○○이 ○○ 일을 이어받았다.`
  - 여관 주인이 말을 보여 줄 때 `player/actions.ts`: `“[임시] 우리에 있는 놈들 가운데 하나 골라 봐. 순한 놈들이야. 밤에는 풀어 둬도 제 집을 찾아와.”`
  - 사람 소개 4줄 `village/lifeStories.ts`: 의수상점 안주인, 의수 장인 제자, 목수집 안주인, 목수 제자
  - 말 걸기 대사 10줄 `data/dialogue/lines.json`: 의수 장인, 의수상점 안주인, 의수 장인 제자, 목수집 안주인, 목수 제자 두 줄씩
  - 형식이 정해진 짧은 말이라 `[임시]` 없이 넣은 것(마음에 안 들면 고칠 것): 말 이름 넷(밤색 말·금빛 밤색 말·크림색 말·검은 밤색 말), 단추 `말 타기`·`내리기`·`말을 사고 싶다`, 산 뒤 기록 `village/horses.ts buyHorse`, 일과 이름 `중앙 여관 손님방에서 잔다`·`저택 앞마당 마법진에 번개를 부른다`
- 관전 모드 4단계 (2026-12-27): 짧은 단추 이름이라 `[임시]` 없이 넣었다. 마음에 안 들면 고칠 것: `까닭`, `얽힌 일`(`ui/hud.ts`). 알림 글은 연대기 문장을 그대로 쓴다
- 남서 지역 (2026-12-28, 남서 땅 옮기기):
  - 경고판 셋 `map/southwestPlan.ts STONE_GATES`: 돌문(`village/southwest.ts`)·구덩이(`player/actions.ts`)·구역 적의 이름과 글(`map/southwestPosts.ts`)과 함께 사용자가 Claude에게 맡긴 문장이라 `[임시]`가 없다
  - 숲의 왕 자리를 알려 주는 문장에서 "나무집 왼쪽"만 "서쪽 길 바로 위"로 바꿨다(`prologue/scholar.ts`). 어색하면 고칠 것
  - 이주민의 "집 지을 돈"·"집을 짓는다" 문장: 이제 집을 짓지 않고 영주 빈집을 사므로 "집 살 돈" 쪽으로 고칠 것
- 여관 의뢰 게시판 (2026-12-28):
  - 기록 `village/questBoard.ts`: 맡은 의뢰를 끝냈다(품삯을 받으러 가라), 기한이 지났다. `ui/questPanel.ts`: 의뢰를 맡았다, 품삯을 받았다
  - 목표 `village/questBoard.ts questObjective()`: 품삯을 받으러 가기, 가서 쓰러뜨리기(며칠 남음)
  - 게시판 `ui/questPanel.ts`: 이미 맡은 의뢰가 있다, 이미 끝난 일이다, 영주 금고에 돈이 모자란다, 오늘은 붙은 의뢰가 없다
  - 짧은 화면 낱말이라 `[임시]` 없이 넣은 것(마음에 안 들면 고칠 것): 단추 `맡는다`·`덮는다`·`의뢰를 놓는다`·`품삯 ○닢을 받는다`, 도장 `맡음`·`끝남`·`품삯`, 줄 이름 `곳`·`잡을 것`·`품삯`·`기한`, 안내 `말 걸기: 의뢰 게시판`, 자리 이름(`산 동쪽 위`·`유적 한가운데`·`돌문 너머` 등 `questBoard.ts TERMS`)
- 학교 닭장 (2026-12-28): 짧은 화면 낱말이라 `[임시]` 없이 넣었다. 마음에 안 들면 고칠 것: 지도 이름 `학교 닭장`(`rules/townLabels.ts`), 하는 일 `학교 닭장에서 닭들에게 모이를 뿌린다`·`학교 닭장으로 걸어가고 있다`(`units/schedule.ts`)
- 아래 항목은 2026-12-28에 모두 채웠다. 다시 다듬을 때 자리를 찾는 데 쓴다.
- 철의 기사 학교와 계약 (2026-12-28): `village/knightSchool.ts`의 문장. 입학·계약·졸업·끊김의 기록과 소문, 주인공이 돈을 낼 때·수업을 들었을 때·마지막 수업·선생이 사라졌을 때
- 대열 전투의 속성 (2026-12-28):
  - 고른 상대 위에 미리 적는 말 `battle-dd/elements.ts elementNote` 넷: 불이 꺼진다, 크게 감전된다, 얼어붙는다, 터지지 않는다
  - 주민 재질 기술 이름 여덟 `combat/materialSkills.ts`: 칼렙·벨라·브루노·모이라·노라·사이러스·샤를로트·멜라니
  - 잠든 차례의 말 `battle-dd/engine.ts`("잠들어 차례를 놓친다"), 졸음 설명 `battle-dd/words.ts`
  - 시험판 기술 이름 셋 `battle-dd/elements.ts TRIAL`(게임에는 나오지 않는다)
  - 짧은 화면 낱말이라 `[임시]` 없이 넣은 것: `젖음`·`불붙음`·`불 꺼짐`·`안 붙음`·`안 터짐`·`졸음`·`잠듦`·`속성 시험`, 기술 설명의 `불`·`전기`·`냉기`·`폭약`
- 여관 파티와 라그나 (2026-12-28).
  - 부르기 `village/classmateCompanion.ts`: 선택지, 승낙, 거절 넷(매였다·지쳤다·못 미덥다·무섭다), 아침에 찾아옴·나오지 않음, 마을에서 헤어짐
  - 라그나 `village/loner.ts`: 하는 일 셋, 말 걸기 대사(의뢰 길·여관·한가할 때), 노름에서 잃은 기록
  - 품삯 `village/questBoard.ts`: 라그나와 함께 싸운 판에서 주인공이 다 받을 때, 못 받을 때
  - 소개글 `village/lifeStories.ts`의 `모험가`(토벌대에도 쓰인다)
- 경비대장 올리버 (2026-12-28): `units/npcAI.ts jumpToRescue()`의 `○○이 빛에 감싸여 자리를 옮겼다.` 기록·소문·연대기에 함께 쓴다
- 주민마다 바라는 것 (2026-12-28).
  - `village/wants.ts`: 바라는 것을 털어놓는 말 다섯(`wantLine`), 값을 요구할 때와 답 넷, 이사·살림 합치기·값을 물음·거절의 기록과 소문, 돈을 내놓거나 숨긴 일, 집을 나간 일, 마음에 둔 사람을 잃은 일
  - `village/knightSchool.ts`: 집 돈으로 식구가 먼저 배우러 갔을 때의 기억 두 줄
  - `village/economy.ts finishTransform`·`units/limbStory.ts`: 계약에서 풀려나려고 왼팔을 버렸다
  - `player/actions.ts`: 주인공에게 값을 요구하는 말, 물었을 때·돌려보냈을 때, 모으는 돈에 보탰을 때
  - 짧은 낱말이라 `[임시]` 없이 넣은 것: `○닢을 건넨다`·`돌려보낸다`·`○닢을 보탠다`·`바라는 게 있는지 묻는다`, 하는 일 `○○에게 값을 받으러 간다`
- 직접 만든 주민과 장인의 영감 (2026-12-29):
  - 죽는 대신 크게 다침 `units/people.ts badlyHurt`: `[임시] ○○ ○○이 곰에게 당해 크게 다쳤다.`
  - 전설 유물을 못 빚음 `village/artisanMood.ts failArtisanMood`(기록·소문), 기분 `units/mood.ts`, 대사 `units/dialogue.ts`, 까닭 조각 `data/dialogue/moods.json`의 `failed`(형식이 정해진 짧은 조각이라 `[임시]` 없이 넣었다. `빚고 싶던 물건을 끝내 못 빚은 일`)
- 새 보스 셋 (2026-12-30) `map/southwestPosts.ts`(뼈 사냥꾼·황토 석공·진흙 잡부)·`map/eternalPosts.ts`(손가락으로 부르는 자): 여는 말 셋과 설명 넷, 기술 이름. 이 표에는 `[임시]`를 못 쓰게 테스트가 막아서 표시 없이 넣었다
- 크레이터 보스 흑요석 활 기사 (2026-12-30) `map/southwestPosts.ts`: 여는 말과 설명 두 문장. 이 표에는 `[임시]`를 못 쓰게 테스트가 막아서 표시 없이 넣었다. 짧은 이름: 기술 `조각 흩뿌리며 다가오기`·`물러나며 화살 셋 쏘기`·`활시위 울리기`·`솟아 찌르기`, 부하 `돋아난 흑요석`
- 새 게임 길잡이 (2026-12-30) `prologue/tutorial.ts`: 시작 나레이션 넷(배고픔이 0이면 오른팔에 먹혀 죽는다 / 농사나 돈벌이가 필요한데 도구가 없다 / 신체를 팔거나 여관에서 의뢰를 받는다 / 화살표를 따라 여관으로), 목표 장부의 제목·다음 할 일·설명. 건조하게, 한 줄씩 짧게
- 길잡이의 서민 동창 (2026-12-30) `prologue/schoolmate.ts meet`: 토벌을 맡은 주인공에게 거는 말 셋(알은체 / 돈을 벌어 장비를 맞추고 서민에서 벗어나고 싶다 / 함께 가자며 앞장선다). 남녀와 이름이 판마다 다르다. 5단계에서 이 사람이 뒤틀리므로 정이 가게
- 길잡이의 2대4 싸움 (2026-12-30) `combat/rowDuel.ts scriptEnding`: 뒤틀린 동창에게 맞고 쓰러진 끝 카드의 제목과 한 문장. "이젠 싫어…"는 사용자가 정한 말이라 고치지 않는다
- 샤를로트의 합류 (2026-12-30) `prologue/schoolmate.ts schoolmateFight`: 끼어드는 묘사와 "일어나라, 함께 싸우자"는 말. `battle-dd/view.ts`: 버튼 둘(함께 싸운다 / 다시 일어선다). `combat/rowDuel.ts scriptEnding`: 져서 다시 일어서는 카드
- 굳은 몸 고르기 (2026-12-30) `village/bodySpoils.ts takeSpoils`: 마을 사람이었던 뒤틀린 자를 쓰러뜨린 뒤, 몸을 가져갈지 두고 갈지 묻는 나레이션 한 문장. 가져가면 식구가 묻을 몸이 없다. 빈칸: 이름, 굳은 몸의 등급. 버튼 말 [가져간다]·[두고 간다]는 정해져 있다
