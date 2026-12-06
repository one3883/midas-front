# 등잔주의 월드 아키텍처

게임 진입점은 `midas/index.html → src/game/main.ts`다. 아래 경로는 `midas/src/game/` 기준이다. 세계관과 변환 법칙은 [CLAUDE.md](CLAUDE.md), 새 행동과 저장 설계는 [기능 개발 기준](midas/docs/feature-design.md)을 따른다.

## 기능별 코드 지도

기능을 추가하거나 옮길 때는 담당 파일과 호출 경로를 이 지도에 함께 반영한다. 구조 변경에 관한 문서는 이 파일 한 곳에서 관리한다.

| 찾는 기능 | 진입점과 담당 파일 |
| --- | --- |
| 마을 시작과 시간 진행 | `main.ts`에서 시작해 `initVillage.ts`가 마을을 준비하고 `units/schedule.ts initNpcPlans()`로 초기 일과·경로를 계산한다. `clock.ts`가 세계 턴을 호출하고 `world.ts`가 처리 순서를 정한다. |
| 밭일과 작물 성장 | 플레이어의 밭일은 `player/farming.ts → rules/farming.ts`를 따른다. 자정에는 `world.ts → rules/cropGrowth.ts → map/crops.ts` 순서로 전날 물을 기준으로 성장시킨 뒤 새 날씨를 토양에 적용한다. 계절이 바뀌면 철 지난 작물을 처리한다. |
| 16가구 60명 · 생계 경제 | `village/households.ts`가 16가구(어른 44명 + 학생 15명 + 주인공 1명)의 건물 매핑·빈부 등급·밭 크기·가축·초기 자산을 정의한다(`남쪽 이층집`에 여관 일가 거주). `village/farmEconomy.ts`가 집별 밭 배정, 품일 고용(`assignLaborJobs`), 곡식 운반(`n.carry`), 장터 매매, 21시 곳간 식사(`eatDinnerFromPantry`)를 담당한다. `village/economy.ts`는 21시 결산(`settle`)과 23시 굶는 집 사건(`desperate`·곡식 도둑의 실제 이동·운반 `stepTheft`)을 처리한다. `village/goods.ts`와 `village/tradeEconomy.ts`가 2·3단계 실물/재정 경제(가축 산물·사냥·방앗간·`중앙 여관`(`innH`) 모임 소비 `stepTavernVisit`·재봉·대장간/목수·의원·운반·상인·흙꾼·강꾼·차등 주세·연방 교부금·공공 봉급)를 처리한다. `village/secrets.ts`가 마을 비밀 은닉(뒤틀린 식구 은닉·야간 고기 급여·도둑·밀수)과 `중앙 여관` 소문 엿듣기·추궁·협박/은폐/고발 수사를 맡는다. `village/federation.ts`의 징세관(`collectTax`)과 `village/economy.ts`의 보온석 수수료 정산(`settle`)이 주 재정에 연결된다. |
| 날씨와 시각 알림 | 날짜·계절·날씨 계산은 `core/time.ts`, 아침 날씨·일몰·심야·날짜 알림은 `ui/timeNotices.ts`, 정해진 시각에 발생하는 마을 사건은 `village/events.ts`가 담당한다. |
| 지도 위 전투 | `combat/fieldCombat.ts`에서 전투(사냥꾼 활 사격 투사체 포함)를 진행하고, 사냥/전투 연출은 `combat/effects.ts`가 지도와 턴제 전투 공통으로 그린다. 전투 입력은 `combat/combatInput.ts`, 표시는 `combat/combatView.ts`에서 찾는다. |
| 지도와 길 찾기 | 메뉴 [지도]는 `ui/panels.ts → ui/townMap.ts openTownMap()`이 종이 지도 그림(`등잔주-Tiled/등잔주-광장마을-지도.png`, `scripts/build-paper-map.mjs`가 tmx에서 만든다)에 이름을 얹는다. `rules/wayfinding.ts`(`mapPlaceLabel`, `residentHouseLabel`)가 잡화점·여관·대장간·학교·회관 등 기능 건물은 본래 이름으로, 기능이 없는 살림집은 현재 사는 주민의 대표 직업을 읽어 `<직업>의 집`(예: `농부의 집`)으로 적는다. 주인공이 선 칸에 "지금 여기" 점을 찍고, 광장 안내판에서 열 때는 `here`로 안내판 자리를 찍는다. 갈림길 팻말·안내판은 tmx의 type `sign`·`board` 점(`scripts/place-signposts.mjs`가 놓는다)이다. [말 걸기]·땅 누르기(`player/actions.ts talk()`, `ui/input.ts tapMap()`)가 `village/wayfinding.ts readSign()`을 부르고, 마을 사람 대화의 [길을 묻는다]는 `askWay()`다. 방향·거리·구역 계산은 순수 규칙 `rules/wayfinding.ts`(`readSignpost()`, `directionsTo()`)에 있다. |
| 가게와 영업시간 | 가게 목록·여는 시각·닫는 시각은 `data/shopHours.json` 하나다. 시간 규칙(`isOpenAt`, 닫힌 문 `lockedShopDoor`, 잡화점 교대 `SHOP_SHIFTS`)은 `rules/shops.ts`에 있다. 문 곁 팻말은 `scripts/place-shop-hours.mjs`가 tmx에 type `hours` 점과 그림으로 놓는다. [말 걸기]·누르기는 `village/wayfinding.ts readSign()`을 거쳐 `village/shops.ts readHoursSign()`이 읽는다. 닫힌 문은 `player/actions.ts move()`와 `ui/input.ts autoWalkTick()`에서 밖에서 들어올 때만 막는다. 안에 들어온 주인공은 `village/federation.ts checkIntrusion()` → `village/shops.ts shopVisit()`이 처리한다. 영업 중이면 손님이고, 닫은 뒤면 식구가 내보낸다. |
| 잡화점 (교대 근무) | 건물은 tmx 문 표식 `잡화점`을 `map/map.ts`가 읽어 `generalStore`·`shopCounter`를 만든다. 식구 셋(`잡화점 안주인` dawn·`잡화점 주인` day·`잡화점 아들` night)은 `units/people.ts addShopFamily()`가 `initLifeStories()` 직전에 만들고, 교대·교대 전 복귀(`prep`)는 `units/schedule.ts shopPlan()`, 가구는 `map/furniture.ts`의 `잡화점` 갈래가 맡는다. 영업시간에 깨어 있는 잡화점 식구(`village/shops.ts atCounter()`)에게 [말 걸기]하면 `player/actions.ts talk()` → `village/shops.ts storeMenu()` → `ui/storePanel.ts openStore()`가 진열대 창([사기]·[팔기] 목록, 떠 있는 동안 `G.paused`)을 연다. 값과 동적 품귀 시세·직납 규칙은 `rules/trade.ts`(`buySeeds`, `sellItem`, `sellPrice`, `refreshVillageShortages`, `deliverGoodToHouse`, `resolveSupplyCrisis`)에 있고, `generalStore`가 자체 금고(`STORE_INITIAL_MONEY`)로 플레이어의 수확물·물품을 사들여 `generalStore.forSale`/`goods`에 진열하면 `farmEconomy.ts marketOffersFor()`·`tradeEconomy.ts`가 잡화점을 마을 장터 판매자로 연결해 주민이 구매·운반·식사하며, `village/events.ts stepSupplyCrisis()`의 공급 위기(곰·도적·가뭄)에 따라 매입가와 여관·공방 직접 납품 시세가 오르내린다. |
| 아이템 아이콘과 소지품 창 | 아이템 8×8 아이콘은 `ui/itemIcons.ts drawItemIcon()` 한 곳에서 그린다(핫바, 잡화점 창, 소지품 창이 같이 쓴다). 도구·유물·핵·단검·돈·마을 품목(`GOODS` 10종: `bread`·`stew`·`egg`·`milk`·`meat`·`flour`·`wool`·`hide`·`cloth`·`tool`)은 `assets.json` sprites(`tools`·`recipes`·`ingredients`·`leatherwork` 등), 씨앗·작물은 `world/crops.png` 작물 시트, 그림이 없는 대역 인형·머리카락·전설 제작 유물(`excalibur`·`skyCloak`)·`matPart`는 `ui/pixelIcons.ts` 손그림이다. 메뉴 [소지품]은 `ui/bagPanel.ts drawBag()`이 가진 것을 칸으로 늘어놓고 설명·잡화점 값·음식 `[먹기]`를 제공한다. `대장장이`·`재봉사`의 변환 충동 유물 제작(`G.artisanMood`)·재질 조각 조달·미완성 폭주 구출 상태 머신은 `village/artisanMood.ts`가 맡는다. |
| 초상화 배정 | `units/people.ts`가 성별(`gender`)과 일치하는 이름을 고르고 `portraitSeed`를 붙인다. `ui/portrait.ts portraitOf()`가 `art/portraits/`(유료 외부 에셋이 아닌 저장소 내부 이미지)를 `midjourney-prompts.md`와 파일명·성별 기준으로 분류해 직업 풀 안에서 중복을 피하며 무작위 고정 배정하며(`PLAYER_PORTRAIT_FILES`로 남·여 주인공 전용 초상화 분리, `철의 기사`는 `knight`·`teacherKnight` 기사 풀에서 시드 기반 무작위 배정, 1장 장군은 32×32 픽셀 합성), 적(`Foe.life`)도 인간 시절 직업·성별·시드 기준으로 같은 초상화를 보여 준다. 대화창(`ui/choice.ts`)·메뉴/내 정보(`ui/panels.ts`)·인물 기록(`ui/recordPanel.ts`)·전투 대상 카드(`ui/hud.ts`)는 DOM `<img>` 오버레이(`placePortraitOverlay`)로 고해상도 초상화를 표시한다. |
| 인물 기록 · 성향 · 연애 | `village/lifeStories.ts`가 주민 6성향(`연방신뢰·인정·자기보호·야망·의리·사교성`)과 사연·양면 사건·일상 동선 만남(`stepNpcSocial`, 20분마다 1회·쌍 3시간 쿨다운·우정/도움/거절/연애 분기)·뒤틀림 기록 이전(`transferLifeToTwisted`, `rels` 포함)을 담당한다. 가족 사망·시체 방치·여관 탕진·굶주림·보온석 체납으로 쌓이는 `Npc.trauma`는 `units/people.ts addTrauma(n, delta, cause, name)`로 관리하고 가장 큰 원인을 `Npc.grief`에 남긴다. 버티는 법(분노·일에 몰두·술·틀어박힘·털어놓음)과 무너지는 판정은 순수 규칙 `units/coping.ts`(`copingOf`, `traumaBand`, `withdrawnToday`, `breakdownOf`, `copingReliefToday`, 모두 `hash01`로 판마다 같은 답)에 있다. 여관(`tradeEconomy.ts stepTavernVisit`)과 21시 집(`stepHomeBreakdowns`)에서 `handleBreakdown()` → 난동 또는 `economy.ts twistNpc()`(여관 `tantrum`, 집 `tantrumHome`)으로 번지고, 21시 `stepCopingRelief()`가 버티는 법대로 지낸 날 조금 덜어 준다. 틀어박힌 날은 `schedule.ts plan()`이 key `withdraw`를 주고 `farmEconomy.ts canWorkNpc()`가 일을 막는다. 주인공의 [위로한다]는 `player/actions.ts openComfortMenu()` → `village/comfort.ts comfort()`다. 주인공의 [선물한다]·[식구 입맛을 묻는다]는 `village/gifts.ts`다: 취향 `tasteOf`(저장 안 함, `hash01`), 선물값 `judgeGift`, 받은 먹을 것은 그 집 `pantry`/`goods`와 `Building.fromPlayer`에 들어가 21시 `economy.ts settle()` → `eatDinnerWithGifts()`가 저녁상에 오른 몫을 세어 식구 트라우마를 덜고 `Npc.callback`(다음 날 꺼낼 기억)을 남긴다. 대사는 `data/dialogue/gifts.json`을 `core/korean.ts fill()`로 채운다. 아는 사람이 지나가는 주인공에게 먼저 말을 걸고(말풍선 `Npc.speech`), 지친 주인공에게 제 집 먹을 것을 쥐여 주고, 며칠 전 도움을 먼저 꺼내는 것은 `village/npcCare.ts stepNpcCare()`(`world.ts` 3틱마다)와 `village/callbacks.ts`(`setCallback`·`takeCallbackLine`)다. 성향끼리 부딪히는 사람의 겉과 속(퉁명한데 아낌·깐깐한데 몰래 나눔·겁 많은데 앞에 섬·탕진하고 뉘우침)은 `village/quirks.ts`가 선물 반응·22시 밤 나눔(`events.ts`)·난동(`handleBreakdown`)·쉬는 시간 일하기(`leisure.ts`)에 묶는다. 깊이 아는 이웃의 속사정 세 겹(인연 25·45·70, 둘만 있을 때 하루 한 겹, 3겹 뒤 지켜 주기·돕기·발설)은 `village/innerLayers.ts`가 `data/dialogue/secrets.json` 틀을 `hash01`로 골라 보여 주고 진행을 `life.rels[-1]`에 남긴다. 깊이 아는 이웃 명단(시뮬레이션 8자리, 고정 4자리는 미정)은 `village/confidants.ts`가 `world.ts` 자정에 정리한다(`G.confidants`). `ui/recordPanel.ts`가 탐험(`[인물 기록]`)과 전투(적 초상화·순서 표시줄 클릭)에서 턴·행동·`met`/`notes` 변경 없이 사연·관계·심신(`trauma`)·부상(`Npc.body`, `Foe.wounds`)을 표시한다. 대화(`units/dialogue.ts`, `player/actions.ts heartTalk`)가 성향·도움 기억·다툼·화해·고백 장면을 잇는다. 평소 대사 `talkLine()`은 `data/dialogue/lines.json`(직업별)과 `talk.json`(성향·계절·날씨·때·사이·죽음·함께 겪은 일·연애)을 `say()` → `fill()`로 채워 고른다. 마을에 최근 난 일(위기·뒤틀린 자·들개·무덤·금 갑옷 수거·교단)은 일어난 곳이 `village/recent.ts noteRecent()`로 `G.recent`에 적고, 사흘 동안 대화와 먼저 거는 말풍선(`npcCare.ts`)이 `villageLine()`(`data/dialogue/village.json`)으로 꺼낸다. 소문 틀은 `village/rumor.ts rumorOf()`(`rumors.json`, 시뮬레이션 난수를 밀지 않게 `hash01`로 고름)다. |
| 적·야생동물·뒤틀린 자 그림 | `render/sprites.ts` `foeSprite()`와 `assets.json` `creatures`가 `Minifantasy Nightmare Creatures`(`shifted`, `observer`, `stalker`, `lobster`)와 `Minifantasy Wildlife`(`hyena`, `wolf`, `bear`, `snake`, `moose`, `fox`, `badger`, `squirrel`) 32×32 시트를 그린다. 야생동물 스폰과 사냥꾼의 선공 동물 추적은 `units/foes.ts`·`units/schedule.ts`(`forest`)·`units/npcAI.ts`, 사체 데칼은 `render/ground.ts`가 맡는다. |
| 프롤로그 | 장별 진행은 `prologue/ch1.ts`(1·2장)와 `prologue/ch3.ts`부터 `ch6.ts`에 있다. |

