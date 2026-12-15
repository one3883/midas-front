# 제미나이에게 맡길 문장 목록

게임 코드에 `[임시]`로 시작하는 자리표시 문장을 넣어 두고, 실제 문장은 나중에 제미나이로 한꺼번에 쓴다(2026-12-13 사용자 결정).

- 새 `[임시]` 문장을 코드에 넣으면 이 문서의 "남은 문장"에 한 항목을 더한다.
- 문장을 채우면 그 항목을 "채운 문장"으로 옮기고, 코드의 `[임시]` 자리표시를 바꾼다.
- 남은 `[임시]` 확인: `grep -rn "\[임시\]" midas/src midas/data`

## 제미나이에 붙여 넣을 머리말

```
다크 판타지 마을 시뮬레이션 게임의 한국어 문장을 써 줘. 항목마다 후보 3개씩.
톤: 건조하고 담담하게. 과장된 감탄 없이. 중세 농사 마을.
"변환"이라는 말은 쓰지 않는다. 사람을 부르는 "기둥"은 "현자"로 쓴다.
빈칸({name}, {house} 등)은 그대로 두고, 조사는 "{name}이"처럼 받침 있는 쪽으로 써 줘(코드가 고친다).
```

## 남은 문장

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

## 채운 문장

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