## 상태와 변경 경로

| 상태 | 원본 | 변경 경로 |
| --- | --- | --- |
| 지도와 건물 | `등잔주-Tiled/등잔주-광장마을.tmx`의 레이어와 문 표식을 `map/town.ts`에서 읽고 `map/map.ts`가 통행·실내·농사 상태를 만든다(모든 실내 8이웃은 `WALL`·`DOOR`로 완전 봉합). `map/furniture.ts`·`render/sprites.ts`가 Minifantasy 소품·Crafting 시트(`kitchenProps`·`tailorProps`·`blacksmithProps`·`woodworkProps`·`alcProps` 포함)로 거주자 직업·형편·용도별 실내 인테리어를 채운다. `map/doors.ts`가 건물 문 내구도(`G.doorHp`)·파손 여부·적 실내 침입 판정(`foePass`)을 관리한다. | Phaser와 세계 시뮬레이션이 같은 지도 크기와 좌표를 쓴다. 길찾기와 이동(`map/path.ts canStep`)은 대각선 벽 모서리 끼워걷기와 문 없는 실내외 통과를 차단한다. |
| 밭과 작물 | `map/traces.ts`의 토양·`fieldOwner`, `map/crops.ts`의 종류·성장도·건조 일수 | 농사 행동과 자정 성장 규칙이 변경한다. 저장 파일이 작물 종류 번호를 쓰므로 작물 데이터는 끝에 추가한다. |
| 플레이어 | `player/player.ts`의 P, 구조는 `core/types.ts` | 위치·몸·기력·가방은 개인 소유다. 농사는 전달받은 행동자에게만 비용과 보상을 적용한다. 기존 지갑은 `G.money`에 있다. |
| 시각·날씨·마을 사건 | `core/state.ts`의 G (`G.artisanMood`·`G.craftedRelics`·`G.secrets`·`G.smuggleFavor` 포함) | `world.ts`가 2분씩 진행한다. `village/events.ts`가 정시 사건(`stepArtisanMoodMorning`, `stepSecretsNight`, `maybeStartSmuggleSecret` 포함)을 호출한다. 전투 라운드는 `combatClock`으로 시계와 시각 사건을 진행한다. |
| 주민·적·시체 | `G.npcs`, `G.foes`, `G.corpses`, `G.doorHp` | 주민 판단·비상 대피·은신은 `units/npcAI.ts`, 일과는 `units/schedule.ts`, 적 추격·문 파손은 `units/foes.ts`, 사후 처리는 `map/corpses.ts`, 인물 기록(`life`, `romanceDone`, `wounds`)은 `village/lifeStories.ts`와 `combat/combat.ts`가 담당한다. |
| 가구 경제 | 각 건물의 money·hunger·noStone·tier·livestock·pantry·seeds·forSale·goods | `village/economy.ts`가 21시 결산(보온석 수금 포함)과 23시 `desperate()`(곡식 도둑 실제 이동·`n.carry` 운반 `stepTheft()`)을, `village/farmEconomy.ts`가 품일·장터 매매·곳간 식사를, `village/tradeEconomy.ts`가 가축·전문직 상거래·차등 주세·공공 봉급을 처리한다. 가구 구성은 주민의 home 참조와 `village/households.ts`로 찾는다. |
| 저장 | `save.ts`, 브라우저 localStorage v7 | v6 기록은 기존 키에 보존한다. 불러올 때 건물·밭 기준으로 새 좌표에 옮기며 길과 계획은 다시 계산한다. |
| 화면과 입력 | `ui/`, `render/`, Phaser 장면 | 키보드와 터치는 같은 행동을 호출한다. 카메라·보간·메뉴 선택은 표현 상태다. |

## 규칙과 화면의 경계

농사 경로는 `ui/input.farmButton → player/farming.workFarm → rules/farming.applyFarm`이다. 규칙이 현재 장비·대상·자원·작물 상태를 확인하고 변경을 끝낸 뒤 결과를 반환한다. 씨앗 선택 창을 닫았을 때도 다시 검사한다. 호출자가 결과를 기록하고 성공한 행동에만 효과와 한 턴을 적용한다. 기존 밸런스대로 수확·파종의 기력 비용은 0이다. 월드 상태는 현재 프로세스마다 하나이며, 시뮬레이션 실행끼리는 이를 공유하지 않는다.

`rules/` 및 분리한 지도·상태 모듈의 UI·Phaser·브라우저 전역 직접 참조를 ESLint가 검사한다. 이 계층에 새 모듈을 연결하면 그 모듈의 하위 의존성도 확인한다. 기존 전투·사건·대화와 세계 턴에는 UI 호출이 남아 있다. 그 경로를 수정할 때 상태 변경은 규칙에, 대화·화면 효과는 호출자에 둔다.

## 세계 진행과 재현

`initVillage()`가 지도·주민·플레이어를 같은 순서로 준비한다. 세계 한 턴은 게임 속 2분이다. 실시간 1초 동안의 NPC 이동을 논리 시계의 50ms 간격으로 계산한다. 화면은 지나간 시간만큼 진행하고 일괄 턴은 남은 간격을 채운다. 걸음 표시 시간은 렌더러에서 받으며 게임 좌표는 논리 시계에서 결정된다. 방문객까지 두 글자 이름 조합을 모두 사용하면 앞 음절을 더해 새 이름을 만든다. 지도 생성은 고정 시드 412, 사건 난수는 일반 플레이에서 무작위이며 재현 실행에서는 지정한 시드를 사용한다.

## 실행과 측정

`midas` 폴더에서 실행한다.

| 명령 | 확인하는 것 |
| --- | --- |
| `npm run test` | `scripts/run-tests.mjs → scripts/test-gameplay.ts`로 1~15번 통합 시나리오(새벽 무워프/야간 피로, 잡화점 3교대·수확물 매입/장터 판매/주민 식사, 사냥꾼·플레이어 활과 동물 전리품, 철의 기사 곰 교전/초상화, 공급 위기/동적 시세, 트라우마/여관 난동·우발 뒤틀림, 장인 충동 유물 제작/폭주 구출, 중앙 여관·비밀 은닉 수사 3분기, [지도] 직업별 가옥 표기, 전 건물 8방향 외벽 봉합 및 대각선 벽 통과 차단, 저장/불러오기, 프롤로그 6장 전환)를 일괄 검증한다. |
| `npm run sim -- --days 1 --seeds 412 --verify` | 두 행동자의 중복 수확·파종과 거리·기력 검사. 같은 초기 마을의 프레임식 진행과 일괄 진행에서 주민 위치·몸·가계·작물 등 하루 뒤 상태의 해시를 비교한다. |
| `npm run sim` | 시드 412·413 각각 1,000일. 기본 마을에서 실제 주민·적·방문객·경제가 변하도록 두고 매 턴 시계, 매일 가계와 가방을 검사한다. |
| `npm run sim -- --days 1 --seeds 412 --npcs 23,100,300 --daily` | 시작 주민 수에 맞춰 기존 가구에 농부를 더한다. 매 24시간의 주민 수·굶는 가구·가구별 재산·BFS 호출 수·턴 처리시간 99백분위를 출력한다. |

매 시드는 새 프로세스에서 시작한다. 관찰 조건은 자유 시작, 플레이어 부재(`P.gone`)다. 개인 대화·주인공 전투·프롤로그의 선택은 별도 플레이 검증 대상이다. 1,000일은 720,000턴이다. 성능은 Node에서 잰 세계 계산 시간이며 브라우저 프레임 시간은 장면과 기기에서 따로 측정한다.
