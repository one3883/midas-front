# 인수인계 · 등잔주 농사와 프롤로그

## 이어서 작업할 남은 할 일 (2026-12-07 기준 · 다음 AI / Claude 인계용)

> 현재 브랜치는 `feature/village-60`이며, **`midas-map.png` 구도 전면 재구축(4대 외곽 지대·사각 성벽 마을)·32개 `Premade_Interior` 워프 실내 및 이동·렌더링·UI·테스트 통합 검증**까지 완료한 상태입니다.

1. **실게임 브라우저 육안 확인**
   - `320×180` 및 확대 창에서 `choice.ts`·`panels.ts`·`bagPanel.ts`·`storePanel.ts`·`recordPanel.ts`·`hud.ts` 텍스트 클리핑, 왼쪽 감정 말풍선 꼬리가 캐릭터·머리 위 체력바 위에 자연스럽게 놓이는지, `[기다리기]` 버튼을 꾹 누를 때 빠르게 시간이 흐르고 떼면 멈추는지 확인.
   - 실내에서 탁자·주점 바·옷장·궤짝·통·자루·작업대 등은 막히고 침대·의자·소파·학교 책상·문 안쪽 1칸은 통과되며, 옆 칸(`cheb <= 1`)에서 곳간·궤짝 상호작용이 정상 동작하는지 확인.
2. **Vercel 배포 시 에셋(`public/assets/minifantasy/`) 누락 방지 점검**
   - `midas/.gitignore`에 `assets/`가 포함되어 있어 GitHub 연동 Vercel 원격 빌드 서버(`../Minifantasy-as` 없음)에서는 [copy-assets.mjs](file:///C:/midas-front/midas/scripts/copy-assets.mjs)가 복사를 건너뜀.
   - 로컬 `cd midas && npm run build` 후 CLI 배포(`vercel --prod`) 또는 정적 에셋 포함 방식을 확정할 것.

---

## 다음 AI가 먼저 읽을 요약 · 2026-12-09 (midas-map.png 전면 재구축 · 4대 외곽 지대 · Premade_Interior 워프 실내)

- **배경:** 기존 팔각 성벽 마을을 걷어내고 `midas/midas-map.png` 구도에 맞춰 `Minifantasy` 분리 레이어 에셋을 직접 붙여 넣는 **320×432** 지도(`OUTDOOR_H=240` 야외 + `y=248..431` 워프 실내 32방)로 재구축했다(`scripts/build-walled-town.mjs`).
- **4대 외곽 지대 및 중앙 성벽 마을 (`midas-map.png` 비례·심리스 재정비):**
  - 구역 간 경계 `2×2` 디더링 모자이크와 `16×16` 타일 반복 격자 길(`SE_STONE` 등)을 제거하고 곡선 경계 + `renderFeatheredPaths()` 페더드 자연 오솔길로 바꿨으며, `Premade` 수관·절벽을 칼로 자르는 대신 온전한 원형 거대 수관(`AF_FOREST_C` 2종)·폐쇄형 구릉(`FP_AUTUMN`)·개별 보라 나무(`Premade_e-trees`)·끝마감 곡선 강(`NW_RIVER`)만 배치했다.
  - 북서 `바이킹 영지`(`Viking_Village` 바탕 초지 통일·그림자 테두리 제거, 동쪽 곡선 강·목교 둘·`강변 낚시 잔교`, `바이킹 회관`, `낚시꾼의 집`) / 북동 `요정의 심연`(`Fae_Depths` `outerBlackToClear`로 거대 보라 수관 보존, `T_CLEAR` 마커로 어두운 인디고 발광 `호수` `LAKE` 원색 유지) / 남서 `가을빛 구릉`(`Meadow_Of_Seasons` 단색 황금 바탕·`FP_AUTUMN` 폐쇄형 구릉·단풍나무·페더드 모래길) / 남동 `고대 단풍 숲`(`Ancient_Forests` 단색 붉은 바탕·온전한 거대 단풍 수관 군락·페더드 돌길·`무덤 터`·`외곽 소각로`·`나무꾼 집`). `village/outerZones.ts`·`expedition.ts`·`goods.ts`·`rules/wayfinding.ts`·`data/shopHours.json`(9개 상점)도 새 구역·재료에 맞춰 갱신했다.
  - 중앙 `성벽 마을`: `Medieval_City` 사각 석조 성벽(`104×100`칸, 내벽 전체 `HUB_STONE` 통일)과 4대문, 북쪽 중앙 `마을 회관`(`CastlesAndStrongholds`), 동편 `마법사 저택`(`Wizards_Academy` 본관 `28×33` 크롭), 중앙 분수 광장(`심판과 축제 광장` `(152,100)` 및 `place-signposts.mjs`의 광장 안내판 `(152,103)` `r >= 3` 회피)·4분면 정원·`Premade_Exterior_h-roof` 기반 15종 개별 건물로 꽉 채운 29개 건물(중심부 보라 대저택·거대 빨강 쌍첨탑 여관 포함), 남문 밖 `주인공 밭`·`새터 부지` 4곳.
- **워프 실내 시스템 (`Premade_Interior` 32개 방):**
  - `map/map.ts`: `Building.warp`·`warpIn`·`warpOut` 도입. TMX `'초지'` 바닥 레이어 경계를 함께 검사해 32개 방 모두 외곽 여백 누수 없이 실내(`FLOOR`/`DOOR`/`STALL`)를 닫았다(`WIZARD` 아트리움 통로 `[32,40,4,6]`·`[32,30,4,8]` 개방 포함).
  - 이동·길찾기·렌더·UI: `player/actions.ts move()`, `map/path.ts bfs`/`roadPath`, `ui/input.ts autoWalkTick()`, `ui/moveMark.ts canWalkTo()`가 문↔출구 워프 간선을 통과한다. `render/render.ts`·`stage.ts`·`light.ts`는 워프 실내 카메라 고정·바깥 검은 마스크·야간 조명을 처리하고, `map/furniture.ts`·`village/plazaFamily.ts`는 `STALL` 소품과 겹치는 절차 가구를 건너뛰고 침대·책상 위치만 등록했다. `ui/hud.ts`·`townMap.ts`·`scripts/build-paper-map.mjs`는 `OUTDOOR_H`까지만 그리고 실내 좌표는 건물 `door`로 사영했다. `save.ts` 키는 `midas-deungjan-v12`로 올렸다.
- **지형 연계 보완 & 테스트 통과:** `map.ts`에서 분지 밖(`!inBasin`) `STALL` 인접 빈터를 `forestT`에 포함하고, 강이 없는 행으로 `bankT`/`shoreline`이 번지지 않게 `d <= 6`으로 제한했다. `combat/encounters.ts nearMidasMist()`가 실제 `RIVER` 행 거리(`Math.abs(rx - 1 - x) <= 8`)를 보도록 고쳤다. `village/livestock.ts`가 `OUTDOOR_H`·`[5,4]` 크기·반경 65 탐색으로 가축 축사를 모두 배치하게 했다. `scripts/test-gameplay.ts`도 새 구역·워프 출입·`Premade_Interior` 소품 충돌·`v12` 키에 맞춰 갱신했고 `npx tsc -b`, `npx eslint src/game`, `npm test`, `npm run sim -- --days 1 --seeds 412,413 --verify` 모두 통과했다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-09 (북서 채석장·남서 단풍 숲·성 안 바닥 타일 정리)

- **북서 채석장·산악 요새 바닥(`scripts/build-walled-town.mjs`):** `ICY_TILES` 흰 눈 바닥은 산악 요새 동쪽 최상단 절벽 위(`y <= 14`)에만 남기고, 채석장(`x: 0..QUARRY.w`)은 `MS_SOLID` 순수 회색 석조 바닥(`{ x: 256, y: 232, w: 128, h: 24 }`, 눈 절벽 테두리를 뺀 구간)과 `L['흙길']` 광산 길로 채웠으며, 요새 아래 소나무 숲(`y: 15..44`)은 기본 초록 풀밭(`GRASS`) 그대로 뒀다. `snowZones`를 채석장 내부로 좁혀 풀밭 위 `L['흙길']` 테두리를 살렸다.
- **남서 단풍 거석 숲 바닥:** `MOS_GROUND`(`AUTUMN_FLOOR`) 반복 타일 채우기와 경계 덧칠을 제거해 가로 줄무늬를 없애고 `GRASS` + `L['흙길']` 바닥으로 되돌렸다. 그 위 `decor` 층에 `MOS_PROPS` 주황·붉은 가을 풀·낙엽 장식(`y: 236, 256, 292, 312`) 밀도를 높였다(`v <= 0.24`). 기존 거석 원형 성소(`무덤 터`·`외곽 소각로`)와 단풍나무 군락·서쪽 폐허 구조물은 유지했다.
- **성 안 허브·마당·큰길:** 영주 성 앞마당·중앙 광장(옛 분수 테두리 `gid > 360` 유지)·중앙 여관 앞 허브를 `MC_GROUND` 순수 회색 돌바닥(`{ x: 256, y: 192, w: 48, h: 48 }`, 정원 테두리 제외)으로 잇고, 서쪽 공방 거리·장터 마당은 `MC_GROUND` 순수 황토 흙마당(`{ x: 512, y: 104, w: 48, h: 32 }`, 위쪽 흰 테두리 제외)으로 깔았다. 성 안 주요 가로·세로 길(`mainStreet`)은 `FP_TILES` 회색 석판 3×3 오토타일(`{ x: 128, y: 24, w: 24, h: 24 }`, 내부 변형 `{ x: 96..112, y: 8 }`·`{ x: 136, y: 32 }`)로 통일하고, `L['광장과 뜰']`에 얹어 `pavedAt` 이동 보정을 유지했다.
- **검증:** `build-walled-town.mjs --preview` 시각 대조 → `remove-overlapping-trees` → `place-signposts` → `place-shop-hours` → `build-paper-map` → `npm run assets` → `npx tsc -b` → `npx eslint src/game` → `npm test` → `npm run sim -- --days 1 --seeds 412,413 --verify` 모두 통과.

## 다음 AI가 먼저 읽을 요약 · 2026-12-09 (단풍 거석 성소 · 소란 알림과 흔적 · 계절 축제 · 바깥 원정)

- **남서 지대 교체:** `안개 숲 묘지` → `단풍 거석 성소`(생성기 GLOOM 구역). 보라 바닥·죽은 숲을 걷고, Forgotten Plains 풀을 가을빛으로 바꾼 바닥(`recolor`), Ancient Forests 가을 나무를 황금빛·붉은빛으로 칠해 `prop`으로 심었다. `무덤 터`는 거석·선돌 고리 안, `외곽 소각로`는 용광로 그림의 돌 가마. 단풍나무는 통째로 막는 소품이라 TREE 칸이 줄어 시험 기준을 100으로 낮췄다. 생성기에 `북문 초소`(type outpost) 표지를 새로 넣었다.
- **소란 알림:** `village/disturbance.ts`(저장 안 함)에 싸움·도둑질 들킴·장인 폭주를 적고, `ui/disturbanceAlert.ts`가 화면 안이면 그 자리 파문, 밖이면 테두리 파문·화살표를 그린다. 누르면 3초 그 자리를 비춘다(`render.ts focus`). 밤 도둑질·싸움 뒤에는 문 앞·광장에 `crate`(부서진 상자)·`repair`(덧댄 판자) 흔적이 하루~이틀 남는다(`map/traces.ts`).
- **계절 축제:** `village/festival.ts`. 3·6·9·12월 10일 11~16시 광장. 전날 20시 소문 → 11시 개막(마을 사람 출품, 겨울엔 영주가 돌 살 돈 모자란 집에 보온석 하룻밤 값) → 15시 심사(1·2·3등 30·15·8닢, 순위 밖 3닢) → 16시 폐막. 주인공은 영주·장인(심사대) 곁 2칸에서 대화 키로 낸다. 점수는 해시라 사건 난수를 건드리지 않는다. 천막·심사대는 `render/festivalProps.ts`가 축제 시간에만 덧그린다. 저장: `G.festival`.
- **바깥 재료와 원정:** `village/outerZones.ts`(지대 4곳 × 재료 `fortIron`·`ruinStone`·`mapleResin`·`mutantScale`, `village/goods.ts`에 `rare` 표시로 추가. 선물 취향표에서는 뺐다). 주인공은 그 지대 안 빈자리에서 대화 키로 하루 한 번 뒤진다(기력 8, `G.outerGathered`). `village/expedition.ts`: 2~3일마다 07시 헌터 둘·경비병 둘(마을에 둘 남김)이 북문 초소/동쪽 철교에 모여 8~16시 지대에 나가고, 17시 정산(장인이 기다리던 재료 먼저 → 나머지·가죽·고기는 잡화점 재고, 값 절반을 간 집에 나눔). 다친 사람은 잡화점 천을 사 감고 이튿날 의원에 간다(의원 16시 진료가 고친다). 장인 영감(`artisanMood.ts`)은 가죽·고기 대신 그날 떠올린 지대 재료 1개(`rareId`)도 받는다.
- **다음 할 일:** 새 지도 아틀라스는 `npm run deploy:assets`로 올려야 배포 화면에 보인다. 축제 대사는 아직 코드 문자열이다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-09 (괭이질한 흙이 물 준 흙처럼 보이던 것 고치기)

- **신고:** "괭이를 하면 물이 자동으로 줘버린다".
- **확인:** 규칙은 멀쩡했다. 맑은 날 괭이질하면 `farmSoil`이 `TILLED`(1)로 남고, 물뿌리개를 써야 `WATERED`(2)가 된다(헤드리스 브라우저로 실제 게임에서 괭이질해 확인). 비·폭풍 오는 날 괭이질하면 바로 젖은 흙(`rules/farming.ts tillSoilCell`)이 되는 것과, 비 오는 아침에 간 흙이 모두 젖는 것(`rules/cropGrowth.ts`)은 일부러 그렇게 둔 날씨 규칙이라 그대로 뒀다.
- **까닭:** 그림이었다. 간 흙은 어두운 고랑 줄 두 개를 짙게(알파 .56) 그었고, 물 준 흙은 거기에 옅은 어둠만 한 겹 더해서 둘이 거의 같아 보였다.
- **고침(`render/ground.ts drawSoil`):** 간 흙은 마른 흙빛 그대로 두고 밝은 두둑 줄과 옅은 고랑 그림자만 긋는다. 물 준 흙은 칸 전체를 짙게 적시고, 고랑을 더 깊게, 물기 반짝임 두 점을 넣는다. 주인공 밭(HOME_FIELD)과 성안 밭(FIELD)이 같은 함수를 쓴다.
- **검증:** `tsc`·`eslint`·`npm test`. 브라우저에서 간 흙 3칸과 물 준 흙 1칸을 나란히 찍어 바로 갈리는 것을 봤다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-09 (의수상점 상품: 석궁 의수 · 대포 의수 · 크게 그린 진열대 화면)

- **요청:** 의수상점에 대포 의수·석궁 의수를 팔고, 둘 다 원거리 기술로. 사는 화면은 "거대하고 귀중한 걸 산다"는 느낌으로 크게. 끼우는 자리는 사용자가 **왼팔에 덧씌움**으로 정했다(멀쩡한 왼팔 위에 씌우고, 왼팔을 잃었으면 그루터기에 끼운다. 사람 모습이면 누구나 산다).
- **데이터·규칙(`player/limbs.ts`):** `LIMBS` 두 개. 석궁 의수 900닢, `석궁 의수 쏘기` 사거리 5·피해 4~7·명중 92·출혈 1, 매 차례. 대포 의수 1800닢, `대포 의수 발사` 사거리 5·피해 7~11·명중 78·갑옷 무시·밀쳐 냄·기절 30%·`blast`(과녁 둘레 1칸 적도 맞는다), 쏜 뒤 한 라운드 식힘(`reload: 2`, 전투마다 `limbFired`가 기록). 주인공 상태는 `P.limbs`(가진 것)·`P.limb`(끼운 것), 옛 저장은 `save.ts`가 빈 값으로 채운다. 의수는 유물이 아니라 장인이 만든 기계라 빛도 소모도 없다.
- **전투 연결:** `combat/attacks.ts`가 활 다음에 `limbAttacks(swimming())`를 붙인다(뒤틀린 몸·헤엄·식히는 중이면 빈 목록). `combat/combat.ts`는 `atk.blast`면 과녁 둘레 1칸 적을 함께 맞히고, 주인공이 쏘면 `limbFired`. `combat/effects.ts`에 `bolt`(쇠촉 화살)·`cannon`(포구 불꽃 → 쇠공 → 폭발 고리) 모션.
- **사는 화면(`ui/limbShop.ts`):** 화면 전체를 덮는 진열대. 어두운 바탕·스포트라이트·금테 두 줄, 왼쪽 55%에 붉은 천 받침 위로 둥실 뜨는 의수 그림(48×24 절차 그림을 정수배로 크게, 반짝임), 오른쪽에 2배 크기 이름·한 줄 소개·능력치·2배 크기 값·가진 돈, 아래 설명 두 줄, 맨 아래 ◀ ▶ · 큰 사기 버튼 · 나가기. 사기는 두 번 눌러야 한다(`사기` → `정말 산다`). 이미 가진 의수는 `왼팔에 바꿔 끼우기`. 열려 있는 동안 시간이 멈춘다(`panels.ts`·`main.ts`). 들어가는 길: `의수 장인`에게 말 걸기 → `의수 진열대를 본다`(`player/actions.ts`). 사면 인연 +8.
- **팻말:** `data/shopHours.json` 의수상점 안내를 "석궁 의수와 대포 의수를 팝니다"로 바꿨다(`place-shop-hours` 다시 돌리면 tmx 팻말에도 들어간다).
- **검증:** `tsc`·`eslint src/game`·`npm test`(의수상점 사기·돈 모자람·중복 거절·바꿔 끼우기·헤엄 중 금지 테스트 추가)·하루 시뮬레이션 412·413 재현 일치. 재현 스크립트로 대포 둘레 폭발(과녁 8·옆 적 9·먼 적 0)과 식힘(쏜 다음 라운드 숨김, 그다음 라운드 다시 보임)을 확인했다. 브라우저(헤드리스)로 두 진열 화면을 찍어 글자 겹침을 고쳤다.
- **남은 것:** 진열대 화면을 실제 손으로 눌러 보는 확인(◀ ▶·두 번 누르기), 의수를 낀 모습이 걷는 그림에는 아직 안 보인다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (잠자기 화면 멈춤 없애기)

- **까닭:** `player/stamina.ts sleep()`이 아침 6시까지 `stepWorld`(턴당 평균 4~5ms)를 한 프레임 안에서 360번쯤 돌려 화면이 1초 가까이 얼었다.
- **고침:** 새 `player/sleepRun.ts`(`startSleepRun`·`sleepRunTick`·`sleepRunning`). `sleepUntilMorning(done)`은 시작만 하고, `main.ts update()`가 매 프레임 10ms씩 턴을 돌린다. 끝나면 콜백이 `G.sleeping`을 풀고 기력·기록을 처리한다. 자는 동안 `render.ts`가 지도를 어둡게 덮고 '잠든다...'를 띄우며, `ui/input.ts`가 키·누르기·버튼을 막고, `canSleep()`은 거짓이다.
- **측정:** 저녁 8시 잠 → 66프레임, 약 0.9초에 아침 6시. 가장 긴 프레임 48ms: 턴 하나가 무거운 때(20:02 첫 턴 57ms, 21:00·6:00 정각 40ms대)라 나눌 수 없다. 이 정각 턴은 평소 플레이 중에도 같다.
- **남은 것:** 프롤로그 4장 철의 기사 집에서 자는 장면(`prologue/ch4.ts sleepAtKnight`)은 아직 한 번에 돌린다(한 번뿐인 장면이고 뒤 대사가 곧바로 이어져서 그대로 뒀다).
- **검증:** `tsc`·`eslint`·`npm test`·하루 시뮬레이션 412·413 재현 일치. 브라우저 눈 확인은 아직이다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (의수상점 추가 · 갑옷과 기계로 꾸민 실내 · 수염 난 주인)

- **요청:** "약수 온천 왼쪽에 의수상점". 지도에 `약수 온천`이라는 곳은 없어서 이름이 가장 가까운 광장 남서쪽 `약초 온실`의 왼쪽(서쪽)으로 잡았다. 다르면 위치만 옮기면 된다.
- **자리(`scripts/build-walled-town.mjs` placeNew 맨 끝):** `[MCB('의수상점', 3), PLAZA.x - 22, PLAZA_B + 3, 0, true]`. 수레 공방(x94~102)과 약초 온실(x114~125) 사이 11칸 틈에 9×7 건물을 넣으려면 보통 규칙(GAP 3, 둘레 1칸에 이웃 여백 금지)으로는 모자란다. 그래서 `fit()`에 `tight` 인자를 더해 둘레 칸이 이웃 건물 여백(`used`)이어도 되게 했고(빈 땅이어야 하는 건 그대로), 맨 마지막에 놓아 다른 건물 자리를 밀어내지 않는다. 결과: 문 (108,160), 양옆 골목 1칸, 팻말 (105,162). 다른 건물·새터 자리는 그대로다(앞서 온실을 옮겨 보니 주인공 집까지 연쇄로 움직여서 되돌렸다).
- **실내(`map/furniture.ts`):** 새 가구 셋. `F_ARMOR_SUIT`(34, 투구 쓴 갑옷 받침, Castles & Strongholds `castleProps` 4종), `F_GEAR_BENCH`(35, 톱니·도면 작업대, Dwarven Workshop `dwarfProps`), `F_ENGINE`(36, 세로 피스톤 증기 기관, `dwarfEngine`). 세 시트는 `assets.json`에 더했다(`npm run assets` 필요, Vercel에는 `deploy:assets`도). 가게가 좁아 범용 `furnishRoom` 대신 직접 놓는다: 가운데 작업대, 윗벽 양 끝 증기 기관, 벽에 붙은 칸마다 갑옷(11벌). `putFurn`이 문에서 모든 바닥으로 가는 길을 지킨다. `THEME_HOMES`에 넣어 살림집 가구는 깔지 않고, 주인 침상 2칸만 '침대 좌표 보장'이 깐다.
- **주인(`units/people.ts addProstheticMaker()`):** 직업 `의수 장인`, 남자, 46~57세, 가게(`map.ts prostheticH`, `houses` 끝에 붙임)에서 먹고 잔다. 그림은 `render/sprites.ts` OUTFIT(검은 가죽 바지·회색 셔츠·가죽 상의·회색 장갑) + 늘 `FacialHair_LongBeard`, 초상화는 대장장이 풀 + 수염 고정. 일과(`units/schedule.ts`): 7시 기관 불 넣기, 8~12·13~19시 가게 안에서 쇠 손가락·쇠 팔 손보기, 19~21시 여관. 영업시간 `data/shopHours.json` 8~19시(팻말 "아직 진열한 물건은 없습니다"). **상품은 아직 없다**(요청대로. → 2026-12-09에 석궁·대포 의수를 더했다). 옛 저장을 불러오면 `save.ts`가 `prostheticMaker` 표식이 없을 때 주인을 채운다. 길 안내 기능 건물 목록(`rules/wayfinding.ts`)에도 넣었다.
- **주의:** 건물 `B`와 `houses`에 하나가 늘어 신축 집(새터 건축) 번호가 하나씩 밀린다. 새터에 집이 지어진 옛 저장은 그 집 식구의 집 번호가 어긋날 수 있다.
- **검증:** 생성기 전 과정, `tsc`·`eslint`·`npm test`·하루 시뮬레이션 412·413 재현 일치(인구 70). 실내 배치는 재현 스크립트로 확인했고(갑옷 11·기관 2·작업대 1·침상 2), 브라우저 눈 확인은 아직이다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (낫·괭이가 안 먹던 경우 고치기 · 밭일 0.5초)

- **안 먹던 까닭 셋:** (1) 주인공 몫은 집 앞 4×3칸(HOME_FIELD)뿐이라, 그 둘레의 우리 집 몫 성안 밭(FIELD)에 괭이를 대면 "일굴 수 있는 밭을 향해 서야 한다"가 났다. (2) 도구를 들고 밭 칸을 누르면 그 칸 위로 올라서서, 이어 누른 [E]가 누른 칸이 아니라 앞 칸에 갔다. (3) 걸음 직후(앞 걸음이 끝나기 전) 돌·잡초 쪽으로 방향키를 짧게 누르면 걸음 박자 검사에 막혀 바라보는 쪽이 안 바뀌었다. 규칙 자체(버려진 밭 44칸을 옆에서 바라보고 맞는 도구로 E)는 모두 됐다.
- **고침:** `rules/farming.ts ownFarmCell()`(HOME_FIELD + 같은 집 `fieldOwner`의 FIELD)로 일굴 칸을 넓히고, 이웃 밭은 "이웃집 밭이다. 우리 집 밭에서 일하자."라고 알린다. `ui/input.ts tapMap()`은 농사 도구를 들고 내 밭 칸을 누르면 옆 칸에 서서 그 칸을 바라본다. `player/actions.ts move()`는 걸음 박자 검사 전에 바라보는 쪽을 바꾼다.
- **밭일 0.5초:** 새 `player/farmWork.ts`(`FARM_WORK_MS = 500`, `farmBusy()`). `player/farming.ts perform()`이 `applyFarm(..., dry = true)`로 확인만 하고 동작·소리를 시작한다. 0.5초 동안 `canStep()`·`move()`가 막힌다. 끝나면 `farmWorkTick()`(main.ts 매 프레임)이 같은 자리·같은 방향·싸움 아님일 때 진짜로 `applyFarm`한다. 괭이질(돌·그루터기 포함)·낫질(잡초·수확·마른 포기)·물 주기·물 긷기가 대상이고, 씨 뿌리기는 바로 된다. 도구 휘두르는 그림(`render/farmAction.ts`)도 0.5초.
- **확인:** 재현 스크립트로 잔해 44칸 모두 누른 직후엔 그대로이고 0.5초 뒤 걷힘, 밭일 중 걷기 막힘, 우리 집 몫 FIELD(82,185) 괭이질 됨, 이웃 밭 거절 메시지, 걸음 직후 방향 바꾸기를 봤다. `tsc`·`eslint`·`npm test`·하루 시뮬레이션 412·413 재현 일치.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (클릭 이동 녹색·붉은색 표시 · 가죽 공방과 잡화점 자리 바꾸기 · 가로등은 받침 한 칸만 막기)

- **클릭 이동 표시(`ui/moveMark.ts` 새 파일):** 지도를 누르면 누른 칸에 불이 들어온다. 걸어가는 동안은 녹색이 은은하게 깜빡이며 켜져 있고, 갈 수 없으면 붉은색으로 0.6초 깜빡인다. 누를 때만 칠한다(처음엔 마우스를 올린 칸도 칠했으나 요청으로 뺐다). 사람·우물·표지판처럼 밟을 수 없는 칸은 둘레 한 칸에 닿으면 녹색이다(`tapMap`이 옆까지 걷는다). 전투·대화·창이 열려 있으면 그리지 않는다.
- **갈 수 있는지 판정:** 칸마다 길찾기를 돌리면 끊기므로, 플레이어 자리에서 한 번 퍼져 나가 닿는 칸 배열을 적어 둔다(`autoWalkTick`·`map/path.ts canStep`과 같은 규칙: 지나갈 수 있는 칸, 밖에서 잠긴 가게 문 제외, 대각선은 양옆이 열려야 함, 문 아닌 곳으로 실내·실외를 건너뛰지 못함). 실내·실외나 시각(시)이 바뀌거나, 선 칸이 그 지역 밖이거나, 10초가 지나면 다시 센다. 예열 뒤 한 번에 약 8ms(처음 걸음 함수판은 16ms라 배열판으로 바꿨다).
- **연결:** `ui/input.ts` `tapMap()` → `markMove()`, `autoWalkTick()`이 걷기가 끝나면 `moveMark.walking = false`. 그리기는 `render/render.ts` '클릭 이동 표시'.
- **가로등 막힘:** 가로등(12×32, 2×4칸)이 4줄 모두 소품층(STALL)이라 다 막혔다. 생성기 `sprinkle()`이 기둥 달린 가로등을 놓을 때 받침 한 칸(아랫줄에서 그림이 가장 많이 걸친 칸)을 뺀 나머지를 type `walk` 오브젝트(`가로등`)로 적고, `map.ts`가 그 칸의 STALL을 땅으로 되돌린다. 그리기는 소품층 그대로(Y-정렬 전경, `render/overhead.ts`)라 뒤에 서면 가로등에 가려진다. 가로등 16개, 막힌 칸은 각 1칸.
- **가죽 공방 ↔ 잡화점:** 생성기 `plan`에서 두 건물 자리를 맞바꿨다. 잡화점은 서쪽 공방 거리 윗줄(문 124,144), 가죽 공방은 남쪽(문 103,190). 게임이 잡화점 문 기준으로 덧그리는 서부 상점 그림(`wildWestStore`, 10×14칸)도 새 자리에서 길·이웃을 덮지 않는 것을 확인했다.
- **검증:** 생성기 전 과정, `tsc`·`eslint`·`npm test`·하루 시뮬레이션 412·413 재현 일치(인구 69, 굶주림 0, 평균 7.0ms). 브라우저에서 표시를 눈으로는 아직 확인하지 않았다.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (끊김 원인: 성벽 속 우물로 가는 길찾기 실패 반복)

- **증상:** 게임이 자꾸 끊긴다. 하루 시뮬레이션(412)이 틱당 평균 28.4ms·p99 101ms, 하루 길찾기 3,587회였다. 같은 PC에서 8385ad7은 7.4ms·30ms·1,868회라 기계 차이가 아니었다(앞 요약의 "기계 차이로 보인다"는 틀렸다).
- **원인:** 성벽 마을 재구성(dd09622)에서 남문 밖 밭을 성벽 쪽으로 4칸 올리면서, 밭 기준으로 놓던 `집 앞 우물`(`passS - 4, FIELDS.y0 - 3`)이 남문 문루 그림 안으로 들어갔다. `map.ts homeWell`(오브젝트 한 칸 위)이 사방이 성벽인 칸이 되어, 물 주러 가는 농부(`farmEconomy.ts nearestWell → pathToTile`)가 매 틱 지도 전체를 뒤지다 실패했다(하루 1,803번, 길찾기 시간의 95%). 주인공도 집 앞 우물에 닿을 수 없었다.
- **고침:** 우물을 문루 서쪽 성벽 아래 풀밭 줄(`WELL_AT = [passS - 7, FIELDS.y0 - 2]`, 우물 칸 141,212)로 옮겼다. 생성기가 우물 칸이 구조물·소품·길 위면 멈춘다. 뒤: 길찾기 1,899회, 평균 7.0ms, p99 33ms.
- **실패 뒤 쉬기:** 자기 밭 일(`farmEconomy.ts stepFarmOrLabor` 2번)에서 우물이나 밭 칸으로 가는 길찾기가 실패하면 `workWait = PATH_RETRY_WAIT`(20걸음)만큼 쉬었다 다시 찾는다. 품일·장터·집 가는 길은 실패하면 일을 접거나 다른 길로 돌아가므로 되풀이가 없다. 확인: 우물을 일부러 성벽 속(144,211)에 둔 채 하루 시뮬레이션 → 길찾기 1,849회·평균 8.0ms(고치기 전 같은 조건 3,587회·28.4ms).

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (깨진 가로등·바닥 고치기 · 주인공 집 앞 밭 한 칸 내리기 · 한 칸 골목 넓히기)

- **바닥:** 성 안 돌길을 Medieval City 바닥 그림에서 배수로(밝은 띠)가 없는 민 돌길 조각(`COBBLE {96,208,32,24}`)만 되풀이해 깐다. 예전엔 큰 판에서 칸마다 다른 자리를 떠와 띠·모서리 조각이 섞여 깨져 보였다.
- **가로등:** 소품 칸 굽기(`bake`)가 불투명 화소 10개 미만인 칸을 버려서 가로등 기둥(가는 막대)이 잘려 등만 떠 있었다. 이제 소품(prop)·건물(solid) 층의 얇은 조각은 버리지 않고 장식(decor, 지나갈 수 있음) 층으로 옮긴다. 또 벽에 거는 등(높이 24px 미만에 노란 불빛이 있는 조각, `hasLampLight`)은 기둥이 없어 바닥에 놓으면 깨진 가로등처럼 보이므로 소품 후보에서 뺐다. 처음엔 불빛 기준(초록 > 180)이 실제 불빛 255,167,0을 놓쳐 벽걸이 등이 남았기에 초록 140~190·파랑 < 40으로 좁혔다(노란 꽃 화분은 다시 쓴다). 벽걸이 등에서 떨어진 받침 팔(8×8 이하 조각)도 뺀다. 중세 소품 25가지. 이제 가로등은 모두 12×32 기둥째 놓인다.
- **주인공 집 앞 밭:** `field(w, h, top)`의 `top`만큼 밭 윗줄을 풀로 비운다. 주인공 움막 앞 `성안 밭`은 `top = 1`이라 문 앞 길과 밭 사이에 풀 한 줄이 생겼다(`homePlot`이 84,185로 한 칸 내려감).
- **한 칸 골목:** 골목을 두 칸으로 넓힐 때 오른쪽·아래로만 넓혀서, 그쪽이 건물 여백이나 은신처 묵은 밭 예약칸(occ 3)에 막힌 곳(움막 문 앞 길 등)은 한 줄로 남았다. 넓히기 뒤에 한 번 더 돌며, 아직 한 칸인 골목을 왼쪽·위(또는 반대쪽)로 한 칸 넓힌다. 건물 여백과 예약칸 가장자리는 써도 되고 밭 칸은 피한다.
- **딸려 온 조각:** 그림 건물(`artBuilding`)은 `mainPart()`로 원본 사각 범위 안에서 본체와 이어지지 않은 작은 조각(가장 큰 덩어리의 15% 미만)을 지우고 찍는다(보라 지붕 집 옆에 떠 있던 돌 조각). 옛 광장·장터를 통째로 옮길 때 사각형 귀퉁이에 잘린 채 딸려 온 옛 흙길(뜰 바닥 밖)도 지운다(장터 아래 귀퉁이 뜯긴 흙바닥).
- **검증:** 생성기부터 `npm run assets`까지 전 과정, `tsc`·`eslint`·`npm test`(통과)·하루 시뮬레이션 412·413 재현 일치(시작 인구 69, 굶주림 0).
- **남은 일:** 아틀라스가 바뀌었으니 배포 전에 `npm run deploy:assets`. 브라우저에서 가로등·돌길을 눈으로 확인.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (성 안 중세 양식 통일 · 호수 제거와 강가 낚시 잔교 · 성 밖 위험 지대 재구성)

- **무엇을 왜:** 최종 구상도 요청대로 320×240 성벽 마을을 다듬었다. 성 안은 한 양식으로 통일했고, 호수 대신 동쪽 강을 성벽에 붙여 낚시터로 삼았으며, 철길·밭·성 밖 지대를 다시 배치했다. 성 안 배치·허브·산울타리·저장 키(v11, v6~v10 차단)는 앞 작업 그대로다.
- **성 안(`scripts/build-walled-town.mjs`):** 바이킹·서부(Wild West)·현대(Modern Town) 그림 건물을 모두 Medieval City 2층 반목조 연립주택(`MCB(name, k)`)으로 바꿨다. 서부 흙먼지·현대 아스팔트 바닥과 그 소품도 걷고 중세 돌길·중세 소품만 쓴다. 건물 이름·`houses` 순서·46채 문 앞 ROAD·축사 7×6 자리는 그대로다. 구역 이름은 `바이킹 구역`→`북서 구역`, `현대 구역`→`북동 구역`, `서부 구역`→`서쪽 공방 거리`(`map.ts townArea`도 새 이름으로 찾는다).
- **은신처 묵은 밭 여백:** 나무꾼 집(은신처) 그림이 바뀌자 게임이 문 기준 (5,3)·(12,8)에 까는 버려진 밭이 교역소 문 앞 골목을 막았다. 생성기 `fit()`에 `fallow`를 두어 나무꾼 집 문 오른쪽 아래 15×12칸을 비워 둔다.
- **호수 제거:** 북서 호수·폭포·성소·단풍 숲을 걷었다. `map.ts`는 `호수` 오브젝트가 없으면 호수 칸 없이 지나가고, `lakeLife.ts`(`spawnLakeLife`)·`lakeTiles.ts`는 호수 칸이 없으면 아무것도 만들지 않는다. 호수 생물 시험(45번)은 호수가 없을 때 "생물이 하나도 안 생기고 헤엄 처리도 오류 없이 지나감"을 본다.
- **강과 낚시:** 강 서쪽 기슭을 동쪽 성벽에서 18칸(철길·기차역 너비)까지 당겼다. 나무 부두(Ships & Docks) 낚시 잔교 두 곳(type `pier`: `동문 낚시 잔교`·`기차역 낚시 잔교`)을 놓았다. `map.ts pierT`(잔교 위 강물에 닿은 칸)·`fishingShoreT`(호숫가가 없으면 잔교)를 낚시꾼 일과(`schedule.ts lakeShore`)가 쓴다. `fishingMini.ts`·`input.ts`·`hud.ts`는 강물(RIVER)에도 찌를 던진다. 안내 문구의 "호수"는 "물·강가 잔교"로 바꿨다.
- **철길·밭:** 남문 바로 밖에 밭(2줄), 그 아래 지도 남쪽 끝으로 철길이 돈다(서쪽 암벽 터널 → 밭 아래 우회 선로 → 동쪽 성벽과 강 사이 세로 선로 → `동쪽 기차역`(중세 역사 + 승강장) → `동쪽 철교`). 증기 기관차는 남동쪽 선로 위에 있다.
- **성 밖 지대:** 북서 `북쪽 채석장`(Forgotten Plains 돌바닥, Mountain Stronghold 벼랑 면 바위 턱 세 단과 경사로, 광차 레일, 용광로), 북쪽 `산악 요새`(던전 입구 그대로), 서쪽 `서쪽 폐허`(Forgotten Plains 갈라진 암반, Temples & Shrines 신전, 모형도에서 풀빛을 빼고 오린 돌기둥 폐허, 마른 나무, `map.ts`가 이 구역을 WILD로 읽는다), 남서 `단풍 거석 성소`(Forgotten Plains 풀을 가을빛으로 바꾼 바닥, Ancient Forests 가을 나무를 황금빛·붉은빛으로 칠해 심은 단풍 숲, 묘지를 둘러싼 거석·선돌 고리, 용광로 그림의 돌 가마. 묘지·소각로 동선 그대로), 강 건너 `변이 지대`·망루. 승강장 길 둘레(x 147~204)는 시험터(TX·TY)라 숲을 심지 않는다.
- **종이 지도(`ui/townMap.ts`):** 남의 `~의 집` 이름은 모두 숨긴다(현자의 집은 남김). `경비 초소`·`약초 온실`은 여백 12px에 더 먼 후보 자리까지 본다(`WIDE_GAP`). 성 밖 지대 이름은 성벽 사각형(문 있는 구역 + 6칸) 안의 후보 자리를 버리고, 남는 자리가 없으면 적지 않는다.
- **시험:** 34번은 잔교에서 낚시한다(잔교 2곳·호수 없음 확인). 55번 성 밖 지대 도달 목록을 새 이름(채석장·서쪽 폐허·동쪽 기차역 추가)으로 바꿨다. 나무 밑동 충돌 칸 기준은 숲이 줄어 250 → 200.
- **검증:** 생성기 → `remove-overlapping-trees` → `place-signposts` → `place-shop-hours` → `build-paper-map` → `npm run assets`, `npx tsc -b`, `npx eslint src/game`, `npm test`, `npm run sim -- --days 1 --seeds 412,413 --verify`(재현 일치, 굶주림 0, 시작 인구 69) 통과. 30일(412): 시작 69 → 인구 53(최저 53), 굶주림 최고 8명(29일), 끝날 때 7명, meanMs 25.6·일별 p99 최고 104ms. 앞 작업 기록(인구 54, meanMs 4.06·p99 17.8)과 인구는 비슷하지만 시간은 이 PC의 하루 시험(meanMs 31~33)도 같이 높아 기계 차이로 보인다. 같은 PC에서 8385ad7과 나란히 재 보지는 않았다.
- **남은 일:** 영주 저택은 요청의 "북동쪽 단차 위"가 아니라 지금처럼 북쪽 가운데(광장 바로 위)에 두었다(허브·산울타리 설계가 이 자리를 전제로 한다). 채석장 기중기는 맞는 Minifantasy 그림이 없어 넣지 않았다. 강에서 물고기를 낚는 것은 세계관 19번(정제 안 된 강물이 상처에 닿으면 터진다)과 어긋날 수 있어 설정 확인이 필요하다. 새 그림(Ships & Docks 부두, Crafting 용광로, Forgotten Plains 모형도)이 아틀라스에 들어갔으니 main에 합치기 전에 `npm run deploy:assets`. 브라우저에서 잔교·채석장·폐허 그림과 종이 지도 이름표를 눈으로 확인.

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (주민 동선을 광장·여관 허브로 모으기)

- **무엇을 왜:** 성 안 주민들이 구역 사이 빈 풀밭이나 성벽 안쪽 둘레를 질러 다녀서, 광장과 중앙 여관에 사람이 잘 모이지 않았다.
- **지도(`scripts/build-walled-town.mjs`):** 구역 경계 아홉 곳에 산울타리(`hedge()`, `울타리·우물·장터` 레이어, occ 5)를 쳤다. 서부↔중세 서편, 남문 길↔중세 동편, 장터 동쪽↔중세 동편, 바이킹·영주 성 앞뜰·서부 윗줄·현대·장터 동쪽↔큰길이다. 울타리는 성벽 그림(`forceSolid`)까지 닿아 1칸 틈도 남기지 않는다. 대신 여관 앞마당에서 남쪽 가로길로 내려가는 길(x 228)과 광장 동쪽에서 현대 구역으로 올라가는 길(x 233)을 새로 깔았다. 이제 다른 구역 사이를 오가는 길은 모두 광장이나 여관 앞마당을 지난다. 성문 길(큰길·남문 길)은 원래부터 허브를 지나는 곧은길이라 그대로 두었다. 모든 문 앞 칸은 여전히 ROAD이고, 축사 7×6 자리도 그대로다.
- **길찾기(`map/path.ts roadPath`):** 일과 이동(`schedule.ts retarget`, `farmEconomy.ts pathToTile`·`stepTowardHouseDoor`)은 Dial 버킷 큐로 길·뜰·실내 1, 풀밭(SOIL·WILD) 3을 매긴다. 탐색 한도(`pathSearches`)와 경로 캐시 구조는 그대로다. 비상 대피(`escapeStep`)와 적 추격(`foePass`)은 예전처럼 `bfs`를 써서 바로 반응한다.
- **일과(`village/households.ts`, `units/leisure.ts`):**
  - 방앗간 집과 사냥·재봉 집의 거주 건물을 맞바꿨다(둘 다 축사가 있는 건물). 이제 방앗간 주인은 중세 동편에서 서편 방앗간으로, 재봉사는 중세 서편에서 북동 직물점으로 출퇴근하며 허브를 지난다. 다른 가구는 이미 광장 건너편으로 출퇴근하고 있어서 손대지 않았다. `houses` 건물 순서도 그대로다.
  - 쉬는 시간 후보에 `square`를 넣었다(광장·여관 앞마당, `map.ts squareT`, `KEY_ICON` CHAT). 장터 수다는 기본값을 10에서 14로 올렸다. 여관 안(`tavern`) 점수는 그대로 두었다. 올려 보니 30일 시험(시드 412)에서 여관 울분 난동이 50건에서 101건으로, 뒤틀림이 19건에서 27건으로 늘고 인구가 64명에서 58명으로 줄었다. 여관 앞마당은 `square`가 맡는다. 흔들림은 여전히 `hash01`이고, `n.pastime` 칸 고정도 그대로다.
- **검사:** 하루 재현 일치(412·413), 30일 시뮬레이션, `npm test`를 통과했다.

---

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (성 안 배치 정리 + 종이 지도 이름표)

- **무엇을 왜:** 외곽 지형·성벽·네 성문은 그대로 두고 성 안 배치만 고쳤다. 여관이 동쪽 성벽 끝에 떨어져 있었고, 서부 구역 건물이 1~2칸 간격으로 일렬로 붙어 있었으며, 종이 지도에서 구역 이름과 살림집 이름표가 겹쳤다.
- **생성기(`scripts/build-walled-town.mjs`):**
  - `중앙 여관`은 옛 지도처럼 광장 바로 아래(207,167, 문 217,180)에 놓는다. 옮겨 온 광장 덩어리 안에 여관 자리와 앞마당 뜰이 남아 있어서, 광장 ─ 여관 앞마당 ─ 남문 길이 한 허브로 이어진다. 동·서 큰길은 광장을 가로지르고, 북문 길은 큰길로 곧장 내려와 광장 서쪽 어귀에서 만난다. 여관 문은 광장 뜰 위라 `alley()`가 건너뛴다.
  - `fit()`에 `GAP = 3`: 건물·축사 터·새터는 서로 3칸 이상 떨어진다(마법사 저택만 영주 성에 붙도록 1칸).
  - 서부 윗줄은 넷(대장간·교역소·가죽 공방·수레 공방)으로 줄이고 4칸 골목, 앞벽을 3칸씩 엇갈렸다. 서쪽 공방은 아랫줄로, 방앗간은 남쪽 가로길 아래로, 씨앗 저장고는 남문 길 서쪽으로 옮겼다. 주인공 집은 오른쪽 축사 터와 문 바로 앞(아래) 성안 밭을 짝으로 둔다(`homePlot` 140,205).
  - 옛 건물은 문 표식이 그림 아래로 1~2칸 떨어져 있어 실제 문(map.ts `room()`이 올린 칸) 앞이 풀밭(SOIL)이던 27채가 있었다. 골목을 다 낸 뒤 그 사이 칸을 길로 깔아 46채 모두 문 앞 칸이 ROAD다.
  - 배치 확인: `PLACES=1 node scripts/build-walled-town.mjs`가 건물마다 놓은 자리·크기·문을 찍는다.
- **종이 지도(`ui/townMap.ts`, `style.css`):** 남의 살림집(`<직업>의 집`)은 숨기고 공공 건물·가게·광장·여관·우리 집·부모님 집·출구만 적는다(`mapPlaceLabel`은 그대로, 화면에서 `kind === 'home'`을 뺀다). 구역 이름은 작고 옅게 깔고, 그림이 뜬 뒤 `settle()`이 실제 글자 상자를 재서 건물 이름이 먼저 자리를 잡고 구역 이름은 구역 안 후보 자리(위·가운데·아래·네 귀) 중 겹치지 않는 곳으로 간다. 건물 이름도 겹치면 조금 아래·지붕 위·옆으로 비킨다.
- **검증:** 생성기 → `remove-overlapping-trees` → `place-signposts` → `place-shop-hours` → `build-paper-map` → `npm run assets`, `npx tsc -b`, `npx eslint src/game`, `npm test`, `npm run sim -- --days 1 --seeds 412,413 --verify`(재현 일치, 굶주림 0) 통과. 가축 있는 8가구 모두 7×6 축사가 집 곁(2~9칸)에 선다.
- **남은 일:** 브라우저에서 종이 지도 이름표 배치와 광장 아래 여관 덧그림(Y 정렬)을 눈으로 확인. 지도가 바뀌었으니 main에 합치기 전에 `npm run deploy:assets`. 저장 좌표가 달라졌지만 저장 키(v10)는 올리지 않았다(필요하면 v11로).

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (지도 320×240 압축)

- **무엇을 왜:** 동선이 너무 길어 지도를 416×340에서 320×240으로 줄였다. 성은 168×160칸(옛 192×176의 약 88%×91%)이다. 46채·새터 8곳·성안 밭 둘을 GAP 3칸을 지키며 다 넣을 수 있는 가장 작은 크기라 요청(각 변 20~25%)보다 덜 줄었다. 크기는 생성기의 `TW`·`TH`·`WL`·`SOUTH_GAP` 환경 변수로 바꿔 볼 수 있다.
- **성 안:** 다섯 구역과 광장+여관 허브는 그대로다. 영주 성과 마법사 저택 사이에 산울타리를 하나 더 둬서, 성 안 7개 구역의 모든 쌍(21쌍)이 광장 둘레(4칸 어귀 포함)를 지나야 오간다. 주인공 밭은 집 문 바로 앞 가로길 건너(문에서 5칸)에 있다(`fit`은 밭이 길 옆에 붙는 것을 허용한다).
- **성 밖:** 민가 0채. 북서 `단풍 숲 호숫가`, 북쪽 `산악 요새`(type dungeon 입구), 서·남서 `서쪽 사막`·`단풍 거석 성소`, 동쪽 `미다스 강변`·`변이 지대`, 남문 밖 `남문 밖 밭`·철길·`동쪽 기차역`. 묘지 안쪽 울타리 문 칸의 그림은 decor로 옮겨 `무덤 터`까지 걸어 들어간다.
- **종이 지도:** `ui/townMap.ts`에서 낚시꾼의 집 이름은 숨기고(팻말에는 남음) 마법사 저택 이름은 적는다. 문이 있는 성 안 구역 이름은 적지 않는다. 이름표끼리 4px씩 띄운다(`LABEL_GAP`).
- **저장:** 키 `midas-deungjan-v11`. v6~v10은 불러오지 않는다.
- **시험:** 북서 구석(0~46칸)이 호수가 되어, `test-gameplay.ts`의 자리만 필요한 시험(시신·목격·결투)은 `TX = 153, TY = 0` 기준으로 옮겼다. 수면 부족 시험은 광장에서 한다. 성 밖 지대 도달 시험의 이름을 새 지대로 바꿨다.
- **시뮬레이션(30일):** 412 → 인구 54(v10 지도 같은 코드 64), 413 → 54(v10 55), 414 → 75(v10 70). 시드마다 엇갈려 지도 탓의 감소로 보기 어렵다. 412의 차이는 새 식구 정착이 적어서다(새터 공사 2채 vs 7채, 무작위 도착 수). meanMs 4.06·p99 17.8ms(v10 7.93·64.7ms).

## 다음 AI가 먼저 읽을 요약 · 2026-12-08 (성벽 마을 지도 + 마법사 가족)

- **무엇을 왜:** 구상도대로 지도를 성벽 마을(416×340칸)로 새로 지었다. 집은 모두 성벽 안, 밭은 남문 밖, 철길은 성벽 밖으로만 지난다. 큰길은 네 성문에서 가운데 십자 분수 광장(`심판과 축제 광장`)으로 모인다.
- **생성기:** `midas/scripts/build-walled-town.mjs`(Node 전용, pngjs). 옛 지도(b7ab70c)의 건물 묶음·광장·장터·승강장을 그대로 옮기고, Minifantasy 그림(성곽·바이킹·서부·현대·중세·마법사 학원·성채·산악 요새·사막·네크로폴리스·Fae·Gloom·기차 등)을 지도 크기 캔버스에 칠한 뒤 8×8로 잘라 아틀라스 넷(`Minifantasy-as/_midas_map/{ground,decor,prop,solid}.png`, tmx 타일셋 `성곽마을 지형·장식·소품·구조물`)을 만든다. 그 뒤 `remove-overlapping-trees` → `place-signposts` → `place-shop-hours` → `build-paper-map` → `npm run assets`를 돌린다. 지도를 바꾸면 main에 합치기 전에 `npm run deploy:assets`.
- **구역:** 북쪽 가운데 영주 저택(`마을 회관`, 뜰에 `영주 저택 지하 계단` type stairs)·바로 오른쪽 마법사 저택, 북서 바이킹, 학교 언덕, 북동 현대 구역, 서쪽 서부 구역, 광장 바로 아래 중앙 여관, 광장 동쪽(장터·학교), 남쪽 중세 구역 동·서편(축사 자리 포함), 새터 부지 8곳(type lot).
- **코드:** `map/map.ts`가 호수(`호수` 오브젝트가 놓인 물 덩어리)와 강, `동쪽 철교`·`외곽 소각로`·`무덤 터`·새터 부지를 지도에서 읽는다. 실내는 문 줄보다 위만 잡는다. 마법사 가족은 `units/people.ts addWizardFamily()`, 일과는 `units/schedule.ts`. 프롤로그 1·2장 자리는 `ch1.ts openSpot()`으로 찾는다. 저장 키는 `midas-deungjan-v10`(v6~v9는 불러오지 않는다).
- **남은 일:** 주민이 꼭 광장을 지나게 강제하지는 않았다(길만 광장으로 모았다). 성 밖 지대에 탐험 사건이 없다. 브라우저에서 잡화점·여관 덧그림 위치와 큰 그림 건물의 Y 정렬을 눈으로 확인해야 한다.

## (대체됨) 2026-12-07 생활권 테두리 밭 확장 + 바깥 탐험 구역 세 곳 — 성벽 마을로 바뀌며 걷어냈다

- **무엇을 왜:** 마을을 남쪽 중앙에 모은 뒤 비어 있던 바깥에 농사 주다운 밭과, 나중에 탐험(던전) 사건을 붙일 지형 세 곳을 깔았다. 지금은 지형과 이름만 있고 탐험 규칙(적 배치·보상·사건)은 없다.
- **스크립트:** `midas/scripts/build-outskirts.mjs`(Node 전용, 한 번만 돈다. 타일셋 `동굴`이 있으면 멈춘다). 다시 깔려면 tmx를 되돌린 뒤 돌린다. 축사 터 8곳과 나무꾼 집 묵은 밭 자리는 `midas/scripts/village-reserves.mjs` 한 곳에 적었고, 이 스크립트와 `place-signposts.mjs`가 함께 피한다.
  - 밭: 생활권 테두리에 8×5 밭 77덩어리(3,080칸)를 깔았다. 밭이 659칸에서 3,739칸이 됐다. 광장에서 걸어서 닿는 덩어리만 남겼다. `homePlot`(119,135)·`pillarField`(119,128)·버려진 밭(186~197, 184~192)은 그대로다.
  - `지하 균전 동굴`(북쪽): 북쪽 학교길 → 아랫단 언덕 돌계단 → 윗단 바위 절벽의 동굴 입구(98,28~30) → 방 다섯 개. 네 방이 한 바퀴 돌고(지름길), 동쪽 방은 막다른 곳이다.
  - `갈라진 황무지 폐허`(서쪽~남서쪽): 갈라진 땅, 부서진 돌기둥 줄, 무너진 옛 초소(27~39, 207~216). 소각로 앞마당에서 서쪽 길(x 9~10)을 따라 내려와 닿는다.
  - `안개 습지 유적`(북동쪽 강가): 늪 풀밭, 물웅덩이 넷, 옛 돌바닥 광장과 돌기둥. 승강장 동쪽 길에서 북쪽 늪길로 닿는다.
  - 새 지형 칸의 숲 네 레이어·그림자와 `충돌` 밑동은 나무째 지웠다. 바위·절벽·물웅덩이는 `충돌`에 새로 막는 칸을 적었다.
  - 입구는 `장소와 출입구`에 type `dungeon` 점으로, 구역은 `마을 구역` 맨 앞에 같은 이름으로 넣었다(겹치는 큰 구역보다 먼저 찾히게).
- **코드:** `rules/wayfinding.ts`의 `LANDMARK_KINDS`에 `dungeon`을, `SIGN_DEST`에 세 곳 이름을 더했다(길 묻기·팻말). `scripts/build-paper-map.mjs`가 바위·동굴 바닥·언덕·갈라진 땅·늪·물웅덩이를 따로 칠한다.
- **테스트:** 55번에 세 입구와 가장 안쪽 자리까지 광장에서 닿는지, 동굴 지름길이 있는지 검사를 더했다. 4번 의원 초상화 검사는 지도 때문에 시작 난수가 달라지자 학자 그림이 뽑혀 실패했다. 의원 풀은 원래 의원·학자 그림이므로 "늙은이 그림이 아닌가"를 보도록 고쳤다. `npx tsc -b`, `npx eslint src/game`, `npm test`, `npm run sim -- --days 1 --seeds 412,413 --verify`(재현 일치, 굶주림 0)가 통과했다.
- **남은 일:** 탐험 구역에 적·보상·사건 붙이기. 동굴 바닥과 늪 물가가 `forestT`(나무 곁 땅)에 들어가 들짐승이 거기서도 나올 수 있다. 브라우저에서 절벽·동굴 입구·돌기둥 겹침(Y 정렬)을 눈으로 확인해야 한다.

## (대체됨) 2026-12-07 마을 건물 45채 남쪽 중앙 생활권 압축 재배치 — 성벽 마을로 바뀌며 걷어냈다

- **무엇을 왜:** 지도 외곽에 흩어져 있던 건물을 남쪽 중앙 생활권(x 64~247 × y 64~215, 지도 304×252의 약 40%)으로 모아 걷는 거리를 줄였다. 광장·중앙 여관·주인공 집은 그대로 두고 나머지 43채를 옮겼다.
- **재배치 스크립트:** `midas/scripts/compact-village.mjs`(Node 전용). 건물 지붕·벽 타일과 붙은 소품 묶음, 문 객체(주인공 집은 우물 객체도)를 1:1로 함께 옮긴다. 큰 건물부터 광장 중심(148,122)에 가까운 빈 자리를 찾고, 건물 사이에 3칸 이상 골목을 둔다. 가축을 기르는 집 8채 옆에는 7×6 축사 터를, 나무꾼 집(은신처) 옆에는 버려진 밭 자리를 비워 둔다. 무덤(12,21)·화장터(11,25)·마당(11,26)은 건드리지 않는다. 비운 옛 터는 흙으로 지우고(나무·충돌 제거), 문 앞 칸은 흙길로 두며 모든 골목을 광장에 2칸 길로 잇는다. 다시 돌리면 이미 옮긴 지도를 또 옮기므로, 한 번 더 돌릴 때는 원본 tmx로 되돌린 뒤 돌린다.
- **후처리 스크립트:** `remove-overlapping-trees.mjs`·`place-signposts.mjs`·`place-shop-hours.mjs`가 지도 크기를 `W=304,H=216` 고정값 대신 tmx 머리에서 읽는다. `place-shop-hours.mjs`는 문 주변에 빈 풀밭이 없으면 최대 12칸까지 넓혀 찾는다.
- **코드:** `render/render.ts`의 잡화점(Wild West 외형)·중앙 여관 덧그림을 고정 좌표가 아니라 각 문 좌표 기준으로 그린다. `prologue/ch1.ts`의 `ALLEY`는 씨앗 저장고와 교역소 사이 3칸 골목 (110,172)으로 옮겼다. 저장 키는 `midas-deungjan-v8`이고 좌표가 달라진 v7 저장은 읽지 않는다.
- **테스트:** 55번에 광장에서 45채 모든 문 앞 칸까지 BFS로 닿는지 보는 검사를 더했다. 22번은 다친 농부가 다친 말을 먼저 하므로 몸이 성한 농부를 화자로 고른다. `npm test`, `npx tsc -b`, `npx eslint src/game`, `npm run sim -- --days 1 --seeds 412,413 --verify`(재현 일치, 굶주림 0)가 통과했다.
- **남은 일:** 마을 구역 이름(서쪽·호숫가 등)과 건물 이름은 옛 자리를 따른 그대로다. 6장 은신처 이야기의 "분지 가장자리"는 나무꾼 집이 마을 안으로 들어와 맞지 않으니 글을 고쳐야 한다. 생활권 밖의 옛 흙길은 빈 터로 가는 길로 남겨 두었다. 브라우저에서 골목·축사·간판 모습을 눈으로 확인해야 한다.

## 이전 요약 · 2026-12-07 (실내 고형 가구 충돌 + 기다리기 꾹 누르기 + 말풍선 꼬리)

- **실내 고형 가구 충돌 + NPC 갇힘 방지 + 45채 전 건물 길찾기 보장** (무엇을 왜: 실내 탁자·작업대·궤짝 위를 그냥 밟고 다니던 현상을 막되 침대·의자·학교 책상·문 통로와 곳간/궤짝 인접 상호작용은 유지):
  - `map/furniture.ts`: `isSolidFurniture(id)` 정의(0·`F_BED`·`F_BIGBED`·`F_COT`·`F_CHAIR`·`F_SOFA`·`F_DESK` 통과 허용, 나머지 27종 장애물 차단), `registerSolidFurniture()`로 `b.door` 및 문 안쪽 1칸 `(door[0], door[1] - 1)` 예외 등록, `putFurn()`에 `reachableOpenSet(b)` 동선/고형 가구 인접 빈 바닥 검증을 추가해 45채 모두에서 침대·곳간·궤짝 접근을 차단하는 배치를 자동 회피.
  - `map/map.ts`: `registerSolidFurniture()` 및 `pass(x, y)` 연결, 열린 바닥 안전 좌표 `firstOpenFloor(b)` 추가, `pillarH.name = '현자의 집'` 변경 시점을 `places` 루프 뒤로 옮겨 `기둥의 집` 중복 방 생성(`bidA` 불일치) 제거.
  - `units/schedule.ts`·`units/people.ts`·`village/economy.ts`·`village/federation.ts`·`village/mystery.ts`·`village/artisanMood.ts`·`village/roadside.ts`·`prologue/ch4.ts`: 실내 목적지·도둑 목표(`adjacentSpotFor`)·초기 스폰·강제 이동이 고형 가구 위를 피하도록 수정.
  - `scripts/test-gameplay.ts`: 55번 시나리오(전 건물 45채 문·안쪽 1칸·침대·장터 계산대·학교 책상·곳간/궤짝 인접 BFS + `move()` 차단) 추가 및 `npm test` · `npm run sim -- --days 7 --seeds 412,413`(`hungry: 0`) 통과.
- **`기다리기` 버튼 꾹 누르기 & 말풍선 꼬리 위치**:
  - `ui/input.ts`: `'wait'` 버튼을 포인터로 200ms 이상 누르고 있으면 70ms 간격으로 `waitButton()`을 연속 호출해 시간이 빠르게 흐르며, 버튼 밖으로 밀거나 떼거나 대화창·전투·정지가 열리면 즉시 멈추도록 구현.
  - `render/render.ts`: `drawBubble`의 `by`를 `uy * S - camY * S - bh - 6`으로 올려 왼쪽 말풍선의 밑쪽 꼬리가 캐릭터 머리 및 `hpBar`(`Y - 5`) 바로 위에 걸치지 않고 얹히도록 수정.

## 이전 요약 · 2026-12-07 (중앙 여관 2층 외형 교체 + 농부 외형 다양화 + UI 클리핑)

- **중앙 여관 2층 대형 건물 교체**:
  - `assets.json`·`scripts/copy-assets.mjs`: `Minifantasy Medieval City` 외벽·지붕·쌍첨탑·창문·등불·벤치 레이어를 합성한 `world/central_inn.png`(`176×128`)를 생성(`SHEET.centralInn`).
  - `render/render.ts`·`render/stage.ts`: 야외에서 `중앙 여관`(`innH`, `147.5..169.5 × 115..131`) 위에 `SHEET.centralInn`을 Y-정렬(`baseY = 130`)로 그리고 기존 박스형 TMX 지붕 타일(`skipBid = innH.id`)은 숨기며, 실내 진입 시에는 기존 `19×12` 내부 홀과 가구가 그대로 보이도록 유지.
- **농부·농사 품꾼 외형 다양화**:
  - `render/sprites.ts`: `farmerOutfitOf()` 및 `layersOf()`/`SpriteSubject.gender` 확장을 통해 `농부`와 `농사 품꾼`마다 ID·성별 기준으로 A Myriad of NPCs `Generic_NPCs`의 셔츠·블라우스·조끼(`Doublet`)·재킷·바지·신발·작업 장갑·밀짚모자(`RangerHat`)·카우보이모자·비니·반다나·맨머리 및 머리색(`blonde` 포함)/머리 스타일/수염(여성 제외) 조합이 서로 다르게 생성되도록 수정(`test-gameplay.ts` 54번 시나리오 검증).
- **UI 텍스트 삐져나옴 수정**:
  - `ui/text.ts`: `clipRect(x, y, w, h, fn)` 추가, `wrap()` 최소 폭·빈 줄 방어, `clip()` 음수/0 폭 방어.
  - `ui/widgets.ts`: `ButtonOpts.maxW` 추가 및 `button()` 내부 텍스트 `clip` + `clipRect` 적용.
  - `ui/choice.ts`·`ui/hud.ts`·`ui/panels.ts`·`ui/bagPanel.ts`·`ui/storePanel.ts`·`ui/recordPanel.ts`: 화자명·본문·선택지 최대 폭, `pillText` 화면 좌우 경계 클램프·클립, 날짜 패널 배부름(`drawFull`)·기력(`drawStamina`) 2단 세로 배치 및 사건 기록(`drawToast`) 미니맵 왼쪽 맨 위 배치, 선택 카드(버튼 `'정보'`/`'사정'`)·그리무아르 탭·상세 설명·소지품 헤더 `clip`/`clipRect` 적용.
  - `render/render.ts`: 캐릭터 감정 말풍선(`drawBubble`)을 캐릭터 오른쪽에서 왼쪽으로 이동(꼬리 좌우 반전)하고 상태 꼬리표(`b.tag`)도 왼쪽 우선 배치.
- **나무·건물 충돌 및 Y-정렬 전경 가림 수정**:
  - `map/map.ts`: 잊힌 평원 나무 줄기 `(20, 3)` 및 숲과 꽃밭 큰/중간 나무 하단 밑동 `(9..10, 23)`·`(23..24, 23)`을 `TRUNK_IDS`에 추가해 누락된 나무 줄기 통과를 막고, `structBid`로 건물 외형·지붕 타일과 건물 ID를 연결.
  - `render/overhead.ts`·`render/stage.ts`·`render/render.ts`·`render/light.ts`: TMX `나무와 들꽃`·`숲 뒤줄`·`숲 가운데줄`·`숲 앞줄`의 우듬지/나무 및 `건물과 풍차`·`울타리·우물·장터` 타일을 `baseY` 기준 Y-정렬 전경으로 분리(`drawOverhead`)하고, `wildWestStore`·`farmBarn`·`buildersBuilding`·가구/비석·유닛·야간 색조(`overheadTintOf`) 깊이를 통일(실내 진입 시 `structBid === inside` 지붕 숨김).

## 이전 요약 · 2026-12-07 (상점 UI 통일 + 길 위 조우)

- **모든 상점·거래를 아이템 아이콘 격자 + 클릭 설명 UI로 통합 · Antigravity · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. [storePanel.ts](../src/game/ui/storePanel.ts) `openCatalogStore()`·`openStore()`·`openWholesaleStore()`를 양피지 **아이콘 격자(2줄 × 12칸) + 클릭 시 하단 상세 설명·시세·재고 출력 + `[1개]/[×5]/[최대·전부]` 실행 버튼** UI로 개편해 오클릭 없이 모든 품목 아이콘과 설명을 보고 거래할 수 있게 함.
    2. [pixelIcons.ts](../src/game/ui/pixelIcons.ts)에 `woodenLock`·`ironLock`·`chicken`·`sheep`·`cow`·`rareSeedBundle` 8×8 도트 아이콘을 추가하고 [bagPanel.ts](../src/game/ui/bagPanel.ts) `describeItem()`을 공용화함.
    3. [npcStores.ts](../src/game/village/npcStores.ts)·[actions.ts](../src/game/player/actions.ts)·[storage.ts](../src/game/village/storage.ts)·[roadside.ts](../src/game/village/roadside.ts)로 장터 상인(`사기`·`팔기`·`가축`), 무역주 상단(도매 묶음·사냥활·유물·특가), 낚시꾼, 제빵사·여관 주인·조리사(음식·납품), 대장장이·재봉사(자물쇠·따개·납품), 숲 사냥꾼, 외지 행상인 도매를 모두 텍스트 선택지 대신 아이콘 상점 창으로 통합하고 [test-gameplay.ts](../scripts/test-gameplay.ts) 52번 테스트로 검증함.

- **상황 선택형 길 위 조우 3종 · 뒤틀린 식구 야간 배식 일과(방식 A) · Antigravity · 2026-12-07 · 커밋됨 (`d0f7c50`) · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **마을 위기·강가 연동 로드사이드 조우**: [encounters.ts](../src/game/combat/encounters.ts) `maybeEncounter()`·`stepRoadGuardProximity()`와 [awareness.ts](../src/game/units/awareness.ts)를 확장해 공통 24시간(1,440분) 쿨타임(`G.lastRoadEncounterMins`)·연속 중복 금지(`G.lastRoadEncounterKind`)·턴당 2.5%(위기 시 4%) 상한으로 진행 방향 8~12칸 앞 나무·바위 뒤편에 위기(`bandit`·`bear`) 및 강가 안개 뒤틀린 자(반경 25칸 내 기존 배회 개체 유도 우선, 없을 시 사연 `Foe.life` 부여 생성)를 배치하며, 6~7칸 이내 접근 시 전투 전 선제 선택창(`숨기`/`먹이 던지기`/`맞서기`)과 [pacify.ts](../src/game/combat/pacify.ts) 옛 이름 부르기(`isNamedTwistedEnemy`)를 연결함.
    2. **길 위 외지인(행상인 수레 · 다친 사냥꾼/여행자)**: [events.ts](../src/game/village/events.ts) 08:00(`!P.gone`) `maybeMorningRoadVisitor()`로 하루 1회 35% 확률·최대 1팀(`G.lastRoadVisitorDay`)만 배치하고, [roadside.ts](../src/game/village/roadside.ts) `spawnRoadVisitor()`·`openRoadVisitorMenu()`·[storePanel.ts](../src/game/ui/storePanel.ts) `openWholesaleStore()`·[trade.ts](../src/game/rules/trade.ts)로 서쪽 큰길·강변길의 바퀴 부러진 행상인(기력 10 수리 → 30% 할인 도매 상점·계절 외 씨앗 묶음)과 숲/황무지의 다친 사냥꾼/여행자(응급처치 또는 `follow` 의원·여관 부축 호송 → 사례금 닢·헌터 인연·단서, 해 질 녘 퇴장)를 구현함(마을 주민 워프 없음).
    3. **야간 비밀 목격 · 뒤틀린 식구 배식 일과(방식 A) · 흔적 단서 · 저장 호환**: [roadside.ts](../src/game/village/roadside.ts) `stepNightWitness()`(밤 22~04시 `n.theft`/`n.confront` 시야 7칸 목격)·`resolveTwistedFeedArrival()`·`stepRoadsideWorldEffects()`·`tryDiscoverRoadTrace()`와 [secrets.ts](../src/game/village/secrets.ts) `twistedFeedPlanFor()`·[schedule.ts](../src/game/units/schedule.ts)·[npcAI.ts](../src/game/units/npcAI.ts)·[actions.ts](../src/game/player/actions.ts)·[save.ts](../src/game/save.ts)로 사흘 주기 00~02시 실제 외곽 배식 일과, 잠깐 등장 후 재은신(경비/사냥꾼 낮 사살 방지), 목격 소문/비밀 메뉴 연결, 외곽 흔적 후 낮 둘만 추궁 및 구 세이브 `lastRoadEncounterMins ?? -9999` 호환을 완성함.
    4. **회귀 테스트**: [test-gameplay.ts](../scripts/test-gameplay.ts) 51번 테스트 추가 (`P.gone` 분기에서 시뮬레이션 하루 해시 보존).

- **게임 내 화폐 단위 `냥` → `닢` 일괄 교체 · Antigravity · 2026-12-07 · 커밋됨 (`559ce96`) · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. `midas/src/game/` 플레이어 노출 문자열(UI·대사·상점·금고·경제·미스터리 보상 등), `midas/data/dialogue/*.json`, [CLAUDE.md](../../CLAUDE.md)·[midas/CLAUDE.md](../CLAUDE.md) 화폐 규칙, `midas/scripts/test-gameplay.ts` 단언 문자열에서 화폐 단위 `냥`을 `닢`으로 일괄 교체함(`사냥*`·`그냥`·`고양*`·`겨냥*` 일반 단어와 영어 식별자·과거 `HANDOFF.md` 기록은 보존).
  - 다음에 이어 할 것:
    - 사용자 요청 시 위 변경과 미스터리·호칭 변경을 함께 커밋·푸시한다.

- **등잔주 현자 살해 미스터리 0~4단계 꼬리물기 수사 · 동적 범인 · 3가지 결말 · Antigravity · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. [types.ts](../src/game/core/types.ts)·[state.ts](../src/game/core/state.ts)·[mystery.ts](../src/game/village/mystery.ts)·[initVillage.ts](../src/game/initVillage.ts)·[save.ts](../src/game/save.ts): `G.mystery`(`MysteryState`)를 신설해 새 게임마다 범인 후보(`grudge` 현자 가문 원한 / `ambition` 야망 높고 의리 낮은 관리·상인 / `secret` 비밀 정체) 중 1명을 진범으로 배정하고 동기·흉기 흔적·알리바이 공백·용의자 2~3명·누명 대상을 생성·저장 복원함(구 세이브 호환 포함).
    2. [world.ts](../src/game/world.ts)·[actions.ts](../src/game/player/actions.ts)·[events.ts](../src/game/village/events.ts)·[npcAI.ts](../src/game/units/npcAI.ts)·[schedule.ts](../src/game/units/schedule.ts): 0단계 `pillarH` 근접 이상 징후·경비대장/문 조사 → 1단계 현장 감식(`빛을 반사하지 않는 기이한 칼자국`·`붉은 흙이 섞인 보온석 그을음`) → 2단계 대장간/창고 탐문 + 17:00~21:00 여관(`innH`) 알리바이 압축 → 3단계 광장 누명 시비 또는 23:00~02:00 증거 은닉 동선 목격·단둘 추궁으로 물증(`그림자 단검 조각`/`배후 밀서`) 확보 → 4단계 진범 대면([pacify.ts](../src/game/combat/pacify.ts) `mysteryCombatHook` 비살상 제압·설득 자백 포함) 및 3갈래 결말(`told` 120닢·구금 / `silent` 잿빛 하류 도피·가족 bond+40 / `blackmail` 이웃 주 밀정 `foreignPlotClue` 개방)을 구현함.
    3. [objective.ts](../src/game/ui/objective.ts)·[panels.ts](../src/game/ui/panels.ts)·[test-gameplay.ts](../scripts/test-gameplay.ts): 실시간 `[목표]` ③ 항목에 0~4단계 다음 목적지·시간대 힌트를 연동하고 회귀 테스트 50번을 추가함(`P.gone` 분기에서 시뮬레이션 해시 영향 없음).

- **인게임 인물 호칭 `기둥` → `현자` 통일 · Antigravity · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. 인게임 대사·문서·로그·소문·사연·직업명·건물 표시명에서 인물 호칭 `기둥`/`기둥의 집`/`기둥 가문`을 `현자`/`현자의 집`/`현자 가문`으로 일괄 변경하고 조사(`이/가`·`을/를`·`은/는`)를 맞춤(물리적 구조물인 `장터 기둥`·`나무 기둥`·`묶인 기둥`과 코드 식별자 `pillarH`/`pillarDead`·TMX 원본 키는 유지).
    2. [map.ts](../src/game/map/map.ts)·[wayfinding.ts](../src/game/rules/wayfinding.ts)에서 TMX `기둥의 집` 좌표를 읽어 `현자의 집`으로 표시하도록 연결하고, [save.ts](../src/game/save.ts)에서 구 세이브 `job`/`householdLabel`을 `현자`/`현자 가문`/`현자 일가 빈집`으로 호환 이관함.
    3. [CLAUDE.md](../../CLAUDE.md)와 [midas/CLAUDE.md](../CLAUDE.md)에 용어 규칙 추가.

- **실시간 [목표] 안내 창 개편 · 시작 직후 소식 방문자 · 광장/여관 마을 브리핑 · Antigravity · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **마을 정세 공용 도우미 신설**: [briefing.ts](../src/game/village/briefing.ts)에 `crisisLabel`·`shortageEntries`·`formatShortageSummary`·`neighborDistressCounts`·`recentChronicleLines`·`recentRumorLines`·`villageBriefingText`를 두고, [목표] 대화창·광장 안내판·여관 주인·방문자 이벤트가 같은 요약 로직을 재사용하도록 통합함.
    2. **실시간 [목표] 3갈래 동적 안내**: [objective.ts](../src/game/ui/objective.ts) `objectiveSummary()`/`openObjectiveDialog()`와 [hud.ts](../src/game/ui/hud.ts) `drawObjective()`를 연결해 ① `[지금 마을의 일]`(진행 중인 공급 위기, `G.shortage` 품귀·급구 품목, 굶주림·보온석 부족 이웃 가구 수) ② `[내 앞가림]`(`P.story`·재질별 중기 목표·`P.notes` 메모 수·소지금·배부름·집 식량 상태) ③ `[마을의 의문과 소문]`(`pillarH` 단서 진행도, 최근 `G.chronicle` 큰일, 여관·마을 소문 1~2줄)을 3갈래 대화창으로 보여줌.
    3. **시작 직후 '소식 전하는 이웃' 방문 이벤트 & 저장 호환**: [state.ts](../src/game/core/state.ts)·[initVillage.ts](../src/game/initVillage.ts)·[save.ts](../src/game/save.ts)에 `G.introVisitorDone`을 추가(구 세이브는 `?? false` 복구)하고, [events.ts](../src/game/village/events.ts) `maybeIntroVisitor()`에서 `!P.gone`일 때 자유 시작(`free`) 또는 본편(`main`) 1일 차 17:30(미발동 시 2일 차 08:30)에 깨어 있는 이웃/경비대장/상인 1명이 주인공 곁으로 다가와 공급 위기·기둥 빈집·장터/여관 소식을 전하며 광장과 여관 외출 동선을 열어 주도록 함.
    4. **광장 안내판 & 중앙 여관 주인 브리핑**: [wayfinding.ts](../src/game/village/wayfinding.ts) `readSign()`(`s.kind === 'board'`)과 [actions.ts](../src/game/player/actions.ts) 여관 주인 메뉴(`reopenInn`)에 `[요즘 마을 돌아가는 일을 묻는다]`를 추가해 `G.shortage`·`G.crisis`·최근 `G.chronicle` 2~3건을 정리해 들려주도록 함.
    5. **회귀 테스트**: [test-gameplay.ts](../scripts/test-gameplay.ts) 49번 테스트 추가.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b`, `npx.cmd eslint src/game`, `npm.cmd test`(1~49번 `TEST SUITE PASSED`), `npm.cmd run sim -- --days 1 --seeds 412,413 --verify`(412 `b49984a865523b6ef333024ff7a1f34e2d60b8ba6c30ac64d2718979280a9382`, 413 `9e1a484a62d1f143f63826b8434140dc8110aa73b0d324102952863ddb0c1cc3` 하루 재현 일치) 모두 통과. 미커밋 상태이며 루트 `GEMINI.md` 커밋 제외 유지.

- **창발 서사 2·3단계 · Claude · 2026-12-07 · 브랜치 `feature/village-60`**
  - 2단계(`village/socialDrama.ts`): 흉흉하게 부풀린 소문(`VillageRumor.distortion 2`)은 누가 누구에게서 들었는지(`toldBy`)와 부풀린 사람(`distortedBy`)을 남긴다. 당사자와 가까운 사람(같은 집·친밀 25 이상)이 들으면 당사자에게 귀띔하고(`tipOffDistortedRumors`, 20분마다), 당사자는 출처로 짚은 사람(절반은 바로 앞 사람으로 오해)에게 실제로 걸어가 따진다(`Npc.confront`, `stepConfront`: `npcAI.ts` 평소 일과 맨 앞, 상대가 남의 집 안이면 기다림). 엉뚱한 사람이면 누구에게서 들었는지 캐물어 최대 2번 더 거슬러 가고(의리 70·친밀 40이면 출처를 감쌈), 장본인은 의리·인정·겁에 따라 사과(소문이 바로잡힘)하거나 맞서 시비·몸싸움이 된다. 연인(호감·연인)이 다른 집 사람과 다정하면 질투해 다가가 시비(`maybeJealousy`), 연인이 경쟁자 편이면 결별하고 경쟁자와 새 호감, 아니면 둘이 단단해진다. 몸싸움 뒤 두 집 식구가 상대를 미워하고 -30 아래면 `원수`(`feudSpreads`). 편드는 이·말리는 이·못 본 척하는 이가 말풍선 대사를 하고 주인공이 곁이면 한 줄로 중계. 공통 시비 처리는 `playConflict`.
  - 3단계(`village/chronicle.ts`): `G.chronicle`(240줄)에 마을에 드러난 큰일을 남기고, 같은 사람·집이 얽힌 5일 안의 앞선 일과 `causeId`로 잇는다. 남기는 곳: 몸싸움·원수 집안·사과·결별(socialDrama), 보온석 첫 냉골 밤·도둑 적발(economy), 비밀 고발(secrets), 죽음(people `npcDie`, 그 사람이 빚은 유물을 지닌 주인공에게 한 줄), 여관·집 난동(tradeEconomy), 뒤틀림(lifeStories `transferLifeToTwisted`), 전설 유물(artisanMood, `CraftedRelic.history`에 그 앞의 사슬). 자정 `stepScars()`가 새로 잃은 몸을 `Npc.scars`에 사연과 함께 남긴다. 보는 곳: 내 정보·기록·소지품 위 탭 줄의 [연대기](사슬을 화살표로), 인물 기록의 [내력], 소지품의 유물 설명 `내력:`.
  - 테스트 46(2단계)·47(3단계). 개발용 `window.__midas.panel` 추가.
  - 4단계(`village/socialDrama.ts` 끝, `events.ts`에서 호출): **앙갚음** `stepRevenge`(10:00·15:00) — 원수 인연이 있고 관계 -30 이하이며 야망 55 이상이거나 화로 버티는 사람(연방신뢰 70 이상은 빼고)이 사흘에 한 번까지 앙갚음을 꾀한다(`Npc.revengeDay`). 몸 사리는 사람(자기보호 55 이상, 아니면 35%)은 곁 사람들에게 험한 말을 퍼뜨리고(`rumor.ts emitSlander`: 처음부터 부풀린 말, 당사자는 못 들음 → 2단계 귀띔·역추적으로 이어짐), 아니면 직접 찾아가(`Confront.why 'revenge'`) 시비·몸싸움(겁 많고 마음 약한 상대는 고개를 숙임). **화해** `stepReconcile`(18:00) — 두 사람 모두와 친밀 25 이상인 인정 65 이상 이웃이 원수 둘을 불러 앉힌다(의리가 높으면 잘 되고 화로 버티는 사람이 끼면 덜 됨). 관계 +15, -10 위로 올라오면 원수 인연을 지움. 연대기 `revenge`·`reconcile`. **연대기 뒷말** — `rumorLineForNpc`가 직접 들은 소문이 없으면 3일 안의 연대기 큰일(제 일·제 집 일·흉터 빼고)을 "그 앞에 … 일이 있었다잖아"처럼 원인까지 붙여 말한다. 말풍선 감정 `reconcile` = 기쁨. 테스트 48.

- **들어가 볼 수 있는 축사 · 나무 줄기 충돌 · 어긋난 문 11곳 · 호수 바닥 타일 · 목표 버튼 · Claude · 2026-12-07 · 브랜치 `feature/village-60`**
  - 축사(`village/livestock.ts`): 가축 있는 집 옆 7×6(안 되면 6×5) 터에 벽·문·바닥이 있는 진짜 건물(`Building.barnFor` = 주인 집, `BarnSite.bid`)을 세운다. 밖에서는 Farm 빨간 축사 그림(`farm_barn.png`) 한 장, 안에 들어가면 바닥·짚더미·여물통과 가축이 보인다. 가축은 축사 안 바닥에서만 거닐고 밖에서는 안 보인다. 축사가 덮은 땅은 `map.ts dynamicGround`에 적어 두었다가 새 게임·불러오기 때 되돌린다. 불러오기는 새집과 축사를 처음 세운 B 번호 순서대로 다시 세운다(`save.ts`). 옛 저장의 울타리 우리(`bid` 없음)는 `rebuildOldBarns()`가 축사로 다시 세우고 가축을 안으로 옮긴다. 닭만 있는 집도 같은 축사 그림을 쓴다(`farm_coop.png`은 이제 안 씀).
  - 나무: `map.ts`가 '충돌' 레이어 말고도 나무 그림 레이어 4장에서 줄기 칸(숲과 꽃밭 시트 열·줄 목록)을 찾아 `TREE`로 막는다. 우듬지는 막지 않는다. 막힌 칸 538 → 590.
  - 문: 그림 속 문과 문 칸이 한 칸(튜더식 긴 집은 두 칸) 어긋난 11채(주인공 집·서쪽 교실·약초꾼의 집·정거장 숙소·빵집·나무꾼 집·교역소·골목 동쪽 집·과수원지기 집·씨앗 가게·강변 식당)의 tmx 문 좌표를 그림 문에 맞췄다. 45채 모두 주인공 집에서 걸어 닿고 문 안쪽이 바닥인 것을 확인했다.
  - 호수 바닥: `render/lakeTiles.ts`가 Aquatic Adventures Forgotten Plains 물 타일(`world/lake_plains.png`)로 기슭·얕은 물·깊은 물을 자동으로 깔고 물결 두 장을 번갈아 보인다(`render/stage.ts`).
  - HUD: 땅 갈기 버튼은 기다리기 버튼 밑. 현재 목표는 미니맵 밑 작은 [목표] 버튼, 누르면 대화창으로 자세히 보인다.
  - 46번 테스트 대신 36번에 축사 검사(문·문 앞 길·가축이 제 축사 바닥에 있음·불러오기 뒤 번호 유지)를 붙였다.

- **서쪽 호수에 Aquatic Adventures 생물 · 헤엄 · 물속 싸움 / 세로 게이지 철거 · Claude · 2026-12-07 · 브랜치 `feature/village-60`**
  - `units/lakeLife.ts`: 상어 2·큰문어 1(+다리 2, 몸통이 죽으면 함께 가라앉음)·개구리 짐승 3(말 못 함)·돌고래 2(우호, 물속 싸움에 우리 편)·수달 2(중립, 해롭지 않음)·물 재질 뒤틀린 자 1. 짐승은 알둥지 기둥이 빚은 것이 야생이 된 것(사용자 결정). 하루 08시에 한 마리씩 보충.
  - 호수 생물은 `Foe.aquatic`: 호수 칸만 다닌다(지도·전투 모두). 주인공이 물(`LAKE`)에 있을 때만 `적대`라 물가에서는 싸움이 안 난다. 싸움 중 뭍으로 올라서면 끝난다.
  - 주인공은 걸어서 물에 들어가 헤엄친다. 2턴에 기력 1, 0이면 가까운 물가로 끌려 나온다. 물속에서는 활·돌 던지기·밭일·낚시 불가, 전투 이동 -1. 뒤틀린 모습·시체를 진 채로는 못 들어간다.
  - HUD(사용자 요청으로 되돌림): 왼쪽 아래 세로 게이지 3줄 삭제. 기력·배부름 막대를 예전처럼 왼쪽 위 날짜 판 둘째 줄에 둔다. 주인공 머리 위 작은 초록 체력 막대는 다쳤을 때만 보인다. (`hudTube`·`gaugeBase` 스프라이트 항목은 assets.json에 남아 있으나 쓰지 않는다)
  - 시뮬레이션은 사용자가 시킬 때만 돌린다. 30일 412: 이 변경 전 인구 47, 후 49 (호수 탓에 줄지 않음).

- **탐험 HUD를 UI Overhaul `Mock_Up_3` 좌표대로 맞춤 · HUD 글자 검은 바탕 · Claude · 2026-12-07 · 브랜치 `feature/village-60`**
  - 왼쪽 아래 게이지: 가는 관(`hudTube` stylized `[748,241,7,46]`) 3개 + 황토 받침 판(`gaugeBase` classic `[64,160,48,48]`). 배부름(닭다리·초록)·평정(물방울·파랑)·기력(장화·노랑). 예전에는 채움 색이 틀 그림 밑에 깔려 관이 비어 보였다. 조이스틱이 켜져 있으면 그 위(화면 아래 70픽셀 위)로 올린다.
  - 핫바: 시트에 낱장이 없어 목업에서 잘라 낸 `art/ui/hud_mock3.png`(152×20 판 + 초록 선택 모서리)를 쓴다. 다시 만들 때 `node scripts/build-hud-art.mjs`. Vite가 번들에 넣으므로 Vercel 에셋 누락과 무관하다.
  - 두루마리 독: `(BASE_W-24, BASE_H-68)`, 아이콘 톱니(메뉴)·지도·책(기록)·얼굴(내 정보)·주머니(소지품).
  - 왼쪽 위 날짜 패널만 나무 판으로 두고, 지도 위 HUD 글자(최근 기록·목표 꼬리표·고른 인물 카드·전투 카드·HUD 버튼 `dark` 옵션)는 반투명 검은 바탕을 깐다. 메뉴·대화창은 그대로.

- **1단계 드워프 포트리스형 창발 서사 · HUD 텍스트 배경 가독성 · 말풍선 버그 4종 수정 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **1단계 창발 서사 (`hash01` 결정성 유지)**:
       - **데이터·직렬화 확장**: [types.ts](file:///C:/midas-front/midas/src/game/core/types.ts)·[state.ts](file:///C:/midas-front/midas/src/game/core/state.ts)·[initVillage.ts](file:///C:/midas-front/midas/src/game/initVillage.ts)·[save.ts](file:///C:/midas-front/midas/src/game/save.ts)에 `VillageRumor`(`G.rumorFeed`, `heardBy`, `distortion`), `Npc.dramaState`, `Npc.lastConflictDay`, `Npc.dramaTraumaDay/Amt`를 추가함.
       - **NPC 시비·편들기·여관 표적 난동**: [socialDrama.ts](file:///C:/midas-front/midas/src/game/village/socialDrama.ts) 신설 (`stepSocialDrama`, `maybeConflictInEncounter`, `resolveBystanders`, `pickBreakdownTarget`) 후 [events.ts](file:///C:/midas-front/midas/src/game/village/events.ts)와 [tradeEconomy.ts](file:///C:/midas-front/midas/src/game/village/tradeEconomy.ts)에 연결. 모든 판정을 순수 해시 `hash01`로 처리하고 비치명 하한(`몸통 hp >= 2`) 및 하루 트라우마 상한을 둬 기존 난수 스트림과 1,000일 인구 균형을 보존함.
       - **성향 기반 비밀 누설 & 목격자 소문 왜곡 전파**: [secrets.ts](file:///C:/midas-front/midas/src/game/village/secrets.ts) `addSecretClue`와 [socialDrama.ts](file:///C:/midas-front/midas/src/game/village/socialDrama.ts) `leakSecretToNpc`·`reactToLeakedSecret`(원칙파 자율 고발 vs 의리파 은폐 vs 야망/입싼 유포), [rumor.ts](file:///C:/midas-front/midas/src/game/village/rumor.ts) `emitWitnessedRumor`·`spreadRumorOnMeet`·`rumorLineForNpc` 및 [lifeStories.ts](file:///C:/midas-front/midas/src/game/village/lifeStories.ts) · [dialogue.ts](file:///C:/midas-front/midas/src/game/units/dialogue.ts)를 연결해 왜곡 소문(`distortion === 2`)이 제3자 호감 하락과 구전 대사로 이어지게 함.
    2. **HUD 텍스트 검은 반투명 배경**: [hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts)에서 왼쪽 상단 날짜/시간/계절 패널(`drawClock`)은 그대로 두고, 지도 위 맨 텍스트(핫바 위 손에 든 이름, 전투 라운드/힌트, 낚시 안내) 뒤에 `pillText()`(`rgba(0,0,0,.68)`)를 깔아 가독성을 높임.
    3. **말풍선 버그 4종 수정 및 가독성 개선**: [sprites.ts](file:///C:/midas-front/midas/src/game/render/sprites.ts)·[render.ts](file:///C:/midas-front/midas/src/game/render/render.ts)에서 ① 모든 동물(`G.animals` 및 야생/적 동물) 말풍선 제거 ② 실제 화면에 그려진 유닛(`if (!a) continue` 이후)에만 말풍선을 큐잉해 실내/미로드 유닛의 빈 상자만 떠다니던 버그 제거 ③ `SHEET.emotions`·`SHEET.bubble` 미로드 환경(Vercel 등)용 픽셀 폴백(`emotionFallbackImg`) 추가 및 일상 대기/보행 중 불필요한 말풍선 제거 ④ 말풍선 확대(`14×16`) 및 근거리/선택 시 짧은 한글 상태 꼬리표(`비상!`, `다툼!`, `겁먹음` 등) 표시.
    4. **회귀 테스트**: [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 41번 보완 및 42~44번 추가.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b; npx.cmd eslint src/game; npm.cmd run build; npm.cmd test; npm.cmd run sim -- --days 1 --seeds 412,413 --verify; npm.cmd run sim -- --days 1000 --seeds 412` 전부 종료 코드 0 통과(`✓ built in 2.99s`, `1~44번 TEST SUITE PASSED`, `하루 재현 일치 412 0 d1d1cf80133a4b53b8784dd65f94358a413fba19227194851e373a2828902c14`, `413 0 d3961f90fba6728c9ae1c742d1f95317ef55bbbd1356e301e72eaab8f78a960e`, `1000일` meanMs `2.08ms`). 루트 `GEMINI.md` 커밋 제외.

- **UI Overhaul 개편(Mock_Up_3 HUD · 다크 Grim 소지품 · 양피지 상점장부) · NPC/적 감정·행동 말풍선 · 멈춤 버그/체력바 복구 · Gemini · 2026-12-07 · 커밋됨(`c08f9d4`..`479b9d9`) · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **화면 멈춤·누락 시트·지갑/체력바 복구**: [render.ts](file:///C:/midas-front/midas/src/game/render/render.ts)에서 `FarmAnimal.facing`(`1 | -1`)을 배열로 구조분해하던 `poseOf()` 호출을 `track(animal, now)`로 고쳐 가축이 화면에 들어올 때 멈추던 예외를 제거했고, [main.ts](file:///C:/midas-front/midas/src/game/main.ts) `update()`에 `try/catch` 보호를 넣음. [assets.ts](file:///C:/midas-front/midas/src/game/ui/assets.ts)에 `getSheetImage()` 지연 로더를 넣어 Vite HMR 중에도 새 시트가 즉시 로드되게 했으며, [assets.json](file:///C:/midas-front/midas/assets.json)의 빈 `iconPurse` 좌표를 `[496, 24, 8, 8]`로 수정하고 `hpFillRed/Green/Yellow`를 원래 `grim` 시트로 복원함.
    2. **탐험 HUD 개편(`Mock_Up_3` 스타일)**: [hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts) 왼쪽 위를 날짜·시각 패널(`drawClock`)로 유지하고, 오른쪽 상단 둥근 팔각 나무 미니맵 액자(`minimapFrame` `[560, 160, 48, 48]` + 팔각 클리핑), 왼쪽 하단 3칸 세로 게이지(`배부름·기력·평정`), 하단 중앙 `hotbarPanel`(`[112, 704, 48, 48]`) + 오목 슬롯(`hotbarSlot` `[33, 225, 14, 14]`) + 초록 선택틀(`selectGreen`), 오른쪽 하단 말린 세로 양피지 두루마리 독(`scrollVert` `[864, 48, 16, 48]`: 메뉴·지도·소지품·내 정보·기록)을 배치함(비전투 시 주인공 머리 위 초록 체력바 제거, 전투·다친 주민/적은 원래 `grim` 바 유지). [assets.ts](file:///C:/midas-front/midas/src/game/ui/assets.ts) `nine()` 세로 슬라이스 겹침 보정 포함.
    3. **창 스타일 분리 적용**: [bagPanel.ts](file:///C:/midas-front/midas/src/game/ui/bagPanel.ts)와 [panels.ts](file:///C:/midas-front/midas/src/game/ui/panels.ts)는 Dark Grim(`grimPanel`·`grimOrnate`·`tabGrim`·`grimSlot`·세로 스크롤 바·`[내 정보]·[기록]·[소지품]` 상단 탭)으로, [storePanel.ts](file:///C:/midas-front/midas/src/game/ui/storePanel.ts) 상점 장부는 따뜻한 Classic 양피지(`classicPanel`·`classicSlot`·`selectGreen`·갈색 잉크 글씨)로 분리함.
    4. **NPC/적 감정·행동 말풍선**: [assets.json](file:///C:/midas-front/midas/assets.json) `world`에 `bubble.png`(`_Bubble.png`)와 `emotions.png`(`_Emotions.png`)를 등록하고, [sprites.ts](file:///C:/midas-front/midas/src/game/render/sprites.ts) `npcBubbleOf()`·`foeBubbleOf()`와 [render.ts](file:///C:/midas-front/midas/src/game/render/render.ts)에서 비상·분노·두려움·눈물·수면·변환·애정 등 감정과 평상시 일과 아이콘(`ICONS`)을 크림색 말풍선으로 띄우게 함. [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 41번 회귀 테스트 추가.
  - 넘겨줄 때: `cd midas; node scripts/copy-assets.mjs; npx.cmd tsc -b; npx.cmd eslint src/game; npm.cmd run build; npm.cmd test; npm.cmd run sim -- --days 1 --seeds 412 --verify` 전부 종료 코드 0 통과(`1507개` 에셋 복사, `dialogueTemplates: 565`, `iconsChecked: 57`, `TEST SUITE PASSED`, `하루 재현 일치 412 0 d1d1cf80133a4b53b8784dd65f94358a413fba19227194851e373a2828902c14`). 미커밋 상태이며 루트 `GEMINI.md` 제외 유지.

- **Web Audio API 16종 효과음 합성 및 전체 게임 연결 · Gemini · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **Web Audio API 16종 효과음 합성기 신설**: [sfx.ts](file:///C:/midas-front/midas/src/game/ui/sfx.ts)에 `playSfx(id)`·`playDialogueBlips()`·`toggleSfx()`·`unlockSfx()`를 추가해 외부 파일 없이 16종(`click`, `panel_open`, `blip`, `coin`, `step`, `hoe`, `water`, `harvest`, `door`, `hit_blunt`, `hit_slash`, `bow`, `hurt`, `transform`, `twist_roar`, `relic_use`)을 합성 재생하며, Node/시뮬레이션에서는 난수(core/random)와 무관하게 안전 생략함.
    2. **전 시스템 연결**: [widgets.ts](file:///C:/midas-front/midas/src/game/ui/widgets.ts)(`click`), [panels.ts](file:///C:/midas-front/midas/src/game/ui/panels.ts)·[recordPanel.ts](file:///C:/midas-front/midas/src/game/ui/recordPanel.ts)·[townMap.ts](file:///C:/midas-front/midas/src/game/ui/townMap.ts)·[storePanel.ts](file:///C:/midas-front/midas/src/game/ui/storePanel.ts)(`panel_open`, `coin`, `[메뉴] → 효과음 켜기/끄기`), [choice.ts](file:///C:/midas-front/midas/src/game/ui/choice.ts)(`blip`), [input.ts](file:///C:/midas-front/midas/src/game/ui/input.ts)(AudioContext 잠금 해제), [actions.ts](file:///C:/midas-front/midas/src/game/player/actions.ts)·[combatInput.ts](file:///C:/midas-front/midas/src/game/combat/combatInput.ts)(`step`, `door`, `coin`, `relic_use`), [farming.ts](file:///C:/midas-front/midas/src/game/player/farming.ts)·[livestock.ts](file:///C:/midas-front/midas/src/game/village/livestock.ts)·[fishingMini.ts](file:///C:/midas-front/midas/src/game/player/fishingMini.ts)(`hoe`, `water`, `harvest`, `coin`), [transform.ts](file:///C:/midas-front/midas/src/game/player/transform.ts)·[economy.ts](file:///C:/midas-front/midas/src/game/village/economy.ts)·[relics.ts](file:///C:/midas-front/midas/src/game/player/relics.ts)(`transform`, `twist_roar`, `relic_use`), [combat.ts](file:///C:/midas-front/midas/src/game/combat/combat.ts)·[fieldCombat.ts](file:///C:/midas-front/midas/src/game/combat/fieldCombat.ts)·[pacify.ts](file:///C:/midas-front/midas/src/game/combat/pacify.ts)(`hit_blunt`, `hit_slash`, `bow`, `hurt`, `transform`, `twist_roar`, `relic_use`, `coin`)에 전부 연결하고 [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 40번 테스트를 추가함.
  - 넘겨줄 때: 확인 명령(`tsc -b`, `eslint`, `npm run build`, `npm test`, `sim --verify`) 실행 결과를 아래/응답 참조. 미커밋 상태이며 루트 `GEMINI.md` 제외 유지.

- **비살상 생포 · 6성향 협상 · 야생동물 공존 + Farm 마굿간/가축/번식 + 계절/UI Overhaul/Wild West Store/역할 스킨 + 남쪽 이주민 건축 & 낚시꾼의 집 낚시 · Gemini · 2026-12-07 · 커밋됨(`3f30d9a`) · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **비살상 제압(생포) · 6성향 협상 · 야생동물 공존 루트**:
       - **② 비살상 제압·포박·처분 선택**: [attacks.ts](file:///C:/midas-front/midas/src/game/combat/attacks.ts)·[combat.ts](file:///C:/midas-front/midas/src/game/combat/combat.ts)·[relics.ts](file:///C:/midas-front/midas/src/game/player/relics.ts)·[pacify.ts](file:///C:/midas-front/midas/src/game/combat/pacify.ts)에 `[힘 조절]`(HP 1에서 `subdued` 기절 제압), **힘 씻는 비누(`soap`)**(변환 빛·장갑·기세 무력화), **늘어나는 고무줄(`rubberBand`)**(`bound` 결박), **사흘 이슬(`dew`)** 조합 시 살생 없이 전투를 끝내고 ① 돈·소지품만 챙기고 놓아주기 ② 경비 초소 인계·현상금(25/45냥) ③ 그대로 두고 떠나기 3갈래 선택을 띄우게 함.
       - **③ 성향 협상(`[말 걸기]`)**: [types.ts](file:///C:/midas-front/midas/src/game/core/types.ts) `Foe.tr` 및 [lifeStories.ts](file:///C:/midas-front/midas/src/game/village/lifeStories.ts) `attachBanditLife()`로 도적에게 6성향(`자기보호·인정·의리·야망` 등)을 부여하고, [combatInput.ts](file:///C:/midas-front/midas/src/game/combat/combatInput.ts)·[hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts)·[pacify.ts](file:///C:/midas-front/midas/src/game/combat/pacify.ts)에서 체력 절반 이하+자기보호 높은 적 항복 설득, 인연(`bond`)·인정 호소, 냥/음식 뇌물로 전투 이탈(`calmUntil`) 처리.
       - **④ 야생동물 공존(`[먹이 투척]` · `[위협 추방]`)**: [inventory.ts](file:///C:/midas-front/midas/src/game/player/inventory.ts)·[trade.ts](file:///C:/midas-front/midas/src/game/rules/trade.ts)·[storePanel.ts](file:///C:/midas-front/midas/src/game/ui/storePanel.ts)에 `횃불(torch)`을 추가하고, 고기·작물 먹이 투척 시 야생동물이 시선을 돌려 중립(`awareness.ts calmUntil`) 이탈, 횃불·바람통 팔찌(`bracelet`) 위협 시 쫓아내도록 구현.
    2. **Minifantasy Farm 마굿간·실제 가축·번식·수확·시장 거래**: [livestock.ts](file:///C:/midas-front/midas/src/game/village/livestock.ts)·[render.ts](file:///C:/midas-front/midas/src/game/render/render.ts)·[actions.ts](file:///C:/midas-front/midas/src/game/player/actions.ts)·[input.ts](file:///C:/midas-front/midas/src/game/ui/input.ts)·[hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts)에서 가축 보유 가구 옆 외양간(`farmBarn`)/닭장(`farmCoop`)·소/양/닭 개체 배치, 06:30 산물 생성·아침 번식, 주인공 우유 짜기/양털 깎기/달걀 줍기/돌보기 및 시장 매매를 구현함.
    3. **계절 지형·UI Overhaul 미니맵·Wild West Store·역할별 스킨·남쪽 건축·낚시꾼의 집**: [seasons.ts](file:///C:/midas-front/midas/src/game/render/seasons.ts)·[stage.ts](file:///C:/midas-front/midas/src/game/render/stage.ts)·[ground.ts](file:///C:/midas-front/midas/src/game/render/ground.ts)·[sprites.ts](file:///C:/midas-front/midas/src/game/render/sprites.ts)·[construction.ts](file:///C:/midas-front/midas/src/game/village/construction.ts)·[fishingMini.ts](file:///C:/midas-front/midas/src/game/player/fishingMini.ts) 통합 반영 및 [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 33~39번 회귀 테스트 추가.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b && npx.cmd eslint src/game && npm.cmd run build && npm.cmd test && npm.cmd run sim -- --days 1 --seeds 412 --verify` 전부 통과(`iconsChecked: 57`, `dialogueTemplates: 565`, 1~39번 `TEST SUITE PASSED`, `하루 재현 일치 412 0 d1d1cf80133a4b53b8784dd65f94358a413fba19227194851e373a2828902c14`). 아직 미커밋 상태이며 루트 `GEMINI.md` 제외 유지.

- **학생 가계 비례 용돈 · 대장장이 자물쇠 따개·만능 열쇠 유물 전용 금고 해금 · 주인공 살인/범죄 수배 시스템 · Gemini · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **학생 소지금 가계 형편 연동**: [storage.ts](file:///C:/midas-front/midas/src/game/village/storage.ts) `pocketCashOf()`에서 `학생`은 집 금고(`h.money`)의 약 6%(`최소 2냥~최대 20냥`)를 지니도록 분리함.
    2. **자물쇠 따개(`lockpick`)·만능 열쇠(`skeletonKey`) 유물과 잠금 해금 조건**: [inventory.ts](file:///C:/midas-front/midas/src/game/player/inventory.ts)·[relics.ts](file:///C:/midas-front/midas/src/game/player/relics.ts)·[pixelIcons.ts](file:///C:/midas-front/midas/src/game/ui/pixelIcons.ts)·[bagPanel.ts](file:///C:/midas-front/midas/src/game/ui/bagPanel.ts)에 소비형 도구 `자물쇠 따개`와 희귀 유물 `만능 열쇠`를 추가하고, [actions.ts](file:///C:/midas-front/midas/src/game/player/actions.ts)에서 `대장장이`가 자물쇠 따개(15냥)를, `무역주 상인`이 만능 열쇠(350냥)를 팔게 함. [storageMenu.ts](file:///C:/midas-front/midas/src/game/player/storageMenu.ts) `openNpcSafeMenu()`에서는 둘 중 하나를 가졌을 때만 잠긴 금고를 따는 선택지가 뜨도록 제한함.
    3. **주인공 살인·범죄 수배·처분·도주 구현**: [types.ts](file:///C:/midas-front/midas/src/game/core/types.ts)·[player.ts](file:///C:/midas-front/midas/src/game/player/player.ts)·[save.ts](file:///C:/midas-front/midas/src/game/save.ts)에 `murders`/`hiddenMurders`/`bounty`/`wantedLevel`을 추가하고 [people.ts](file:///C:/midas-front/midas/src/game/units/people.ts) `crimeHook.onMurder` ↔ [initVillage.ts](file:///C:/midas-front/midas/src/game/initVillage.ts) ↔ [combat.ts](file:///C:/midas-front/midas/src/game/combat/combat.ts)를 연결함. [federation.ts](file:///C:/midas-front/midas/src/game/village/federation.ts)에서 목격자가 없을 땐 은밀 살해(수배 없음), 목격되면 `wantedLevel 1`(수배: 경비 대면 시 벌금·구금 수용 vs 저항) 또는 `2`(영주/경비대장/기사 시해·연쇄 살인·저항: [awareness.ts](file:///C:/midas-front/midas/src/game/units/awareness.ts)·[npcAI.ts](file:///C:/midas-front/midas/src/game/units/npcAI.ts) 경비/전투원 전원 적대 추적, [actions.ts](file:///C:/midas-front/midas/src/game/player/actions.ts) 상점/서비스 거부(밀수 친분 예외), [events.ts](file:///C:/midas-front/midas/src/game/village/events.ts) 연방 토벌 기사 파견, [world.ts](file:///C:/midas-front/midas/src/game/world.ts) 동쪽 강둑길 도주 엔딩)로 분기하게 함. [corpses.ts](file:///C:/midas-front/midas/src/game/map/corpses.ts)·[storageMenu.ts](file:///C:/midas-front/midas/src/game/player/storageMenu.ts) 경범죄도 `noteMinorCrime()`로 통합하고 [objective.ts](file:///C:/midas-front/midas/src/game/ui/objective.ts)·[panels.ts](file:///C:/midas-front/midas/src/game/ui/panels.ts)에 수배 상태를 표시함.
    4. **회귀 테스트 추가**: [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 31~32번 테스트(학생 용돈 비례·도구/유물 전용 금고 해금·은밀 살인 vs 목격 수배 1/2단계·경비 적대) 추가.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b && npx.cmd eslint src/game && npm.cmd run build && npm.cmd test && npm.cmd run sim -- --days 1 --seeds 412 --verify` 전부 통과(`iconsChecked: 38`, `dialogueTemplates: 560`, `하루 재현 일치 412 0 ...`). 아직 미커밋 상태이며 루트의 `GEMINI.md`는 커밋 제외 유지.

- **NPC 개인 소지금·집 금고 분리(남의 집 금고 열기·시신 품·정보 보강) · Gemini · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **개인 소지금 vs 집 금고 분리**: [storage.ts](file:///C:/midas-front/midas/src/game/village/storage.ts)에 `pocketCashOf()`·`takePocketCash()`·`hasHouseSafe()`를 추가해 NPC는 평소 집 금고(`h.money`)에서 직업·형편에 맞는 적정 소지금(`아이 1~2냥`, `일반 어른 최대 18냥`, `영주·상인·여관·대장장이·경비대장 등 최대 35냥`)만 품에 넣고 다니며, 사망 시 [corpses.ts](file:///C:/midas-front/midas/src/game/map/corpses.ts) `dropCorpse()`가 그 금액만큼 `h.money`에서 덜어 시신 `purse`로 넘기도록 수정함. `describe(c)`도 직업·나이·품 주머니 힌트를 함께 보여주도록 보강함.
    2. **남의 집 금고 열기 & HUD 분리 표기**: [storageMenu.ts](file:///C:/midas-front/midas/src/game/player/storageMenu.ts)에 `nearAnyStorage()`·`openAnyStorageMenu()`·`openNpcSafeMenu()`를 구현해 [actions.ts](file:///C:/midas-front/midas/src/game/player/actions.ts)에서 남의 집 궤짝(금고) 곁에 섰을 때 목격자·자물쇠(`lock`) 검사 후 금고 돈을 확인·절도(또는 빈집 회수)할 수 있게 함. [hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts) 선택 카드와 [farmEconomy.ts](file:///C:/midas-front/midas/src/game/village/farmEconomy.ts) 집 사정 문구도 `금고 N냥 · 품 M냥`으로 명확히 구분함.
    3. **회귀 테스트 추가**: [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 30번 테스트로 영주 220냥 분리 드랍(`purse` vs `lordH.money`) 및 남의 집 금고 인출을 검증함.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b && npx.cmd eslint src/game && npm.cmd test && npm.cmd run sim -- --days 1 --seeds 412 --verify` 모두 통과(`TEST SUITE PASSED`, `하루 재현 일치 412 0 ...`). 아직 미커밋 상태이며 `GEMINI.md` 제외 유지.

- **전투 중 플레이어 상태 HUD 카드·`[전투 상태]` 패널 표시 + 일반 주민 시체 발견 시 경비병 호출 AI · Gemini · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - 무엇을 했는가:
    1. **전투 중 플레이어 상태 표시**: [hud.ts](file:///C:/midas-front/midas/src/game/ui/hud.ts)의 `drawCombatPlayerCard()`로 우측 상단에 플레이어 전용 전투 상태 카드(`몸통`/`머리` 체력, `방어`/`회피`/`스트레스`·붕괴, 상태 이상, 부상 부위, 기력·배부름)를 상시 표시하고 카드 및 턴 순서 바(`drawOrderBar`) 내 플레이어 초상화 클릭 시 `openStats()`로 상세 창이 열리게 함. [panels.ts](file:///C:/midas-front/midas/src/game/ui/panels.ts) `statsLines()` 상단에도 전투 중 `[전투 상태]` 줄(장갑·회피·속도·남은 행동·상태 태그)을 추가함.
    2. **일반 주민 시체 발견 시 경비병 호출**: [types.ts](file:///C:/midas-front/midas/src/game/core/types.ts) `Npc.alarm`에 `'corpse'`와 `alarmCorpse`/`inspectCorpse`, `Corpse.reportedAt`을 추가하고, [corpses.ts](file:///C:/midas-front/midas/src/game/map/corpses.ts)에 `callableGuards()`·`reportCorpse()`를 구현함. [npcAI.ts](file:///C:/midas-front/midas/src/game/units/npcAI.ts)에서 가족(`isKin`)과 경비/전투원(`isWatch`)이 아닌 일반 성인 주민이 방치된 시신을 발견하면 가까운 경비병·경비대장 또는 경비 초소(`guardH`)로 달려가 신고하고, 신고를 받은 경비병이 즉시 현장 확인(`inspectCorpseDuty`) 또는 소각 운반(`corpse` 담당)으로 출동하도록 연결함.
    3. **회귀 테스트 추가**: [test-gameplay.ts](file:///C:/midas-front/midas/scripts/test-gameplay.ts) 29번 테스트로 가족 비호출 / 일반 주민 발견 → `alarm === 'corpse'` → 경비병 출동 흐름을 검증함.
  - 넘겨줄 때: `cd midas; npx.cmd tsc -b && npx.cmd eslint src/game && npm.cmd run build && npm.cmd test && npm.cmd run sim -- --days 1 --seeds 412 --verify` 전부 통과(`dialogueTemplates: 560`, `하루 재현 일치 412 0 ...`). 아직 미커밋 상태이며 루트의 `GEMINI.md`는 커밋 대상에서 제외 유지.

- **전투 병력(철의 기사·경비병·경비대장·기사) 체력·장갑·공격 밸런스 보강 · Gemini · 2026-12-07 · 커밋 전 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [units/body.ts](../src/game/units/body.ts)(`BodyTier`·`TIER_HP`·`makeBody`·`upgradeBody`: 일반 `몸통 12/머리 5`, 경비·헌터·호위 `18/7`, 기사·철의 기사·경비대장 `26/10`), [units/people.ts](../src/game/units/people.ts)(`fighterBodyTier`·`syncFighterBody`·`mk`), [prologue/ch4.ts](../src/game/prologue/ch4.ts)(`setupPrologue` `철의 기사` 체력 동기화), [save.ts](../src/game/save.ts)(불러오기 시 `syncFighterBody`), [combat/combat.ts](../src/game/combat/combat.ts)(`mkFighter` 장갑 `기사·철의 기사 3 / 경비대장 2 / 경비병·헌터·호위 1`·속도·회피 보강, `hit` 갑옷 미관통·평타 출혈 억제), [combat/attacks.ts](../src/game/combat/attacks.ts)(주인공 단검 평타 상시 출혈 제거 → 급소 시에만 출혈, 경비병 창 `4~6`·경비대장 창 `5~7`·상단 호위 `4~6`·철의 기사 기절 `0.25`), [combat/effects.ts](../src/game/combat/effects.ts)(`'방패 치기': 'shield'`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts) 28번 테스트.
  - *시체 묻기 순간이동 점검*: [map/corpses.ts](../src/game/map/corpses.ts) 및 `src/game/` 전수 확인 결과, 이전 작업(`2752f5b`)에서 `playerBury` 순간이동이 이미 제거되어 현재는 시신을 직접 들고 서쪽 무덤 터까지 걸어가 묻는 경로만 존재함을 재확인하고 `npm.cmd run build`까지 완료했다.
  - *확인*:
    - `npx.cmd tsc -b`, `npx.cmd eslint src/game`, `npm.cmd run build`, `npm.cmd test`(1~28번 `TEST SUITE PASSED`) 통과.
    - 1일 재현 검증(`npm.cmd run sim -- --days 1 --seeds 412 --verify`): `하루 재현 일치 412 0 e196f65dca8c23951e42f416a2a9d0314c8fe363d0145500dc5d1e50628b32f3`.
    - 30일 시뮬레이션(`npm.cmd run sim -- --days 30 --seeds 412,413`): 시드 `412` `인구 60(최소 59), hungry 0, peakHungry 2, meanMs 3.53ms` / 시드 `413` `인구 54(최소 54), hungry 0, peakHungry 2, meanMs 4.18ms`.
- **NPC 이동 중 라벨 분리 · 영주 재정/사연 정합성 · 사건 토스트 주어 잘림 수정 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [units/schedule.ts](../src/game/units/schedule.ts)(`activePlanLabel`·`initNpcPlans`), [units/npcAI.ts](../src/game/units/npcAI.ts)(매 턴 목적지 도착 여부로 이동 중/도착 라벨 갱신), [village/lifeStories.ts](../src/game/village/lifeStories.ts)(`buildNpcIntro`·`initLifeStories`: 상류층·관저 직책에 굶김 문구 제외, 영주-세금 실무자 `'동료'` 관계 구분), [village/households.ts](../src/game/village/households.ts)(`마을 회관` 초기 자금 `120 → 280`), [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts)(`stepProvinceTreasury` 교부금 `18 → 24`), [ui/hud.ts](../src/game/ui/hud.ts)(`drawToast` 메시지 단위 최대 4줄 보존·폭 확장, `drawSelection` 버튼과 `지금:` 3px 간격 확보), [units/foes.ts](../src/game/units/foes.ts)(`spawnHerd` 주어 선두 배치), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts) 27번 테스트.
  - *확인*:
    - `npx.cmd tsc -b`, `npx.cmd eslint src/game`, `npm.cmd test`(1~27번 `TEST SUITE PASSED`) 통과.
    - 1일 재현 검증(`npm.cmd run sim -- --days 1 --seeds 412 --verify`): `하루 재현 일치 412 0 0ab51b93f12abcaf6e0d27172252d752abf1f98c30c61dfc666400514aabfaa3`.
    - 30일 시뮬레이션(`npm.cmd run sim -- --days 30 --seeds 412,413`): 시드 `412` `인구 56(최소 56), hungry 0, peakHungry 1, 영주 집 275냥, meanMs 3.71ms` / 시드 `413` `인구 56(최소 56), hungry 1, peakHungry 2, 영주 집 293냥, meanMs 3.66ms`.
- **시체 목격 반응 · 시체 들기/묻기 · 서쪽 외곽 소각로 구현 완료 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [map/corpses.ts](../src/game/map/corpses.ts)(`PLAYER_CARRIER`·`pickUpCorpse`·`dropCarriedCorpse`·`syncCarriedCorpse`·`burialSpotForP`·`buryCarriedCorpse`·`burnCarriedCorpse`·`carriedCorpseMenu`·`corpseActionLabel`·`corpseAction`·`startCarry`·`burnCorpse`·제자리 소각 제거), [map/tiles.ts](../src/game/map/tiles.ts)(`CREMATORIUM = 20`), [map/map.ts](../src/game/map/map.ts)(`crematorium = [11, 25]`·`crematoriumYard = [11, 26]`·`crematoriumSpot`), [core/types.ts](../src/game/core/types.ts)(`Npc.seenCorpses`·`Player.carryCorpse`), [core/state.ts](../src/game/core/state.ts)(`G.crematorUntil`), [units/npcAI.ts](../src/game/units/npcAI.ts)(`corpseDuty` 경비병 소각로 운반·시체 목격 즉시 반응 `5¾`), [render/ground.ts](../src/game/render/ground.ts)·[render/light.ts](../src/game/render/light.ts)·[render/render.ts](../src/game/render/render.ts)(소각로·불꽃·연기·주인공 시체 운반 표시), [player/actions.ts](../src/game/player/actions.ts)(걸음 속도 보정·건물 출입 허용·대화 차단), [player/farming.ts](../src/game/player/farming.ts)·[player/stamina.ts](../src/game/player/stamina.ts)·[player/transform.ts](../src/game/player/transform.ts)·[combat/combat.ts](../src/game/combat/combat.ts)·[ui/endings.ts](../src/game/ui/endings.ts)(전투·기절·뒤틀림·사망 시 자동 내려놓기), [ui/hud.ts](../src/game/ui/hud.ts)·[ui/input.ts](../src/game/ui/input.ts)·[ui/townMap.ts](../src/game/ui/townMap.ts)·[rules/wayfinding.ts](../src/game/rules/wayfinding.ts)(`외곽 소각로` 표기·안내), [village/npcCare.ts](../src/game/village/npcCare.ts), [save.ts](../src/game/save.ts), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts) 26번 테스트, [ARCHITECTURE.md](../../ARCHITECTURE.md).
  - *사용자 결정 반영*:
    - 소각로는 서쪽 무덤 구역(`12, 21`) 남서쪽 옆(`[11, 25]`, 앞마당 `[11, 26]`)에 배치했다.
    - 제자리 소각 기능(`playerBurn`)과 워프식 묻기(`playerBury`)를 제거하고, 실제로 시신을 들어 걸어가서 서쪽 무덤 터에 묻거나 외곽 소각로에서 태우도록 바꿨다(뒤틀린 자의 재질 갑옷은 소각 불가). 경비병 NPC도 연고 없는 시신을 외곽 소각로까지 운반해 태운다.
    - 시신을 든 상태에서도 건물 출입은 허용하되 NPC 대화는 막고(`carriedCorpseMenu` 호출), 이동 속도는 일반 시신 `1.5배`·갑옷 시신 `2배`(최대 `2.5배`)로 무거워진다.
  - *확인*:
    - `npx.cmd tsc -b`, `npx.cmd eslint src/game`, `npm.cmd test`(1~26번 시나리오 `TEST SUITE PASSED`) 통과.
    - 1일 재현 검증(`npm.cmd run sim -- --days 1 --seeds 412 --verify`): `하루 재현 일치 412 0 4f90c48d1d090ffd4ed7d5fa9c5a05436af8be6ed8c9e9825d6d60323b73b749`.
    - 30일 시뮬레이션(`npm.cmd run sim -- --days 30 --seeds 412,413`): 시드 `412` `인구 56(최소 56), hungry 0, peakHungry 1, meanMs 3.74ms` / 시드 `413` `인구 57(최소 56), hungry 1, peakHungry 2, meanMs 3.63ms`.
- **곳간·궤짝·숨긴 자리와 도둑 구현 완료 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/storage.ts](../src/game/village/storage.ts)(`houseSpots`·`defaultLockOf`·`foodInfoOf`·`lockDesc`·`notifyPlayerRobbedMorning`·`HIDDEN_ITEM_CAP`·`LOCK_PRICES`), [core/types.ts](../src/game/core/types.ts)(`Building.lock`·`chest`·`hidden`·`robbedLog`, `CarryBundle.goodId`·`cash`, `TheftState`, `Item.kind: 'good'`, `VillageSecret.lootWhat`), [village/farmEconomy.ts](../src/game/village/farmEconomy.ts)(집별 초기화·`hideout` 포함·`carryPlanFor`), [save.ts](../src/game/save.ts)(저장/복원·옛 저장 기본값), [player/storageMenu.ts](../src/game/player/storageMenu.ts)(`nearHomeStorage`·`openStorageMenu`), [player/actions.ts](../src/game/player/actions.ts)(대장장이 `buyLock`·바닥 `'good'` 줍기), [village/economy.ts](../src/game/village/economy.ts)(`steal`·`stepTheft`·`storeAtHomeSpot`: 주인공 집 포함·`forSale` 제외·실제 `n.carry` 운반 뒤 자기 집 곳간/궤짝 칸 적재), [units/people.ts](../src/game/units/people.ts)(`dropCarryItem`·`removeNpc`), [ui/itemIcons.ts](../src/game/ui/itemIcons.ts)(`itemSpriteName`), [render/sprites.ts](../src/game/render/sprites.ts)·[render/render.ts](../src/game/render/render.ts)(운반·바닥 아이템 그리기), [ui/timeNotices.ts](../src/game/ui/timeNotices.ts)(06시 `notifyPlayerRobbedMorning`), [village/secrets.ts](../src/game/village/secrets.ts)(`theftRing` 장물 문장 `lootWhat`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts) 25번 테스트(9.1~9.10), [ARCHITECTURE.md](../../ARCHITECTURE.md).
  - *지시서([gemini-storage-handoff.md](gemini-storage-handoff.md))와 바꾼/정한 숫자*:
    - `HIDDEN_ITEM_CAP = 5`, `LOCK_PRICES = { 1: 8, 2: 25 }` (나무 빗장 8냥, 쇠 자물쇠 25냥), 기본 자물쇠(`defaultLockOf`: 가난·주인공 집 `0`, 보통·여관·가게 `1`, 부유 `2`).
    - 도둑(`stepTheft`): 곳간·빈/자물쇠 없는 궤짝 `1`턴, 나무 빗장(`lock === 1`) 비틀기 `workLeft = 3`턴, 매 턴 자는 어른 깨울 확률 `0.08`(의리 60+ `0.12`), 숨긴 자리 들킬 확률 `0.2`(앞에서 못 훔쳤을 때만), 훔치는 상한 식량/작물 `2`개·돈 `4`냥, 귀가 제한 `360`분, `robbedLog` 최근 `5`건. (6단계에서 깨울 확률 `0.04`/`0.07`·`2`턴도 실험했으나 `forSale` 제외 및 `goods` 우선 조건으로 도둑이 주로 식량 곳간을 노려 30일 시뮬레이션 결과가 동일해 기본값을 유지했다.)
  - *확인(시뮬레이션 전후 수치, 7장)*:
    - `npx tsc -b`, `npx eslint src/game`, `npm test`(1~25번 시나리오 `TEST SUITE PASSED`) 통과.
    - 1일 재현 검증(`npm run sim -- --days 1 --seeds 412 --verify`): `하루 재현 일치 412 0 4f90c48d1d090ffd4ed7d5fa9c5a05436af8be6ed8c9e9825d6d60323b73b749`.
    - 30일 시드 `412`: 전 `인구 59(최소 58), hungry 0, peakHungry 1(15일), 돈 합 244 [10,12,0,5,0,0,22,25,0,0,3,154,5,6,0,2]` → 후 `인구 56(최소 56), hungry 0, peakHungry 2(26일), 돈 합 118 [0,18,0,6,0,0,8,5,0,0,3,0,1,2,71,4]`.
    - 30일 시드 `413`: 전 `인구 60(최소 59), hungry 0, peakHungry 2(26일), 돈 합 309 [0,3,0,6,0,2,19,108,0,0,101,4,1,0,61,4]` → 후 `인구 57(최소 56), hungry 1, peakHungry 2(22일), 돈 합 25 [0,4,0,7,0,0,11,1,0,0,2,0,0,0,0,0]`.
    - 1,000일(`npm run sim`): 시드 `412` `인구 20(초기 62, 최소 11), hungry 5, peakHungry 10(825일), 돈 합 23954` / 시드 `413` `인구 20(초기 62, 최소 15), hungry 6, peakHungry 9(419일), 돈 합 19444` (인구 0 붕괴 없음).
- **주인공 배부름 게이지(`P.full`) 구현 완료 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [player/hunger.ts](../src/game/player/hunger.ts)(상수·`fullBand`·`tickFull`·`eat`·`syncFullBandLog`), [core/types.ts](../src/game/core/types.ts)(`FullBand`·`Player.full`·`breakfastDay`·`dinnerDay`·`fullBandLogged`), [player/player.ts](../src/game/player/player.ts)(초기 `full: 80`), [player/needs.ts](../src/game/player/needs.ts)(매 턴 `tickFull`·아침밥 `+30`·저녁밥 `+50`·무리 먹이 `+40`·21:30 `P.full <= 0` 결산), [rules/stamina.ts](../src/game/rules/stamina.ts)(`FULL_PER_STAMINA`·`hungerCostMul`·`handCost`·`trySpendStamina`), [player/stamina.ts](../src/game/player/stamina.ts)(`drainStamina`·`sleep` 잠들 때 배부름 `< 30`이면 회복 `-25`), [player/transform.ts](../src/game/player/transform.ts)(`transformChance` 몹시 배고픔 `+0.03`·굶주림 `+0.06`), [world.ts](../src/game/world.ts)(자연 회복 `P.full > 0`), [ui/bagPanel.ts](../src/game/ui/bagPanel.ts) `eatFromBag`·[prologue/ch6.ts](../src/game/prologue/ch6.ts) `eatCrop`(`TOO_FULL = 95` 차단), [player/month.ts](../src/game/player/month.ts)(종료 시 `P.full = 70`), [ui/hud.ts](../src/game/ui/hud.ts) `drawFull`, [ui/panels.ts](../src/game/ui/panels.ts) `[내 정보]`, [village/npcCare.ts](../src/game/village/npcCare.ts)(`P.full < 30` 포함), [save.ts](../src/game/save.ts)(옛 저장 기본값 `P.full = 70`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts) 24번 테스트, [ARCHITECTURE.md](../../ARCHITECTURE.md), [docs/player-day.md](player-day.md).
  - *지시서([gemini-hunger-handoff.md](gemini-hunger-handoff.md))와 다르게 만든 곳과 이유*:
    1. **`Player.dinnerDay` 필드 추가 (`core/types.ts`·`player.ts`·`save.ts`, `needs.ts`)**: 지시서 3장대로 `eat()`이 `P.ateDay = dayOf()`를 적으면, 기존 저녁밥·무리 먹이 조건(`P.ateDay !== d`)이 아침밥(`+30`)이나 낮 [먹기](`+40`) 뒤에 막혀 저녁밥을 못 먹게 된다. `dinnerDay`를 분리해 아침밥(`breakfastDay`)·낮 음식·저녁밥(`dinnerDay`)이 서로를 막지 않도록 했다.
    2. **`FULL_PER_STAMINA = 0.2`를 `rules/stamina.ts`에 정의하고 `player/hunger.ts`에서 재노출**: `player/hunger.ts`가 `ui/log`를 import하므로 `rules/stamina.ts`가 `player/hunger.ts`를 import하면 `ARCHITECTURE.md`의 규칙 계층 단방향 의존 원칙에 어긋난다. 순수 규칙 계층인 `rules/stamina.ts`에 상수를 두고 `player/hunger.ts`가 `export { FULL_PER_STAMINA }`로 재노출해 단일 상수와 의존 경계를 함께 지켰다.
    3. **`eatFromBag` export (`ui/bagPanel.ts`)**: 24번 테스트에서 UI `[먹기]` 버튼과 같은 함수를 직접 호출·검증하기 위해 export했다.
  - *확인*: `npx tsc -b`, `npx eslint src/game`, `npm test`(1~24번 `TEST SUITE PASSED`) 통과. `npm run sim -- --days 1 --seeds 412 --verify` → `하루 재현 일치 412 0 4f90c48d1d090ffd4ed7d5fa9c5a05436af8be6ed8c9e9825d6d60323b73b749`(`hungry: 0`), `npm run sim -- --days 7 --seeds 412` → 인구 `61`, `hungry: 0`, `peakHungry: 0`.
- **새 채팅은 여기부터 · 2026-12-07 마지막 상태 · 브랜치 `feature/village-60` · 최신 커밋 `0e9157a` 이후 전부 푸시됨**
  - *이번 세션에 끝낸 것*: 이웃에게 정이 드는 구조 다섯 가지를 모두 구현했다. ① 트라우마 버티는 법·위로하기 ② 선물과 취향 ③ 속사정 세 겹 ④ NPC가 먼저 챙겨 주기(말풍선) ⑤ 작은 결점과 반전([village/quirks.ts](../src/game/village/quirks.ts)). 각 항목의 자세한 내용은 아래 기록과 [docs/npc-ai.md](npc-ai.md)에 있다.
  - *Gemini 대사 연결 상태*: `data/dialogue/` 1차 6개(`gifts`·`secrets`·`remarks`·`care`·`quirks`·`coping`)는 **모두 코드에 연결됨**. `coping.json`은 [units/coping.ts](../src/game/units/coping.ts) `COPING`·`griefText`, [units/dialogue.ts](../src/game/units/dialogue.ts) `copingLine`, [village/comfort.ts](../src/game/village/comfort.ts) `comfortText`가 읽는다.
  - *7장 대사 4개 연결 끝 (커밋 전)*: Gemini가 [gemini-dialogue-handoff.md](gemini-dialogue-handoff.md) 7장대로 쓴 `lines.json`·`talk.json`·`village.json`·`rumors.json`을 모두 코드가 읽는다. 이제 `data/dialogue/` 10개 전부 연결됨.
    1. ✅ [units/dialogue.ts](../src/game/units/dialogue.ts): `LINES` = `lines.json`, `TRAIT_LINE`·`DEAD_LINES`·`sharedTagLine`·`romanceLine` → `talk.json`. 모든 대사는 `say(n, 틀, who)`가 `fill`로 `{player}` `{name}` `{mat}` `{job}` `{who}`를 채운다. 연애 단계 `결별`이면 연애 대사를 하지 않는다(예전엔 "마음이 있는" 대사가 나왔다).
    2. ✅ `talkLine`: 처음 말 섞는 사람(`!n.met`, 식구·학생 빼고) 70% `bond.처음`, 인연 음수(`bondLabel` = `원수`) 50% `bond.껄끄러운 사이` — 둘 다 다침·굶주림·식구 대사 바로 뒤. 연애·함께 겪은 일 뒤, 성향 앞에서 25%로 `ambientLine()`(계절·날씨·때 + 인연 `아는 사이` 이상이면 그 사이 말 중 하나). 확인: `npm test` 22번(틀 560개 빈칸 검사, 날씨·시각별 전 주민 대사, 칸별 대사), 7일 시뮬레이션 그대로(평소 대사는 주인공이 말 걸 때만 불려서 시뮬레이션 난수에 영향 없음).
    3. ✅ `village.json` → 새 [village/recent.ts](../src/game/village/recent.ts). 일이 나는 곳이 `noteRecent()`로 `G.recent`(새 저장 값, `save.ts` `G_KEYS`, 최근 10개)에 적는다: 곰·도적·가뭄 위기 풀림(`events.ts` 저절로 / `fieldCombat.ts`·`combat.ts` 주인공이 침), 뒤틀린 자를 잡음(옛 이름, 주인공 여부), 마을 사람이 뒤틀림(`economy.ts twistNpc`)·뒤틀린 주인공을 봄(`npcAI.ts`), 22시 들개, 금 갑옷 수거·무덤(`corpses.ts buryCorpse`), 교단(`visitors.ts cultVisit`). `villageTopics()`는 여기에 진행 중 위기, 심판 사흘 전·당일·사흘 뒤, 새해 첫 사흘, 사람마다 날마다 15% 기둥 살해(`erased` 뒤엔 안 함)·10% 떠나는 집(떠나는 사건이 게임에 아직 없어 배경 이야기로 씀)을 더한다. `RECENT_DAYS = 3`일 동안 꺼낸다. 대화(`talkLine` 35%, 소문 앞)와 먼저 거는 말풍선(`npcCare.ts`, 떠올릴 상황이 없을 때)이 `villageLine()`을 쓴다.
    4. ✅ `rumors.json` → [village/rumor.ts](../src/game/village/rumor.ts) `rumorOf(칸, 빈칸, 꼬리)`. 주인공이 죽임·돌 값 대납·돈 쥐여 줌·몰래 묻음·품 뒤짐(이름 아는 시신만), 시신 태움, 곰·도적 처치 소문을 틀로 바꿨다. 20:00에 그날 소문이 하나도 없었으면 반쯤 `idle` 소문(`idleRumor`). 나머지 박힌 소문은 칸이 없어 그대로 둔다. 데이터 고침: `village.json` 맞춤법 "감감무소식야" → "감감무소식이야".
    5. ✅ 시뮬레이션 그대로: 소문 문장과 `idle` 여부는 사건 난수 대신 `hash01`(시각·날짜)로 고른다. 7일 시드 412 인구 61·굶는 집 0·길찾기 13669, 하루 재현 해시 `4f90c48d…` 이전과 같음. `npm test` 23번(틀 빈칸, 위기·최근 일·사흘 뒤 사라짐·저장, 소문 틀·idle).
  - *다음 작업 · 주인공 배부름 게이지 · 설계 Claude, 구현 Gemini*: 지시서 [gemini-hunger-handoff.md](gemini-hunger-handoff.md). 하루 안의 배부름(0~100, `P.full`)을 새로 두고, 지금의 굶은 날(`P.hunger`)은 아래층으로 남긴다. 주인공만 해당, NPC는 그대로. 6단계로 나눠 만들고 테스트 24번을 붙인다. 이름·끼니 수 등 기본값은 지시서 0장 표에 있다(사용자가 바꿀 수 있음).
  - *그다음 작업 · 곳간·궤짝·숨긴 자리와 도둑 · 설계 Claude, 구현 Gemini*: 지시서 [gemini-storage-handoff.md](gemini-storage-handoff.md). 배부름 작업 뒤에 한다. 집 안 가구(자루·통 = 곳간, 궤짝·옷장 = 궤짝)를 살림 자리로 쓰고, 주인공 몫 궤짝·숨긴 자리·자물쇠(대장장이)를 더하며, 도둑은 먹을 것(빵·고기)을 먼저 노리고 그 자리까지 걸어가 뒤진다. 이번엔 마을 시뮬레이션 결과가 바뀌는 게 맞으므로, 전후 30일·1,000일을 비교해 무너지지 않는지만 본다.
    - 사용자 결정 추가: **도둑은 훔친 것을 실제로 손에 들고**(빵·고기·돈까지 `n.carry`) 그 모습으로 자기 집까지 걸어가 **자기 집 곳간(돈은 궤짝) 칸에 닿아서야** 넣는다. 가다가 죽거나 뒤틀리면 그 자리에 떨어뜨린다. 지시서 5장 "훔친 것은 실제로 들고 간다".
  - *지도 이름*: 움막에 사는 동안 [지도]에 "움막" 대신 "내 집"(`rules/wayfinding.ts mapPlaceLabel`, 테스트 14번 문자열도 고침).
  - *주인공 초상화 고정 (사용자 결정)*: 성별과 상관없이 `art/portraits/src/10.png`(원본 1024px) 하나. [ui/portrait.ts](../src/game/ui/portrait.ts) `playerPortraitUrl`. 예전 주인공 그림 두 장(`PLAYER_PORTRAIT_FILES`)은 주민 그림 묶음에 섞이지 않게 계속 뺀다(넣으면 주민 초상화 배정이 바뀐다).
  - *용어 바꾸기(5장) 코드 쪽 끝 · Claude · 커밋됨(`47a43de`)*: `src/game` 화면 문자열의 "변환"을 새 용어로 바꿨다(15개 파일 40곳). 기술 이름 [온몸 바꾸기](`combat/ai.ts`), 전투 기록(`combat/combat.ts`), 메뉴 [몸 바꾸기]·[수첩: 몸 바꾸기]·"바꾸다 실수할 위험"(`ui/panels.ts`), 아이템 "재질 조각", 프롤로그 수첩 `[세 단계]`와 수업 문장(`prologue/ch3.ts`), 그 밖의 로그·사연. 일부러 남긴 것: 인물이 제도를 부르는 "헌신" 3곳(`ai.ts` "헌신해!", `judgment.ts`·`world.ts` "헌신 명령"), 그림 폴더 이름 `portrait.ts` "마법사 · 냉기 변환". 수첩은 문장째 저장하므로, 옛 저장을 불러오면 `prologue/ch3.ts renameOldNote()`가 새 문장으로 고친다(`save.ts`). `data/` JSON에는 남은 곳이 없다. 문자열은 TypeScript 파서로 주석을 빼고 찾았다. 확인: `tsc -b`, `eslint`, `npm test` 1~23번.
  - *다음 할 일 후보*: ① (끝) **사용자 결정: 설정 문서(`worldbuilding.md`·`combat.md`·`relic-design.md`)의 "변환" 문장은 바꾸지 않는다.** 새 용어는 화면과 대사에만 쓴다 ② 브라우저에서 대사·말풍선이 너무 잦지 않은지 눈으로 보기(말풍선은 이제 떠올릴 상황이 없어도 마을 일 이야기를 하므로 전보다 자주 뜬다). **사용자 결정(2026-12-07): 집이 떠나는 실제 사건은 만들지 않는다.** `leavingWest`는 그대로 두고, `leaving` 대사는 배경 이야기로만 쓴다.
  - *이동 속도 (이번 세션 마지막에 고침)*: ① 밭일·기다리기로 턴이 일찍 끝날 때 남은 1초치 걸음을 한 프레임에 몰아 걸어 NPC가 몇 칸씩 미끄러지던 버그. [world.ts](../src/game/world.ts) `step()`이 `quickTurn`으로 [rules/movement.ts](../src/game/rules/movement.ts) `dropWalking()`을 부른다. `act(n)`·잠·시뮬레이션은 예전처럼 몰아 걷는다. ② 스페이스·E를 누르고 있으면 키 반복(초당 ~30회)으로 턴이 폭주하던 것. [ui/input.ts](../src/game/ui/input.ts) `REPEAT_GAP = 250`ms마다 한 번만 받는다. ③ 주인공 걸음 `PLAYER_STEP_MS` 200 → 170ms. 브라우저에서 눈으로 확인은 아직 못 했다.
  - *사용자 결정 (지킬 것)*: 깊이 아는 이웃 **고정 4자리는 비워 둔다**(사용자가 직접 정함, 기존 인물로 채우지 않음). 대사·문장은 Gemini, 코드는 Claude. 루트 `GEMINI.md`는 사용자 파일이라 커밋하지 않는다. 커밋은 사용자가 말할 때만 한다.
  - *확인*: `npx tsc -b`, `npx eslint src/game`, `npm test`(1~21번) 통과. 7일 시뮬레이션 정상(시드 412, 인구 61, 굶는 집 0).

- **대사 늘리기(7장) 작성 완료 · Gemini · 2026-12-07 · 커밋됨(코드 연결 전) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [data/dialogue/lines.json](../data/dialogue/lines.json) (`352`줄), [data/dialogue/talk.json](../data/dialogue/talk.json) (`208`줄), [data/dialogue/village.json](../data/dialogue/village.json) (`111`줄), [data/dialogue/rumors.json](../data/dialogue/rumors.json) (`45`줄) — **총 `716`줄**, 기준 문서 [gemini-dialogue-handoff.md](gemini-dialogue-handoff.md) 7장.
  - *왜 이 방식인가*: `units/dialogue.ts` `LINES`의 40개 키를 글자까지 그대로 맞추고 기존 대사의 말투를 이어받아 최소 분량 이상으로 늘렸다. 기존 `LINES['교사']`의 "첫 변환"은 "처음 머리카락을 바꾸는 건"으로, `LINES['헌터']`의 `{item}`은 7장 허용 빈칸(`{player}`·`{name}`·`{mat}`·`{job}`)에 맞춰 "손에 쥔 유물"로 다듬었다. `src/` 코드는 건드리지 않았고, 3장 세계관 점검표와 5장 새 용어를 지켰다.
  - *확인*: `node -e` `JSON.parse` 4종 통과(`ok`), `LINES` 키 40개 1:1 일치, 허용 빈칸·조사·길이(`lines`·`talk` 80자 이내 / `village`·`rumors` 40자 이내)·`rumors` 어미(`~대.`/`~래.`/`~더라.`/`~다나.`)·금지어 점검 스크립트 통과(`ERRORS: 0`).
- **대사 데이터 작성 완료 · Gemini · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [data/dialogue/gifts.json](../data/dialogue/gifts.json), [data/dialogue/secrets.json](../data/dialogue/secrets.json), [data/dialogue/remarks.json](../data/dialogue/remarks.json), [data/dialogue/care.json](../data/dialogue/care.json), [data/dialogue/quirks.json](../data/dialogue/quirks.json), [data/dialogue/coping.json](../data/dialogue/coping.json), 기준 문서 [gemini-dialogue-handoff.md](gemini-dialogue-handoff.md).
  - *왜 이 방식인가*: `gemini-dialogue-handoff.md` 2장 형식·분량·빈칸·조사 규칙과 3장 세계관 점검표를 지키고, 새 대사는 5장의 새 용어(바꾸기·굳히기·되돌리기·온몸 바꾸기)로 작성했다. 5장의 기존 `src/`·문서 용어 바꾸기는 이번 요청에서 제외되어 `src/` 코드는 수정하지 않았다. 쓰다가 막힌 점이나 `_요청`에 남긴 항목은 없다(모든 `_요청` 빈 배열).
  - *확인*: `node -e` `JSON.parse` 6종 통과(`ok`), 허용 빈칸·조사·길이(말풍선 40자·대화 80자·`label` 30자)·배열 수량·세계관 금지어 점검 스크립트 통과(`ERRORS: 0`, `WARNINGS: 0`).
- **현재 Git / 빌드 상태 · `feature/village-60` 최신 커밋 `68b71ca` 원격 푸시 완료**
  - *브랜치 & 원격*: `feature/village-60` → `origin/feature/village-60` (`447a8bd → 8e6910a → fe836bb → 68b71ca` 푸시 완료). 루트의 `GEMINI.md`는 사용자 설정 파일이라 미추적으로 남겨 두었다.
  - *에셋*: `assets.json`에 Crafting 시트 5종(`kitchenProps`, `tailorProps`, `blacksmithProps`, `woodworkProps`, `alcProps`)이 추가되어 `npm run assets` 기준 `1,447`개가 `public/assets/minifantasy/`에 복사된다. `main` 합치기·배포 시에는 `npm run deploy:assets`를 한 번 돌려 원격 에셋을 맞춘다.
  - *기본 플레이 지도*: 프롤로그와 자유 시작 모두 `등잔주-Tiled/등잔주-광장마을.tmx`를 사용한다. 게임 메뉴 [지도]는 손으로 그린 종이 지도(`등잔주-Tiled/등잔주-광장마을-지도.png`) 위에 기능 건물은 본래 이름, 살림집은 거주자 직업 기준 `<직업>의 집`을 얹고 주인공 위치("지금 여기") 점을 찍는다.
- **다음 AI가 바로 이어서 확인·진행할 일**
  1. **브라우저 실화면 시각 점검(미실시)**: `중앙 여관`(`21×14` 외관, `19×12` 228칸 실내 45개 가구), 각 살림집·공방(부뚜막·베틀·용광로·조제대 등), `[지도]` 직업별 가옥 표기 라벨(`농부의 집`, `대장장이의 집` 등) 겹침 여부를 실제 브라우저에서 열어 확인한다.
  2. **장기 시뮬레이션**: 현재 7일 시뮬레이션(`meanMs 3.36ms`, 굶는 가구 0)까지는 확인했다. 큰 경제/행동 변경 뒤에는 `npm run sim`(1,000일)으로 장기 인구·재정·비밀 은닉 누적을 확인한다.
  3. **다음 기획 후보**: [유물과 변환 능력 설계 초안](relic-design.md)의 기존 유물 제약 개편(바람통 팔찌·번개 지팡이), [기능 개발과 멀티 대비 기준](feature-design.md) 참고.

- **작은 결점과 반전 4종 · 2026-12-07 · 커밋됨 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/quirks.ts](../src/game/village/quirks.ts) (`quirkOf`·`stepSecretGiving`·`stepUpFor`·`markSpree`·`quirkLine`·`pointKeepsake`), 연결: [gifts.ts](../src/game/village/gifts.ts) 퉁명한 반응, [tradeEconomy.ts](../src/game/village/tradeEconomy.ts) 탕진·난동, [leisure.ts](../src/game/units/leisure.ts) 뉘우치는 날 일하기, [events.ts](../src/game/village/events.ts) 22시, [docs/npc-ai.md](npc-ai.md) "작은 결점과 반전".
  - *세계에 미치는 영향*: 밤 나눔과 뉘우치는 날 일하기는 시뮬레이션에도 들어간다. 30일 인구(시작 62) 시드 412: 이전 59 / 지금 59, 413: 59 / 60, 굶는 집 1 → 0.
  - *Gemini 대사*: 6개 모두 연결(`coping.json`은 같은 커밋에서 연결).
  - *확인*: `tsc -b`, `eslint`, `npm test`(1~21번) 통과.
- **NPC가 먼저 챙겨 주기 · 말풍선 · 며칠 뒤 꺼내는 기억 · 2026-12-07 · 커밋됨(`f4de67c`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/npcCare.ts](../src/game/village/npcCare.ts) (`stepNpcCare`·`situationOf`), [village/callbacks.ts](../src/game/village/callbacks.ts) (`setCallback`·`takeCallbackLine`. 기억 꺼내기를 `gifts.ts`에서 옮겼다), [render/render.ts](../src/game/render/render.ts) 말풍선, [world.ts](../src/game/world.ts) 3틱마다 호출, [docs/npc-ai.md](npc-ai.md) "NPC가 먼저 챙겨 주기".
  - *정한 것*: 설계의 새 일과 `approach`(걸어서 다가오기)는 만들지 않았다. 3칸 안에 들어온 사람이 그 자리에서 말을 걸고 쥐여 준다. 새 저장 값은 `G.careDay`·`G.careGives`·`G.lastRemarkMins`, `Npc.remarkDay`·`Npc.speech`.
  - *Gemini 대사*: 이제 `gifts`·`secrets`·`remarks`·`care` 4개가 연결됐다. 남은 것은 `quirks`(작은 결점과 반전), `coping`(트라우마 대사 교체).
  - *확인*: `tsc -b`, `eslint`, `npm run build`, `npm test`(1~20번) 통과, 7일 시뮬레이션 재현 해시가 이전과 같음.
- **속사정 세 겹 · 지켜 주기/돕기/발설 · Gemini 대사 6종 반영 · 2026-12-07 · 커밋됨(`b39c4ed`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/innerLayers.ts](../src/game/village/innerLayers.ts) (`layerState`·`revealNextLayer`·`chooseSecret`·`playBetrayScene`·`secretLaterLine`·`knownSecretLines`), [data/dialogue/secrets.json](../data/dialogue/secrets.json), [player/actions.ts](../src/game/player/actions.ts) [속사정을 듣는다], [docs/npc-ai.md](npc-ai.md) "속사정 세 겹".
  - *Gemini 대사*: `data/dialogue/` 6개 파일을 Gemini가 다 썼다(앞 커밋 `0bb427a`에 함께 들어감). 빈칸·조사 형식, 말풍선 40자, 금지어 검사 통과. 지금 게임에 연결된 것은 `gifts.json`, `secrets.json`. `remarks`·`care`·`quirks`·`coping`은 아직 코드가 읽지 않는다.
  - *같이 고친 것*: `prologue/ch3.ts`의 쇠 빛깔 상수가 모듈 불러오는 순서에 따라 비어 테스트 번들이 멈추던 문제(쓸 때 읽게 바꿈).
  - *확인*: `tsc -b`, `eslint`, `npm run build`, `npm test`(1~19번) 통과, 7일 시뮬레이션 재현 해시가 이전과 같음(마을 쪽 영향 없음).
- **선물과 취향 · 선물이 저녁상에 오른다 · 2026-12-07 · 커밋됨(`0bb427a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/gifts.ts](../src/game/village/gifts.ts) (`tasteOf`·`judgeGift`·`giveGift`·`eatDinnerWithGifts`·`takeCallbackLine`·`tasteHintFrom`), [data/dialogue/gifts.json](../data/dialogue/gifts.json) (임시 대사, Gemini가 다시 씀), [core/korean.ts](../src/game/core/korean.ts) `fill()`(`{who:이/가}` 빈칸), [player/actions.ts](../src/game/player/actions.ts) `openGiftMenu`·[선물한다]·[식구 입맛을 묻는다], [village/economy.ts](../src/game/village/economy.ts) `settle()`, [docs/npc-ai.md](npc-ai.md) "선물과 취향".
  - *왜 이 방식인가*: 취향은 저장하지 않고 id로 계산한다. 새 저장 값은 `Building.fromPlayer`, `Npc.callback`, `P.giftLog`, `P.knownTastes`뿐이다. 굶는 집 도움 메뉴의 "음식 건네주기"(호감 +12 고정)는 같은 선물 규칙으로 합쳤다(형편 +8).
  - *확인*: `tsc -b`, `eslint`, `npm test`(1~18번) 통과, `npm run sim -- --days 7 --seeds 412 --verify` 재현 일치(인구 61, 굶는 집 0).
- **깊이 아는 이웃 · 트라우마 버티는 법(5가지)과 무너지는 모양 · [위로한다] · 2026-12-07 · 커밋됨(`30cf1f8`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/confidants.ts](../src/game/village/confidants.ts)(12자리 = 고정 4 **비워 둠, 사용자가 나중에 직접 정함** + 시뮬레이션 8), [units/coping.ts](../src/game/units/coping.ts)(순수 함수: `copingOf`·`traumaBand`·`withdrawnToday`·`copingReliefToday`·`breakdownOf`·`griefText`), [village/comfort.ts](../src/game/village/comfort.ts)(`comfortWays`·`comfort`), [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts)(`handleBreakdown`·`stepCopingRelief`·`stepHomeBreakdowns`), [village/economy.ts](../src/game/village/economy.ts) `twistNpc('tantrumHome')`, [units/people.ts](../src/game/units/people.ts) `addTrauma(n, d, cause, name)` → `Npc.grief`, [player/actions.ts](../src/game/player/actions.ts) `openComfortMenu`, [docs/npc-ai.md](npc-ai.md) "트라우마: 버티는 법과 무너지는 모양".
  - *왜 이 방식인가*: 예전에는 트라우마 75 이상이면 누구나 여관 난동이었다. 이제 성향으로 버티는 법(분노·일에 몰두·술·틀어박힘·털어놓음)이 정해지고 50~74 / 75~94 / 95+ 구간마다 다르게 드러난다. 무조건 난동(-18)이라는 배출구가 사라지자 30일 인구가 58 → 39로 무너져, **제 방식대로 버틴 날 -8 해소**와 비분노형 95+ 뒤틀림 확률 40%로 맞췄다. 위로는 버티는 법에 맞으면 -12, 틀어박힌 사람에게 [들어준다]는 오히려 +2.
  - *같이 고친 버그*: 여관에서 무너져 뒤틀린 NPC가 같은 틱에 계속 움직이다 `retarget`에서 터지던 문제(`npcAI.ts` `stepTavernVisit` 뒤 반환, `world.ts` 루프에서 빠진 사람 건너뜀). 예전 코드에도 있던 구멍이다.
  - *확인*: `tsc`, `eslint`, `npm test`(1~17번) 통과. 90일 시뮬레이션 인구(시작 62): 시드 412 → 이전 31 / 지금 29, 시드 413 → 이전 28 / 지금 34.
  - *남은 설계(속사정 세 겹·선물과 취향·NPC가 먼저 챙김·작은 반전)*: 대사는 Gemini가 [gemini-dialogue-handoff.md](gemini-dialogue-handoff.md) 형식대로 `data/dialogue/*.json` 6개에 쓰고, 같은 문서 5장대로 화면 문자열의 "변환" 용어(바꾸기·온몸 바꾸기·세포 바꾸기·되돌리기)도 Gemini가 고치며, 코드는 그 JSON을 읽도록 Claude가 붙인다. 기둥이 죽던 밤 비밀은 범인 결정 뒤로 미뤘다.
- **중앙 여관 신축 · 옛 여관(남쪽 이층집) 분리 & 여관 소문 · 비밀 은닉 수사(4번) & [지도] 직업별 가옥 표기 & 벽 출입 봉합/실내 인테리어 개편 · 2026-12-07 · 커밋됨(`68b71ca`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [등잔주-광장마을.tmx](../../등잔주-Tiled/등잔주-광장마을.tmx) (`중앙 여관` `21×14` `@158,130`, `남쪽 이층집` `@206,162`), [data/shopHours.json](../data/shopHours.json), [map/map.ts](../src/game/map/map.ts) (`innH` → `중앙 여관`, 8방향 외벽 봉합), [map/path.ts](../src/game/map/path.ts) (`canStep` 대각선 벽 틈 차단), [player/actions.ts](../src/game/player/actions.ts) (`move`·`talk`·`openSecretResolutionMenu`·`shop`), [units/npcAI.ts](../src/game/units/npcAI.ts), [assets.json](../assets.json) (`kitchenProps`·`tailorProps`·`blacksmithProps`·`woodworkProps`·`alcProps`), [map/furniture.ts](../src/game/map/furniture.ts)·[render/sprites.ts](../src/game/render/sprites.ts) (`F_BAR_COUNTER`~`F_ARMOR_STAND`), [village/households.ts](../src/game/village/households.ts) (`남쪽 이층집`), [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts), [village/secrets.ts](../src/game/village/secrets.ts), [village/economy.ts](../src/game/village/economy.ts), [village/events.ts](../src/game/village/events.ts), [rules/wayfinding.ts](../src/game/rules/wayfinding.ts), [ui/townMap.ts](../src/game/ui/townMap.ts), [style.css](../src/game/style.css), [core/types.ts](../src/game/core/types.ts), [core/state.ts](../src/game/core/state.ts), [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: ① **벽·문 외 출입 버그 수정**: `호수 여관`·`철의 기사 집` 등의 외벽 빈틈을 `map.ts room()`에서 8방향 전수 `WALL`로 봉합하고, `path.ts canStep()`이 대각선 이동 시 양옆 직교 벽/비문 실내외 넘나들기를 원천 차단하도록 `actions.ts move()`와 `npcAI.ts`에 연결했다. ② **중앙 여관 228칸(`19×12`) 확장 + 전 건물 Minifantasy 실생활 인테리어 개편**: 뾰족 지붕 돌출에 가구가 씹히던 `furnishRoom` 버그를 고쳐 넓은 본채 벽 전체에 배치하게 하고, `CraftingAndProfessions` 부뚜막 화덕·조리대·베틀·물레·용광로·모루·담금질통·목공 작업대·약초 조제대·무기 거치대를 `assets.json`과 `sprites.ts`에 추가해 `중앙 여관`(주점 바·벽난로 2·주방·연회탁자 5·소파·4인 객실 침대 45개 배치)과 16가구(`householdOf` 직업·빈부 반영)·공방·의원·식당·학교 모두 사람 사는 공간으로 재단장했다. ③ 기존 `주택가 여관`은 간판을 뗀 `남쪽 이층집`으로 남기고, `[지도]`는 기능 건물은 본래 이름, 살림집은 거주 어른 직업 기준 `<직업>의 집`으로 적으며, `G.secrets` 기반 여관 소문·추궁·협박/은폐/고발 루프가 동작한다.
  - *확인*: `npx tsc -b`, `npx eslint src/game`, `npm run assets`(1,447개 복사), `npm run build`(2.04s), `npm test`(1~15번 시나리오 `TEST SUITE PASSED`), `npm run sim -- --days 1 --seeds 412 --verify`(재현 일치, `hungry: 0`), `npm run sim -- --days 7 --seeds 412 --daily`(인구 `62 → 61`, `peakHungry: 0`, `meanMs: 3.36ms`) 통과. 브라우저 실화면 렌더링·클릭 확인은 미실시.
- **장인 변환 충동(`artisanMood`) · 맞춤 전설 유물(엑스칼리버/하늘을 나는 옷) & 구출 · 2026-12-06 · 커밋됨(`fe836bb`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/artisanMood.ts](../src/game/village/artisanMood.ts) `stepArtisanMoodMorning()`·`startArtisanMood()`·`submitMoodMaterials()`·`takeMatPartFromNpc()`·`stepArtisanMoodTick()`·`rescueHalfTwisted()`, [core/types.ts](../src/game/core/types.ts)(`ArtisanMood`·`CraftedRelic`·`RescueNpcSnapshot`), [core/state.ts](../src/game/core/state.ts)(`G.artisanMood`·`G.lastMoodDay`·`G.craftedRelics`), [units/schedule.ts](../src/game/units/schedule.ts)(`mood`·`moodSpot`), [world.ts](../src/game/world.ts), [village/events.ts](../src/game/village/events.ts)(`09:00`), [player/relics.ts](../src/game/player/relics.ts)·[combat/attacks.ts](../src/game/combat/attacks.ts)·[combat/combat.ts](../src/game/combat/combat.ts)(`excalibur`·`skyCloak`), [ui/pixelIcons.ts](../src/game/ui/pixelIcons.ts), [ui/bagPanel.ts](../src/game/ui/bagPanel.ts), [player/actions.ts](../src/game/player/actions.ts)(공방 문 앞 응대, 주민 재질 조각 거래, 반쯤 뒤틀린 장인 인간 복귀 구출), [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: `대장장이`(대장간 `smithyH` → **엑스칼리버**)와 `재봉사`(직물점 `tailorShopH` → **하늘을 나는 옷**)만 대상으로 충동을 발동해 동거인이 있는 살림집 문이 잠겨 식구가 갇히는 문제를 피했다. 물적 문 타일은 열려 있으되 플레이어의 공방 진입만 `"방해하지 마!"` 대사로 막고 문 앞 1~2칸에서 재료를 건네게 했으며, 재료는 `사냥 전리품(meat/hide)` + `뒤틀림 핵 또는 마을 주민의 무작위 팔다리 1곳(금·귀금속·특수 재질 600냥 / 화강암·돌 등 일반 300냥 또는 호감 45+ 인연)`으로 구성했다. 제작 중 6시간 동안은 `glowers`로 재질 고유 형광빛이 공방에서 새어 나오며, 48시간 기한 초과로 반쯤 뒤틀린 장인은 5대 욕구(먹이)나 사흘 이슬로 진정시키면 `rescueHalfTwisted()`를 통해 원래 인간 NPC(`G.npcs`)로 되돌아와 구출된다.
- **트라우마 누적(`trauma`)과 여관 난동·우발적 뒤틀림 연쇄 (`Tantrum Spiral`) · 2026-12-06 · 커밋됨(`fe836bb`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [core/types.ts](../src/game/core/types.ts)(`Npc.trauma`·`traumaCorpseDay`·`Foe.needTier`), [units/people.ts](../src/game/units/people.ts) `addTrauma()`·`npcDie()`(유족·친지 트라우마), [units/npcAI.ts](../src/game/units/npcAI.ts)(방치 시체 목격 시 하루 1회 `+15`), [village/economy.ts](../src/game/village/economy.ts) `settle()`(굶주림/보온석 체납 누적 및 평온일 완화)·`export twistNpc(a, 'tantrum')`, [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `stepTavernVisit()`·`handleTavernTantrum()`, [player/actions.ts](../src/game/player/actions.ts)(우발 뒤틀린 마을 사람 5대 욕구 먹이 길들이기·사흘 이슬/유물 진압·합동 제압), [ui/recordPanel.ts](../src/game/ui/recordPanel.ts)(`[심신]` 상태 표시), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts).
  - *왜 이 방식인가*: 가족 사망·시체 방치 목격·식구의 여관 탕진·굶주림·겨울 보온석 체납이 `Npc.trauma`로 쌓여, `75` 이상이면 여관 모임(`stepTavernVisit`)에서 술집 난동을 일으켜 주변 손님에게 폭행·트라우마 전염(`+14`)을 일으키고 `85~95+`에선 1단계 변환 제어에 실패해 여관 한복판에서 뒤틀려 버린다(`twistNpc('tantrum')`). 평화로운 날에는 `settle()`과 정상 여관 대화로 완화되므로 일반 마을이 이유 없이 붕괴하지 않으며, 플레이어는 뒤틀린 주민에게 5대 욕구 먹이 주기(`needTier 1~3`)·사흘 이슬/유물 진압·경비/사냥꾼 합동 제압 중 하나를 고를 수 있다.
- **실물 경제 동적 시세 + 공급 위기 · 여관/공방 납품 & 상단 중개 · 2026-12-06 · 커밋됨(`8e6910a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [core/types.ts](../src/game/core/types.ts)(`SupplyCrisis`), [core/state.ts](../src/game/core/state.ts)(`G.shortage`·`G.crisis`·`G.lastCrisisDay`), [rules/trade.ts](../src/game/rules/trade.ts) `refreshVillageShortages()`·`sellPrice()`·`directDeliveryPrice()`·`deliverGoodToHouse()`·`resolveSupplyCrisis()`, [village/events.ts](../src/game/village/events.ts) `stepSupplyCrisis()`, [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts)(`곰` 위기 사냥 차질·여관 식재료 품절 기록), [combat/fieldCombat.ts](../src/game/combat/fieldCombat.ts)·[combat/combat.ts](../src/game/combat/combat.ts)(곰·도적 소탕 시 위기 즉시 해소), [ui/storePanel.ts](../src/game/ui/storePanel.ts)(품귀 태그/위기 안내), [player/actions.ts](../src/game/player/actions.ts)(여관·대장간·재봉점 직거래 납품, 상단 도매 묶음, 굶거나 보온석 못 낸 가구 식량·돌값 대납), [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: `houses`·`generalStore`·`innH`의 실제 재고(`goods`·`forSale`·`pantry`)와 진행 중인 공급 위기(`bear`·`bandit`·`drought`)를 매일 집계해 `G.shortage` 시세표(`보통` / `품귀 +50%` / `급구 ×2`)를 갱신하도록 연결했다. 플레이어가 직접 사냥해 얻은 `meat`·`hide`나 무역주 상단에서 도매로 구한 물자를 잡화점에 할증 매각하거나 여관·대장간·재봉점에 정가+품귀 할증으로 직접 납품하고, 곰/도적을 처치해 공급 위기를 해결하며 굶거나 보온석이 없는 가구를 구휼하는 해결사/중개자 루프를 완성했다.
- **철의 기사·전투원·사냥꾼 곰 교전/포상 밸런스 & 철의 기사 랜덤 기사 초상화 · 2026-12-06 · 커밋됨(`8e6910a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [units/npcAI.ts](../src/game/units/npcAI.ts) `stepNpc()`(`isIronKnight`·`FIGHTERS` 교전, `숲 사냥꾼` 비번 중 `predator` 추적 `maxD = 65`·`meleeStand` 근접 반격·`!isF` 도망 억제), [units/foes.ts](../src/game/units/foes.ts) `makeBear()`(`hp: 15, dmg: 3, hit: 0.5`), [combat/attacks.ts](../src/game/combat/attacks.ts) `IRON_KNIGHT`(`단조 일격`), [combat/combat.ts](../src/game/combat/combat.ts) `mkFighter()`·`canFight()`, [combat/fieldCombat.ts](../src/game/combat/fieldCombat.ts) `ANIMAL_DROP`(`hunterBounty` 곰 `4`·큰사슴 `3`·짐승 `2`·여우/오소리/뱀/들개/다람쥐 `1`)·`IRON_KNIGHT`·`foeAttack()` 방어/빗겨냄 보정, [ui/portrait.ts](../src/game/ui/portrait.ts) `candidatesForJob()`(`IRON_KNIGHT` → `['knight', 'teacherKnight']`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts).
  - *왜 이 방식인가*: `철의 기사`(`job: '교사'`)가 `FIGHTERS`에 없어 곰을 보고 도망(`flee2`)치던 문제와, 비번 `FIGHTERS`까지 곰을 피해 달아나던 구조를 고쳤다. `철의 기사`와 `기사`·`경비` 등 전투 직업은 가까운 위협에 맞서 싸워 곰(`hp 15`)을 이길 수 있고(일반 비전투 주민인 `강꾼`·`대장장이` 등은 약하므로 계속 대피/도망), `숲 사냥꾼`은 비번/채집 중에도 마을 외곽에 곰이 스폰되면(`maxD = 65`) 찾아가 사냥하며 포상금은 야생동물 균형에 맞춰 조정했다(`곰 4냥`, `큰사슴 3냥`). `ui/portrait.ts`의 하드코딩 `iron-knight-portrait.png` 분기를 제거해 `art/portraits/`의 `knight`·`teacherKnight` 풀에서 시드별 무작위 배정되게 바꿨다.
- **드워프 포트리스식 여관 모임 (`tavern`) & 성향별 소비/탕진 갈등 · 2026-12-06 · 커밋됨(`8e6910a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [units/leisure.ts](../src/game/units/leisure.ts) `isRecklessTavernGoer()`·`tavernCashReserve()`·`tavern` 후보, [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `stepTavernVisit()`, [units/schedule.ts](../src/game/units/schedule.ts)(`tavernFloorT`), [units/npcAI.ts](../src/game/units/npcAI.ts), [village/lifeStories.ts](../src/game/village/lifeStories.ts)(`'여관 안'`), [core/types.ts](../src/game/core/types.ts)(`Npc.tavernSlot`), [render/sprites.ts](../src/game/render/sprites.ts)(`tavern: 'CHAT'`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts).
  - *왜 이 방식인가*: 일과 후 저녁(`17~21시`)이나 비/눈 오는 날에 주민들이 `innH`(현 `중앙 여관`, 과거 `주택가 여관`)로 모여 어울리게 했다. **건실한 주민**은 집 보유 현금이 `겨울 보온석(또는 식량) 최소 여유금(tavernCashReserve) + 음식값`을 넘길 때만 `innH.goods`(`stew` 5냥/`bread` 4냥)를 사 먹고, 여유가 모자라면 여관에서 이야기만 나누며 돈을 아낀다. 반면 **생존본능(`자기보호 < 40`)과 가족 유대(`의리 < 40`)가 모두 낮은 방탕형 주민(`isRecklessTavernGoer`)**은 살림이 빠듯한데도 여관에 끌려 혼자 돈을 써 버려 집안 원성(`recordMutualAction` `tavern` · `rumor` · `todayLog`)을 사고 실제로 식구들이 굶거나 겨울 보온석을 못 내게 된다.
- **전체 게임 구조 4대 보강 (실물 경제 완결 · 인벤토리 핫바/단축키 · 플레이어 활/전리품/밤샘 피로 · E2E 테스트/청크 분리) · 2026-12-06 · 커밋됨(`447a8bd`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/farmEconomy.ts](../src/game/village/farmEconomy.ts) `buySeedsAtMarket()`·`initEconomy()`, [player/actions.ts](../src/game/player/actions.ts) `shop()`·`villageGoodStock()`, [player/needs.ts](../src/game/player/needs.ts) `playerWork()`, [ui/hud.ts](../src/game/ui/hud.ts) `drawHotbar()`, [ui/input.ts](../src/game/ui/input.ts)(`i` 키), [ui/panels.ts](../src/game/ui/panels.ts) `openBag()`, [ui/bagPanel.ts](../src/game/ui/bagPanel.ts) `storeAtHome()`, [combat/attacks.ts](../src/game/combat/attacks.ts) `playerAttacks()`(`bow`), [combat/fieldCombat.ts](../src/game/combat/fieldCombat.ts)·[combat/combat.ts](../src/game/combat/combat.ts)(동물 `meat`·`hide` 전리품), [player/stamina.ts](../src/game/player/stamina.ts)(`02~04시` 매시간 피로), [vite.config.ts](../vite.config.ts)(`manualChunks`), [scripts/test-gameplay.ts](../scripts/test-gameplay.ts)(`npm run test`).
  - *왜 이 방식인가*:
    1. **실물 경제 완결**: 농가가 씨앗을 살 때(`buySeedsAtMarket`) 낸 돈이 `generalStore.money`로 들어가게 해 잡화점 자금이 마르지 않게 했고, 여관(`innH`)과 장터 상인에 첫날 기본 `goods`를 채워 `상인`·`제빵사`·`여관 주인`·`조리사` 구매 시 실제 마을 재고가 차감되고 그 집 금고에 돈이 들어가게 연결했다(`무역주 상인`은 외지 재고). `playerWork()` 밭일 품삯도 밭 주인/`lordH`에서 출금하고 강가는 `exported`로 집계한다. `[소지품]`에 `[집에 두기]` 버튼을 더해 식량을 `P.home.pantry`/`goods`에 보태 가족 식사와 호감도에 연결했다.
    2. **인벤토리/UI 개선**: 핫바 오른쪽에 `[소지품 빠른 칸]`(`slot-bag`, 마지막 획득 물품 아이콘 + 총 개수)과 `I` 키 단축키를 추가해 4칸 밖 물건(빵·고기·활·작물)을 즉시 확인·열 수 있고, 모바일 조이스틱 표시 시 `[농사]`/`[기록]` 버튼 겹침을 막았다.
    3. **플레이어 활·전리품·밤 피로**: `숲 사냥꾼`과 `무역주 상인`에게 `사냥활`(`bow`, 35냥)을 구하면 플레이어도 턴제 전투에서 `[활 쏘기]`(사거리 4)를 쓸 수 있고, 곰·사슴·여우 등 야생동물 처치 시 `meat`·`hide`가 `P.inv`에 들어온다. 새벽 `02·03·04시` 매시간 수면 부족 피로(`6`)가 빠지도록 바꿨다.
    4. **테스트 & 번들**: `npm run test` (`scripts/run-tests.mjs` → `scripts/test-gameplay.ts`)로 주요 플레이/경제/전투/초상화/아이콘/수면 정지/프롤로그를 일괄 검증하고, `vite.config.ts`에서 `phaser`와 `portraits` 청크를 분리했다.
    5. **수면(Z) NPC 이동 버그 수정**: [npcAI.ts](../src/game/units/npcAI.ts)에서 `21시` 등 수면 시각이 되자마자 침대 도착 전에도 `n.key = 'sleep'`이 찍혀 `Z` 말풍선과 "잠든 숨소리만 들린다" 상태로 걸어가던 문제를 고쳤다. 침대(`anchor`, 거리 ≤ 1)에 닿기 전엔 `goSleep`('잠자리에 들러 간다')으로 걷고, 도착 후에만 `n.key = 'sleep'`이 되어 그 자리에서 멈춘다([sprites.ts](../src/game/render/sprites.ts) `iconFor()`도 이동 중 `Z` 차단).
- **잡화점 수확물 매입 → 장터 판매자 연결 · 2026-12-06 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [rules/trade.ts](../src/game/rules/trade.ts) `buySeeds()`·`sellItem()`, [village/farmEconomy.ts](../src/game/village/farmEconomy.ts) `STORE_INITIAL_MONEY`·`initEconomy()`·`ensureEconomyInitialized()`·`marketOffersFor()`, [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `buyGoodFromVillage()`·`buyGrainFromVillage()`, [ui/storePanel.ts](../src/game/ui/storePanel.ts).
  - *왜 이 방식인가*: 기존 `rules/trade.ts sellItem()`은 플레이어가 판 작물을 어디에도 쌓지 않고 허공에서 `G.money`를 찍어 주던 구조였다. 잡화점(`generalStore`)에 초기 운영 자금(`STORE_INITIAL_MONEY = 60냥`, 구 세이브도 `ensureEconomyInitialized()`에서 복구)을 부여하고, 씨앗 판매(`buySeeds`) 수익은 `generalStore.money`로 들어가며, `sellItem()`은 `generalStore.money`가 감당하는 범위에서만 수확물을 사들여 **`generalStore.forSale`에 장터 매물로 올리고**(`seeds`/`goods` 품목은 각각 `generalStore.seeds`/`goods`), `farmEconomy.ts marketOffersFor()`와 `tradeEconomy.ts` 원곡/물품 구매 대상에 `[...houses, generalStore]`를 포함시켜 주민이 장터에서 잡화점 매물을 사서 집으로 나르고 21시 저녁 식사로 먹도록 연결했다. `[팔기]` 창에도 잡화점 보유 금고(`generalStore.money`)와 한도 내 매각 가능 여부가 표시된다.
  - *확인*: `npx tsc -b`, `npx eslint src/game`, `npm run build`, `npm run sim -- --days 1 --seeds 412 --verify`, Node 검증(플레이어 밀 3개 매각 → `generalStore.money` 차감 및 `generalStore.forSale.wheat = 3` → 주민 `marketOffersFor`/`buyFoodAtMarket` 구매·`carry` 운반·`generalStore.money` 회수·저녁 식사 `hunger = 0`) 모두 통과.
- **새벽 워프 제거 · 야생동물 & 사냥꾼 활 · 의원 초상화 · 상인 빵/인벤토리 아이콘 · 2026-12-06 · 커밋 전 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [player/stamina.ts](../src/game/player/stamina.ts) `tickStamina()`·`passOut()`, [world.ts](../src/game/world.ts), [assets.json](../assets.json)(`bowBack`·`bowFront`·`bowArrow`, `bear`·`snake`·`moose`·`fox`·`badger`·`squirrel`, `recipes`·`ingredients`·`leatherwork`·`itemBread`~`itemTool`), [map/map.ts](../src/game/map/map.ts)(`forestT`·`wildT`), [map/traces.ts](../src/game/map/traces.ts)(`DecalKind`), [units/foes.ts](../src/game/units/foes.ts) `spawnWildlife()`·`PREDATOR_KINDS`, [units/people.ts](../src/game/units/people.ts) `FIGHTERS`, [units/schedule.ts](../src/game/units/schedule.ts), [units/npcAI.ts](../src/game/units/npcAI.ts), [combat/attacks.ts](../src/game/combat/attacks.ts), [combat/effects.ts](../src/game/combat/effects.ts) `bow`, [combat/fieldCombat.ts](../src/game/combat/fieldCombat.ts), [combat/encounters.ts](../src/game/combat/encounters.ts), [render/sprites.ts](../src/game/render/sprites.ts), [render/ground.ts](../src/game/render/ground.ts), [render/render.ts](../src/game/render/render.ts), [village/households.ts](../src/game/village/households.ts)(`의원` `gender: 'F'`), [ui/portrait.ts](../src/game/ui/portrait.ts), [player/inventory.ts](../src/game/player/inventory.ts)(`ITEM_NAMES`·`removeItem`), [player/actions.ts](../src/game/player/actions.ts) `shop()`, [rules/trade.ts](../src/game/rules/trade.ts), [ui/itemIcons.ts](../src/game/ui/itemIcons.ts), [ui/pixelIcons.ts](../src/game/ui/pixelIcons.ts), [ui/bagPanel.ts](../src/game/ui/bagPanel.ts).
  - *왜 이 방식인가*:
    1. **새벽 워프 제거**: 02:00에 `G.passOut = true`로 집 침대 워프·강제 아침 스킵을 부르던 `tickStamina()`를 수정해, 제자리에서 기력 10만 소모되고 밤 시간대가 자연스럽게 이어지도록 바꿨다.
    2. **야생동물 & 사냥꾼 활**: Minifantasy Wildlife의 선공 동물(`곰` `bear`, `독사` `snake`)과 비선공 동물(`큰사슴` `moose`, `여우` `fox`, `오소리` `badger`, `다람쥐` `squirrel`)을 `forestT`·`wildT`와 황무지 조우(`encounters.ts`), 기존 세이브 복구(`save.ts`)에 넣었다. `숲 사냥꾼`을 `FIGHTERS`와 `forest` 순찰 일과(`duty: 1`)에 넣고, `숲 사냥꾼`·`헌터` 모두 Minifantasy `Shot_bow_b/f.png` + `Shot_Bow_Projectile.png` 화살 투사체(`effects.ts` `'bow'`, 지도 위 필드 전투 `fieldCombat.ts`·`render.ts` 포함)로 사거리 4칸에서 `곰`·`독사` 등 선공 짐승을 우선 사냥하게 했다.
    3. **의원 초상화**: 기존 시드(412)에서 의원이 남성·57세(`> 55`)로 태어나 `elder` 노인 초상화로 덮어씌워지던 문제를 고쳤다. `households.ts`에서 `의원`을 `gender: 'F'`로 지정해 `1a717696_*` 붕대 든 의원 초상화를 쓰게 하고, `portrait.ts`에서도 `의원`은 55세가 넘어도 `elder`가 `physician`을 덮어쓰지 않도록 막았다.
    4. **상인 빵·전체 아이템 인벤토리 & 아이콘**: `actions.ts shop()`이 `'먹을 것을 산다'`로 즉시 소모해 버리고 `P.inv`에 넣지 않던 구조를 고쳐, `상인`·`무역주 상인`·`제빵사`·`여관 주인`·`조리사`에게 산 `빵`·`고기`·`우유`·`달걀`·`밀가루`·`따뜻한 식사`가 `P.inv`에 들어가도록 바꿨다. `Minifantasy_CraftingAndProfessions2Recipes/Ingredients/Leatherwork/Tools`에서 `GOODS` 10종 전체 8×8 아이콘(`itemBread`~`itemTool`)과 `hair` 도트 아이콘을 연결하고, `rules/trade.ts` 되팔기와 `ui/bagPanel.ts` 설명·`[먹기]` 버튼까지 붙였다.
  - *확인*: `npx tsc -b`, `npx eslint src/game`, `npm run build`, `npm run sim -- --days 1 --seeds 412 --verify`, Node 통합 검증(`02:00` 무워프, 6종 야생동물 스폰, `숲 사냥꾼` 3칸 활 사격 곰 처치, 60세/여성 `의원` 붕대 초상화 유지, 32개 전 품목 `hasItemIcon === true`, `빵` 인벤토리 적재/되팔기 값 검증) 모두 통과. 브라우저 실제 클릭 화면은 직접 확인하지 않았다.
- **주인공 초상화·메뉴 표시 및 Minifantasy UI 적용 · 2026-12-06 · 커밋 전 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [ui/portrait.ts](../src/game/ui/portrait.ts)(`PLAYER_PORTRAIT_FILES` 남 `cece1e86..._0.png`·여 `ec43d765..._0.png`), [ui/panels.ts](../src/game/ui/panels.ts) `drawMenu()`·`drawPlayerPortraitBox()`·`drawTextPanel()`, [ui/hud.ts](../src/game/ui/hud.ts) `drawClock()`·`drawStamina()`·`drawToast()`·`drawCombatTargetCard()`, [ui/recordPanel.ts](../src/game/ui/recordPanel.ts), [ui/choice.ts](../src/game/ui/choice.ts), [assets.json](../assets.json)(`panelOrnate`·`hpFillYellow`·`iconMap`·`iconFood`·`iconGamepad`·`iconHeart`).
  - *왜 이 방식인가*: `art/portraits/미형 캐릭터 (같은 반 친구, 주요 인물)/`의 남·여 주인공 전용 초상화를 `PLAYER_PORTRAIT_FILES`로 지정해 학생 NPC 풀과 겹치지 않게 분리했다. `[메뉴]` 왼쪽에 주인공 초상화 카드(이름·신분·재질/단계·소지금)를, `[내 정보]` 오른쪽 위에도 초상화 액자를 추가해 언제든 주인공 초상화를 볼 수 있게 했고(`menu` 오버레이 슬롯은 닫히거나 대화·엔딩이 열리면 숨김), 왼쪽 위 시계/날씨/기력 막대(`hpFrame` + `hpFillGreen`/`hpFillYellow`/`hpFillRed` + `iconStamina`), 왼쪽 아래 최근 기록(`panelBar`), 대화/인물 기록/전투 적 초상화 테두리(`panelOrnate` + `corners`), 메뉴 아이콘(`iconMap`·`iconFood`·`iconGamepad`)까지 기존 Minifantasy UI 시트를 활용해 통일했다.
  - *확인*: `tsc -b`, `eslint src/game`, `npm run build`, `npm run sim -- --days 1 --seeds 412 --verify` 통과. 실제 브라우저 화면에서의 레이아웃은 직접 확인하지 않았다.
- **잡화점 3교대·초기 일과 경로 복구 및 곡식 도둑 실물 이동·운반 · 2026-12-06 · 커밋 전 · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [units/people.ts](../src/game/units/people.ts) `addShopFamily()`, [village/households.ts](../src/game/village/households.ts)(`수레 공방` `상인` `shift` 제거), [units/schedule.ts](../src/game/units/schedule.ts) `shopPlan()`(`prep`)·`initNpcPlans()`, [initVillage.ts](../src/game/initVillage.ts), [prologue/ch6.ts](../src/game/prologue/ch6.ts), [units/npcAI.ts](../src/game/units/npcAI.ts), [save.ts](../src/game/save.ts)(`shiftedMerchants` 구 세이브 마이그레이션), [village/lifeStories.ts](../src/game/village/lifeStories.ts)(잡화점 식구 `JOB_STORIES`), [core/types.ts](../src/game/core/types.ts)(`CarryBundle['purpose']` `'steal'`·`TheftState`), [village/economy.ts](../src/game/village/economy.ts) `steal()`·`theftPlanFor()`·`stepTheft()`, [village/farmEconomy.ts](../src/game/village/farmEconomy.ts) `carryPlanFor()`.
  - *왜 이 방식인가*: `51dad17`에서 16가구 60명(`HOUSEHOLDS`)을 도입할 때 `initPeople()`의 `addShopFamily()` 호출이 빠지고 `수레 공방` `상인` 2명에게만 `dawn`/`day` 교대를 맡겨 ① 밤(`17~23시`) 교대원이 0명이 되고 ② `상인`이 `DAYOFF_JOBS`에 걸려 쉬는 날 계산대를 비웠으며 ③ `initVillage()`·`startChapter6()`이 `n.key`만 채우고 `retarget()`을 부르지 않아 06시 시작 직후 새벽 교대원이 집에서 출발하지 못했다. `addShopFamily()`(새벽 안주인·낮 주인·밤 아들)를 `initLifeStories()` 직전에 복구하고, `수레 공방` 상인은 장터 전담으로 되돌렸으며, `shopPlan()`에 교대 2.5시간 전 복귀(`prep`)와 `initNpcPlans()`(초기·6장 전환 시 즉시 `retarget()`)를 추가해 `05~23시` 전 시간대 교대 공백을 없앴다. 또한 `economy.ts steal()`을 즉시 수치 이동에서 실제 행동으로 바꿔, 밤 23시 도둑이 피해 집 곳간 내부까지 걸어가 곡식을 `n.carry`(`purpose: 'steal'`) 자루에 담아 들고 집으로 돌아오게 했고, 35% 적발 시 밖으로 나와 걷다(또는 경비병 근처에서) 잡혀 훔친 곡식·돈을 피해 집에 돌려주고 이틀간 초소에 갇히도록 했다.
  - *확인*: `tsc -b`, `eslint src/game`, `npm run build`, `npm run sim -- --days 1 --seeds 412 --verify`, `npm run sim -- --days 30 --seeds 412 --daily`, Node 검증(`free` 2·6일차·`ch6` 4일차 `09:32/13:00/19:00` 계산대 전원 배치, `save.ts` 구 세이브 복구, 곡식 도둑 피해 집 진입·자루 운반 귀가 성공 및 적발 반환/투옥) 모두 통과.
- **주민·적 AI 개선 (추격·우회·가까운 건물 은신·문 부수기) · 2026-12-06 · 커밋됨(`a5ebbc1`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [map/doors.ts](../src/game/map/doors.ts)(`DOOR_MAX_HP = 12`·`foePass`·`damageDoor`), [map/path.ts](../src/game/map/path.ts) `clearLine()`(온전한 `DOOR` 시선 차단), [units/foes.ts](../src/game/units/foes.ts) `pickFoeTarget()`·`moveFoeToward()`·`updateFoe()`, [units/npcAI.ts](../src/game/units/npcAI.ts) `bestShelterOption()`·`escapeStep()`·`stepFighterToward()`·`stepNpc()`, [units/schedule.ts](../src/game/units/schedule.ts) `retarget()`, [core/state.ts](../src/game/core/state.ts) `G.doorHp`, [world.ts](../src/game/world.ts) 07시 문 수리, [save.ts](../src/game/save.ts), [render/ground.ts](../src/game/render/ground.ts)(금 간/부서진 문 타일).
  - *왜 이 방식인가*: 적이 `humans()`(실내 즉시 제외)·거리 최소 타겟 고정·욕심쟁이 1칸 `stepToward` 때문에 접근 불가 대상 앞에서 제자리에 갇히거나 장애물·문 앞에서 멀뚱멀뚱하던 문제를 고쳤다. 도달 가능한 대상을 BFS로 우선 고르고 `Foe.path`·`targetPos`·`chaseUntil`로 우회 추격하며, 시야 안에서 건물 안(`enteredAt`)으로 들어간 상대를 쫓는 사나운 적은 문까지 달려가 내구도 12를 깎아 부순 뒤 실내로 들이닥친다. 주민은 먼 집으로 적을 관통해 달아나거나(`flee2`) 길 막힘으로 제자리에 굳지 않고, `인정·의리·연방신뢰·자기보호·사교성`과 경로 안전을 따져 **초소 알림(`alarm`) · 가까운 안전 건물 은신(`hide`) · 위험 반대편 회피(`escapeStep`)** 중 가능한 최선책을 택한다.
  - *확인*: `tsc -b`, `eslint src/game`, `vite build`, `npm run sim -- --days 1 --seeds 412 --verify`, `npm run sim -- --days 30 --seeds 412 --daily`(59→57명, 최저 56, `meanMs: 3.05ms`), Node 재현 테스트 5종(위험 시 가까운 건물 은신, 목적지 막힘 회피 전환, 도달 가능·불가 동시 노출 시 타겟 전환, 벽 우회, 문 진입 목격→문 파손 진입, 성향별 알리기/숨기 분기) 모두 수정 전·후 비교 통과.
- **주민 6성향 · 일상 관계 누적 · 뒤틀린 자 `Nightmare_Creatures` 교체 · 2026-12-06 · 커밋됨(`1b6f612`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [core/types.ts](../src/game/core/types.ts)(`TraitName` 6종·`NpcRel`·`LifeRecord.rels`), [units/relations.ts](../src/game/units/relations.ts)(`TRAIT_LABEL`·`TRAIT_TXT`), [save.ts](../src/game/save.ts)(구 5성향 마이그레이션 + ID 해시 기반 고정 `사교성`), [village/lifeStories.ts](../src/game/village/lifeStories.ts) `stepNpcSocial()`·`maybeHelpInEncounter()`·`recordMutualAction()`, [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `stepClinic()`, [units/leisure.ts](../src/game/units/leisure.ts), [units/npcAI.ts](../src/game/units/npcAI.ts), [units/dialogue.ts](../src/game/units/dialogue.ts), [assets.json](../assets.json)·[render/sprites.ts](../src/game/render/sprites.ts)·[render/ground.ts](../src/game/render/ground.ts)(`shifted`·`observer`·`stalker`).
  - *왜 이 방식인가*: `양심`→`인정`, `유대`→`의리`, `세뇌`→`연방신뢰`, `생존`→`자기보호`로 의미가 겹치지 않게 정리하고 `사교성`을 추가했다. 단순 이름 치환이 아니라 의사 진료(`stepClinic`—낯선 빈곤층엔 `인정`+`자기보호`, 친구/인연엔 `의리` 적용), 비상 신고(`npcAI`—오랜 인연은 `의리`로 뒤틀린 주인공을 눈감아 줄 수 있음), 여가 나눔(`leisure care` 및 `neighborOf` 친구 우선 방문)까지 맥락 판단으로 재구성했다. 기존 20시 무작위 연애는 없애고 매 20분(`stepNpcSocial`) 실제로 2칸 안에 겹친 여유 주민만 `사교성` 확률로 말을 걸며 3시간 쿨다운·1슬롯 1회 처리로 시간 누적/중복 기록을 막았다. 도움·거절·우정·연애 모두 양쪽 `rels`와 `events`에 각자 입장으로 남고 `transferLifeToTwisted`로 뒤틀린 뒤에도 유지된다. 뒤틀린 자 시트는 `Minifantasy_Nightmare_Creatures_v1.1`의 `Shifted`·`Observer`·`Stalker`(`Crawl`) 32×32 3종으로 통일하고 `DARK_BODY`에 등록했다. (`main` 합치기 전 `npm run deploy:assets` 필요)
  - *확인*: `npm run assets`(1416개 복사), `tsc -b`, `eslint src/game`, `vite build`(2.70s), `npm run sim -- --days 1 --seeds 412 --verify`, Node E2E 검증 6종(플레이어 부재 5일 관계/우정 누적, 인정↓ 의리↑ 방앗간 일꾼 거절/도움/뒤틀림 이관, 구 5성향 마이그레이션·사건 저장/불러오기, 의사 인정·의리 진료 분기, 야생 뒤틀린 자+전투 기록 창 열기/닫기 턴·메타 불변) 모두 통과.
- **실물 경제 3단계 (차등 주세 · 공공 봉급 · 보온석 수금 · 흙꾼/강꾼/품꾼 실물화) · 2026-12-06 · 커밋됨(`6634607`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `assessHouseTax()`·`stepProvinceTreasury()`·`stepEarthAndRiverWorkers()`·`stepPublicPayroll()`, [village/federation.ts](../src/game/village/federation.ts) `collectTax()`, [village/economy.ts](../src/game/village/economy.ts) `settle()`(임시 `baseWage` 완전 제거), [core/state.ts](../src/game/core/state.ts) `G.econStats`(`taxCollected`·`stipendPaid`), [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: 마지막까지 남아 있던 공공·치안·학교 직종과 보온석 관리인·흙꾼·강꾼·품꾼·헌터의 임시 외부 `baseWage`를 완전히 없애고 주 재정 순환으로 바꿨다. 08:30 `stepProvinceTreasury()`가 중앙주 무상학교·행정 교부금(18냥)을 `lordH`(영주 집)에 넣고, 5일마다 `세금 실무자`가 보유 땅·가축·등급 기준(`assessHouseTax()`, 판매대금 비과세) 차등 주세를 걷는다. `federation.ts collectTax()` 역시 균일 6냥 대신 차등 주세를 걷어 1/4은 연방세, 3/4은 `lordH`에 귀속시킨다. 18:00 `stepPublicPayroll()`이 `lordH` 금고에서 `경비대장`(5)·`경비병`(4)·`교사`(4)·`헌터`(1)·비수기 `보온석 관리인`(3) 봉급/수당을 실지급하며(금고 고갈 시 체불), 겨울 밤 21시 `settle()`에서 각 가구가 낸 보온석 값 중 1냥은 `보온석 관리인` 집 수수료로 정산된다. 14:30 `stepEarthAndRiverWorkers()`로 `흙꾼`(남은 흙 보수)·`강꾼`(강물 원석 채취 판매)·`농사 품꾼`(일감 빈날 심부름)까지 실물 수입으로 전환했다.
  - *확인*: `tsc -b`, `eslint src/game`, `vite build`(331모듈), `npm run sim -- --days 1 --seeds 412 --verify`, `npm run sim -- --days 30 --seeds 412 --daily`(59→60명, 최저 56명, 최대 굶은 집 2, `lordH` 120→117냥, `taxCollected: 387`, `stipendPaid: 503`, `servicePaid: 1003`, `exported: 1395`) 모두 통과.
- **실물 경제 2단계 (가축 · 전문직 생산 · 가공 · 상거래) · 2026-12-06 · 커밋됨(`7767b7a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/goods.ts](../src/game/village/goods.ts)(10종 품목 카탈로그·식용 소비), [village/tradeEconomy.ts](../src/game/village/tradeEconomy.ts) `stepTradeEconomy()`(06:30~17:30 가축·사냥·방앗간·여관·운반·상인·재봉·대장간·목수·의원·수출), [village/economy.ts](../src/game/village/economy.ts) `baseWage()`, [village/farmEconomy.ts](../src/game/village/farmEconomy.ts) `eatDinnerFromPantry()`·`houseEconomySummary()`, [village/events.ts](../src/game/village/events.ts), [core/types.ts](../src/game/core/types.ts) `Building.goods`, [core/state.ts](../src/game/core/state.ts) `G.econStats`, [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: 1단계에서 농부만 실물 수확·판매로 살고 비농가 전문직은 `economy.ts baseWage()`의 임시 일당에 의존하던 구조를 실물 순환으로 바꿨다. 가축(닭→달걀, 소→우유, 양→양털)과 숲 사냥꾼(고기·가죽)이 1차 재료를 내고, 방앗간이 곡식을 사 `flour`를 빻아 `방앗간 일꾼`에게 실지불하며, 여관 `제빵사`·`조리사`가 `bread`·`stew`를 만들어 외지인(외부 냥 유입)과 주민에게 판다. `재봉사`(양털·가죽→방한복)·`대장장이`·`목수 겸 수레공`·`의원`(양심 65 미만이면 정가 3냥 미달 시 진료 거절, 양심 높을 때만 소액/무료 진료)·`운반꾼`·`상인` 모두 실제 재료비/수리비/진료비/운반비/중개 수수료를 가구 간 이체로 벌며, 해당 12개 전문직의 임시 `baseWage`는 `0`으로 껐다(공공·치안 직종과 흙꾼/헌터/품꾼만 3단계 전까지 유지). 36번 규칙에 따라 원곡(`등잔밀`) 자체는 수출하지 않고 수공업·가축/모피 산물과 외지인 여관 소비로만 외부 냥이 들어온다. `[사정]` 요약에 보유 생산품(`goods`)과 거래 내역이 함께 뜬다.
  - *확인*: `tsc -b`, `eslint src/game`, `vite build`(331모듈), `npm run sim -- --days 1 --seeds 412 --verify`, `npm run sim -- --days 30 --seeds 412 --daily`(59→61명, 최저 58명, 최대 굶은 집 2, `craftedGoods: 1047`, `tradedGoods: 341`, `servicePaid: 794`, `exported: 585`) 모두 통과.
- **인물 기록 초상화 선명화 & 6장 일반 주민 대화 허용 · 2026-12-06 · 커밋됨(`7767b7a`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [ui/portrait.ts](../src/game/ui/portrait.ts) `placePortraitOverlay()`·`candidatesForJob()`, [ui/recordPanel.ts](../src/game/ui/recordPanel.ts) `drawRecordPanel()`, [ui/hud.ts](../src/game/ui/hud.ts) `drawCombatTargetCard()`, [ui/panels.ts](../src/game/ui/panels.ts) `drawPanels()`, [prologue/ch6.ts](../src/game/prologue/ch6.ts) `hidingTalk()`.
  - *왜 이 방식인가*: 320×180 픽셀 캔버스에 미드저니 일러스트를 직접 축소해 그리면 저해상도 도트처럼 깨지므로, 대화창(`choice.ts`)과 동일하게 캔버스 위 정확한 화면 좌표에 DOM `<img>` 오버레이(`placePortraitOverlay`)를 올리고 창이 닫히거나 대화창·엔딩에 가릴 때 숨기도록 고쳤다. `recordPanel` 오른쪽 헤더 줄 잘림(`wrap` → `clip`)과 노년층 초상화 나이 기준(`> 360` → `> 55`)도 바로잡았다. 또한 6장(`ch6`)에서 일반 주민에게 말 걸기를 막던 `"눈을 피한 채 길을 비킨다"` 나레이션 분기를 제거해 부모·감시꾼 외 주민과는 정상 대화가 가능하게 했다.
  - *확인*: `tsc -b`, `eslint src/game`, `vite build`(2.73s), `npm run sim -- --days 1 --seeds 412 --verify` 모두 통과.
- **주민·연애·인물 기록 시스템 · 2026-12-06 · 커밋됨(`51dad17`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [core/types.ts](../src/game/core/types.ts)(`LifeRecord`·`LifeTie`·`LifeRomance`·`Foe.wounds`), [village/lifeStories.ts](../src/game/village/lifeStories.ts)(사연·양면 사건·자연 연애·뒤틀림 이전·야생 적 사연), [ui/recordPanel.ts](../src/game/ui/recordPanel.ts), [ui/hud.ts](../src/game/ui/hud.ts) `drawSelection()`·`drawOrderBar()`·`drawCombatTargetCard()`, [ui/portrait.ts](../src/game/ui/portrait.ts) `portraitOf()`, [combat/combat.ts](../src/game/combat/combat.ts) `applyDmg()`·`inspected`, [units/dialogue.ts](../src/game/units/dialogue.ts), [player/actions.ts](../src/game/player/actions.ts) `heartTalk()`.
  - *왜 이 방식인가*: 모든 주민과 뒤틀린 자·도적(`Foe.life`)에 인간 시절 이름·성별·직업·가족/동료 인연·날짜순 사건을 붙이고, 서로 다른 두 주민이 같은 과거 사건(`PAIR_STORIES`)을 각자의 시점으로 기억하게 했다. 마을 사람이 뒤틀리면(`economy.ts twistNpc()`, `classmate.ts twist()`) 기존 인간 시절 기록과 초상화를 그대로 `Foe.life`로 옮기고 가족·연인 기록에도 소식이 끊긴 날을 남긴다. 야생 뒤틀린 자/도적(`foes.ts`)도 생성 시점에 사람 시절 기록을 가진다. 탐험에서는 선택 카드 `[인물 기록]`, 전투에서는 왼쪽 위 적 초상화 카드나 위쪽 순서 표시줄을 한 번 눌러 행동·턴 소모 없이(메타 열람이므로 `n.met`·`P.notes` 불변) 과거 기록과 현재 부상 부위(`Npc.body`, `Foe.wounds`)를 바로 읽을 수 있다. 20시 마을 자연 연애(`stepVillageRomance`)와 대화 중 호감도 기반 다툼·화해(35+)·고백(60+) 장면을 추가했다.
  - *확인*: `tsc -b`, `eslint src/game`, `vite build`(2.78s), `npm run sim -- --days 1 --seeds 412 --verify`, `npm run sim -- --days 30 --seeds 412 --daily`(59→57명, 오류 0) 모두 통과. 브라우저에서 `[인물 기록]` 패널과 전투 적 카드 클릭 동선, 대화 선택지는 직접 클릭해 확인하지 않았다.
- **성별·직업별 초상화 배정 · 2026-12-06 · 커밋됨(`51dad17`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [ui/portrait.ts](../src/game/ui/portrait.ts) `classifyPortrait()`·`JOB_POOLS`·`portraitOf()`, [units/people.ts](../src/game/units/people.ts) `inferGender()`·`mk()`, [core/types.ts](../src/game/core/types.ts) `Gender`·`portraitSeed`, [save.ts](../src/game/save.ts).
  - *왜 이 방식인가*: `art/portraits/`의 `midjourney-prompts.md`와 파일명(`_man_` / `_woman_`, `one_forearm_and_hand_turn` 강꾼 등)을 기준으로 27개 역할×성별 풀을 나누고, `mk()`에서 성별(`gender`)과 일치하는 남/녀 이름과 `portraitSeed`를 부여했다. 같은 역할 풀에 비슷한 그림이 여럿이면 시드 기반으로 중복을 피해 무작위 배정하되 대화창마다 얼굴이 바뀌지 않게 캐싱한다. `out/`·`src/`·`(1).png` 중복본은 제외했고, `철의 기사` 전용 이미지와 1장 노란 장군 32×32 초상화는 유지했다.
  - *달라진 기존 플레이*: 마을 주민, 영주(`마을 영주 남작.png`), 학생, 경비병, 헌터, 상인, 공방/방앗간/여관/의원, 강꾼과 대화할 때 성별과 직업에 맞는 미드저니 초상화가 대화창에 뜬다.
  - *확인*: `tsc -b`, `eslint src/game`, `npm run sim -- --days 1 --seeds 412 --verify`, `vite build` 검증. 실제 브라우저 대화창에서 모든 직업 초상화 표시와 로딩 타이밍은 아직 직접 확인하지 못했다.
- **16가구 60명 · 가구별 자산/빈부 격차 1단계 · 2026-12-06 · 커밋됨(`51dad17`) · 브랜치 `feature/village-60`**
  - *어디부터 읽나*: [village/households.ts](../src/game/village/households.ts)(16가구 표), [map/map.ts](../src/game/map/map.ts) `houses`(기존 10채 + 6채), [map/furniture.ts](../src/game/map/furniture.ts)(추가 가구 침대), [units/people.ts](../src/game/units/people.ts) `initPeople()`, [village/farmEconomy.ts](../src/game/village/farmEconomy.ts) `initEconomy()`·`houseEconomySummary()`, [units/schedule.ts](../src/game/units/schedule.ts)(새 직업 일과), [village/shops.ts](../src/game/village/shops.ts) `atCounter()`, [village/judgment.ts](../src/game/village/judgment.ts), [prologue/ch3.ts](../src/game/prologue/ch3.ts).
  - *왜 이 방식인가*: 기존 `houses[0..9]`와 건물 ID(0..14) 순서를 깨지 않기 위해 tmx의 기존 건물 6채(`과수원지기 집`, `남문 농가`, `주택가 여관`, `창고지기의 집`, `마을 회관`, `정거장 숙소`)를 뒤에 붙여 16가구를 구성했다. 주인공 집(`houses[5]`)에는 어른 농부 2명만 두고 주인공을 그 집의 학생 1명으로 삼았다. 기둥의 집(`pillarH`)은 기둥 일가가 살해된 빈집(0명, `G.heir`도 무덤 처리해 `mystery.ts`가 경비대장 단서로 자연히 이어짐)으로 비우고, `장터 집`의 `보온석 관리인`을 `G.culprit`으로 유지했다. 잡화점 진열대 창(`atCounter`)은 `장터 집` 교대 상인(`shift`)에게도 열려 총 인원을 60명(NPC 59 + 주인공 1)으로 맞추면서도 기존 거래 UI가 그대로 동작한다. 2·3단계(실물 상거래·영주 세금/봉급) 전까지는 [village/economy.ts](../src/game/village/economy.ts) `baseWage`의 임시 일당으로 비농가 생계를 유지한다.
  - *달라진 기존 플레이*: 시작 마을 주민이 26명에서 59명(주인공 포함 60명)으로 늘고, 부농(밭 48칸·소/양/닭)·중농(24칸)·빈농/흙꾼(0~12칸, 초기 자금 4~6냥)·영주 집(마을 회관, 120냥) 등 가구별 형편 차이가 즉시 반영된다. [village/visitors.ts](../src/game/village/visitors.ts) `leaveCheck()` 이주를 제거해 야망이 높거나 기둥이 죽은 뒤에도 가구가 서쪽 길로 떠나지 않는다.
  - *확인*: `tsc -b`, `eslint src/game`, `npm run sim -- --days 1 --seeds 412 --verify`, Node 30일 시뮬레이션 검증 완료. 브라우저 화면·프롤로그 3장/4장 15명 학생 연출·실내 침대 위치는 아직 브라우저에서 직접 확인하지 못했다.
- **유물 설정 확정 · 코드 반영 전** · 일반·희귀는 부분 변환으로 만든 일회용, 영웅·전설은 전신 헌신으로 만든 유니크다. 잠든 유니크는 기둥이 손에 쥐어 깨운다. 팔찌 소모, 지팡이의 등급·소유·남은 힘과 옛 저장 처리는 [유물 설계](relic-design.md)를 본다.
- **잡화점 24시간 영업 · 세 식구 8시간 교대 · 어느 시작에서도 거래 · 2026-12-06 · 커밋 안 됨**
  - *바뀐 것*: 사용자 요청. [shopHours.json](../data/shopHours.json) 잡화점을 4~28시(24시간)로 바꿨다. `SHOP_SHIFTS`가 그 시간을 셋으로 나눠 안주인 4~12시, 주인 12~20시, 아들 20~4시에 계산대를 맡는다. [schedule.ts](../src/game/units/schedule.ts) `shopPlan()`은 자정을 넘는 교대·잠을 `inSpan()`으로 재고, `SHOP_SLEEP`은 제 차례가 아닐 때 자도록 안주인 20~4, 주인 0~8, 아들 8~16으로 바꿨다. [actions.ts](../src/game/player/actions.ts) `talk()`은 잡화점 거래(`atCounter`)를 이야기 대화(도망자 만남, 3장 교실, 사건 단서, 4장 추격, 6장 숨어 지내기)보다 먼저 본다. 그래서 프롤로그(어느 장부터 시작하든)와 자유 시작 모두에서 깨어 있는 식구에게 말을 걸면 진열대 창이 열린다. 전에는 6장 숨어 지내기 중 `hidingTalk()`이 식구의 말을 "눈을 피한다"로 가로챘다. 도망 중인(`fugitive`) 식구는 팔지 않는다.
  - *달라진 기존 플레이*: 식구 일과가 바뀌어 하루 재현 해시가 `c6d7bb35…`에서 `8287c5a8…`로 바뀌었다(재현은 일치). 3장 수업 중 교실 밖으로 못 나가는 것과 1·2장 회상처럼 걸을 수 없는 장면에서는 여전히 가게에 갈 수 없다.
  - *확인*: `tsc -b`, `eslint src/game`, 하루 재현 검증, 30일 시뮬레이션, Node에서 하루 48번(30분마다) 당번이 정확히 한 명이고 거래가 열리는지 확인했다(어긋남 0).
- **잡화점: 영업시간에 깨어 있는 식구면 누구나 판다 · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *바뀐 것*: 사용자 요청. [village/shops.ts](../src/game/village/shops.ts) `atCounter()`가 "계산대 당번(key `shop`)"이 아니라 "잡화점 식구 + 자고 있지 않음 + 잡화점 영업시간(`data/shopHours.json`, 당시 5~23시, 지금은 24시간)"이면 참이다. 쉬는 식구, 가게 밖에서 만난 식구에게 말을 걸거나 눌러도 진열대 창이 열린다. 영업시간이 아니거나 자는 중이면 보통 대화다. 계산대 너머 두 칸 닿기(`counterReach`)도 같은 조건을 따른다.
  - *확인*: `tsc -b`, `eslint src/game`, 하루 재현 검증(해시 그대로), Node에서 13시 쉬는 중·당번 → 열림, 13시 자는 중·4시·23시 반 → 안 열림.
- **잡화점 진열대 창·소지품 창·아이템 아이콘 · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: [ui/itemIcons.ts](../src/game/ui/itemIcons.ts) `drawItemIcon()`(아이콘 한 곳), [ui/storePanel.ts](../src/game/ui/storePanel.ts)(잡화점 창), [ui/bagPanel.ts](../src/game/ui/bagPanel.ts)(메뉴 → 소지품), [ui/panels.ts](../src/game/ui/panels.ts) `drawPanels()`.
  - *왜 이 방식인가*: 대화 선택지로 고르던 잡화점 거래를 스타듀밸리식 목록 창으로 바꿨다. [사기]·[팔기] 탭, 줄마다 칸·아이콘·이름·설명(제철/심는 철·가진 수)·값(주머니 아이콘). 줄을 누르면 하나, ×5·최대(팔기는 ×5·전부) 버튼, 팔기 탭에 "거둔 것 전부 팔기". 돈이 모자라거나 개수가 모자란 버튼은 흐려지고, 흐린 줄을 누르면 까닭이 아래에 뜬다. 창이 떠 있는 동안 세계가 멈춘다(`G.paused`, [main.ts](../src/game/main.ts) 멈춤 풀기 검사에 `storeOpen()`을 더했다). Esc·m·[닫기]로 닫는다. `village/shops.ts storeMenu()`는 이제 `openStore()`만 부르고 옛 선택지 함수(seedList·seedQty·bagList·sellQty)는 지웠다. 값 규칙은 그대로 `rules/trade.ts`다.
  - *아이콘*: [assets.json](../assets.json)에 Crafting and Professions 시트 셋(`potions`·`trinkets`·`weapons`)과 스프라이트 일곱(`itemDew`·`itemKnot`·`itemBracelet`·`itemWand`·`itemDagger`·`iconBag`·`iconPurse`)을 더했다. 씨앗은 작물 시트의 작물별 씨앗 봉투(다 자란 아이콘에서 56px 왼쪽), 하룻밤 씨앗은 해바라기 씨앗 봉투(88,24)를 빌렸다. 바람통 팔찌는 팔찌 그림이 없어 금빛 반지로 대신했다. 대역 인형은 맞는 그림이 없어 `ui/pixelIcons.ts` 손그림 그대로, 바꾼 머리카락은 그림이 없어 소지품 칸에 첫 글자만 찍는다. 핫바 유물 칸도 같은 `drawItemIcon()`을 쓴다.
  - *확인*: `tsc -b`, `eslint src/game`, 하루 재현 검증(해시 그대로), Node에서 그리기를 흉내 내어 진열대 열기(멈춤) → 줄 눌러 1개 사기 → ×5 → 팔기 탭 → 괭이 거절 문구 → 거둔 것 전부 팔기 → 닫기(멈춤 풀림), 소지품 칸 목록과 설명 줄, 320×180 화면 밖으로 나가는 글·칸이 없는지 확인했다. 브라우저에서 실제 그림은 직접 보지 않았다.
- **잡화점 거래 고침 · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *증상*: 사용자가 "물건이 안 사진다"고 했다. 원인 후보는 셋이다. (1) 식구를 넣기 전 저장을 불러오면 주민 목록을 통째로 덮어써서 식구가 없다. (2) 계산대 사람은 문에서 세 칸 안쪽, 탁자 너머에 서 있어서 들어와 선 칸에서는 두 칸 거리라 말이 안 닿는다. (3) 사람을 누르면 고르기만 된다.
  - *고친 것*: [save.ts](../src/game/save.ts)는 저장할 때 `shopFamily: true`를 남긴다. 이 표시가 없는 옛 저장을 불러오면 `units/people.ts addShopFamily()`로 식구를 채워 넣는다. 그 뒤 저장한 판은 식구가 죽었어도 되살리지 않는다. 계산대 사람은 같은 건물 안에서 두 칸까지 말이 닿는다(`village/shops.ts counterReach()`, `player/actions.ts talk()`, `ui/input.ts` 말 걸기 버튼). 계산대 사람을 누르면 말이 닿는 데까지 걸어가 바로 거래 창이 열린다(`ui/input.ts tapMap`). 다른 사람은 여전히 누르면 고르기만 된다.
  - *확인*: `tsc -b`, `eslint src/game`, 하루 재현 검증, Node에서 식구 없는 옛 저장 → 불러오기 → 식구 3명 생김(이름 겹침 없음) → 다시 저장·불러오기 → 여전히 3명, 문 입구 칸에서 [말 걸기] → 거래 창 열림. 브라우저에서 누르기는 직접 해 보지 않았다.
- **잡화점 거래 (씨앗 사기·작물 팔기·물건 팔기) · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: [rules/trade.ts](../src/game/rules/trade.ts)(값·사고팔기), [village/shops.ts](../src/game/village/shops.ts) `storeMenu()`·`atCounter()`(대화 메뉴), [actions.ts](../src/game/player/actions.ts) `talk()`.
  - *왜 이 방식인가*: 계산대에서 교대 중인 식구(key `shop`)에게 [말 걸기]를 하면 거래 창이 열린다. 주인만이 아니라 새벽 안주인·밤 아들도 같다. 메뉴는 [씨앗을 산다]·[거둔 작물을 판다]·[가진 물건을 판다]다. 씨앗은 다섯 작물 모두를 철과 상관없이 팔고, 지금 못 심는 씨앗에는 심는 철을 적는다. 개수는 1·5·10·가진 돈만큼 중에서 고른다. 작물은 `salePrice`, 씨앗은 `seedPrice`로 장터(`farmShop`)와 같은 값이다. 씨앗을 되팔면 절반(최소 1냥)을 받는다. 농사 도구는 다시 살 곳이 없어 받지 않는다(목록에 막힌 줄로 보인다). 규칙은 `G.money`와 `actor.inv`만 바꾸고 결과를 돌려주며, 기록과 다음 화면은 village/shops.ts가 맡는다. 하나를 사고팔면 같은 목록으로 돌아와 이어서 거래할 수 있다.
  - *아직 없는 것*: 잡화점 돈 주머니와 재고. 가게는 얼마든지 팔고 사들인다. 하룻밤 씨앗은 여기서 팔지 않는다(무역주 상단만). 핵·머리카락은 장터 상인에게 판다.
  - *게임 확인법*: 낮에 잡화점에 들어가 계산대 탁자 옆에 서서 주인에게 [말 걸기]. 씨앗 5개를 사서 돈과 가방이 줄고 느는지, 밭에서 거둔 작물과 씨앗을 팔아 보고, 괭이가 막혀 있는지 본다.
  - *확인 못 한 경우*: `tsc -b`, `eslint src/game`, 하루 재현 검증, 그리고 대화창을 시험용 가짜로 바꿔 Node에서 13시 주인에게 말 걸기 → 횃불옥수수 씨앗 5개 사기 → 분지무 5뿌리 팔기 → 거둔 것 전부 팔기 → 등잔밀 씨앗 1개 되팔기를 눌러 돈과 가방 숫자를 확인했다. 브라우저 대화창에서 글 길이와 쪽 넘김은 직접 보지 않았다.
- **가게 영업시간 팻말과 출입 · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: [shopHours.json](../data/shopHours.json), [rules/shops.ts](../src/game/rules/shops.ts), [village/shops.ts](../src/game/village/shops.ts), [place-shop-hours.mjs](../scripts/place-shop-hours.mjs), [federation.ts](../src/game/village/federation.ts) `checkIntrusion()`, [actions.ts](../src/game/player/actions.ts) `move()`, [input.ts](../src/game/ui/input.ts) `autoWalkTick()`.
  - *왜 이 방식인가*: 잡화점에 들어가면 식구가 "남의 집에 왜 들어와!" 하며 내보냈다. 가게도 살림집과 같은 무단 침입 규칙을 탔기 때문이다. 가게 19곳(잡화점, 빵집, 꽃집, 직물점, 씨앗 가게, 도자기점, 교역소, 대장간, 가죽·서쪽 공방, 찻집, 식당 둘, 목욕탕, 의원, 방앗간, 비행선 매표소, 여관 둘)의 시간을 JSON 한 곳에 두었다. 게임과 팻말 스크립트가 함께 읽고, 잡화점 교대도 그 시간을 셋으로 나눠 만든다. 팻말은 기존 갈림길 팻말 구조(`Signpost`)에 `hours` 종류를 더해 말 걸기·누르기·다가가기를 그대로 쓴다. 그림은 Towns 소품의 작은 글씨 안내판(2×2)이고, 문 앞 세 칸과 흙길은 막지 않는 풀밭·광장 칸에 세웠다. 수레 공방은 상인 식구의 살림집(`houses`)이라 가게로 치지 않았다.
  - *달라진 기존 플레이*: 영업 중인 가게는 마음대로 드나들고, 식구가 있으면 한마디 맞아 준다. 영업시간 밖에는 가게 문이 밖에서 잠긴다. 주인 없는 빈 가게도 밤에는 못 들어간다. 닫을 때 안에 있었으면 나올 수 있고, 깨어 있는 식구가 벌 없이 내보낸다. 가게 문 곁에 지나갈 수 없는 작은 팻말이 19개 생겼다.
  - *게임 확인법*: 낮에 잡화점 문으로 들어가 쫓겨나지 않는지 본다. 문 왼쪽 팻말에서 [말 걸기]를 하거나 팻말을 눌러 시간을 읽는다. 밤 11시 넘어 문으로 걸어가면 "문이 잠겨 있다"가 뜨는지 본다.
  - *확인 못 한 경우*: `tsc -b`, `eslint src/game`, 하루 재현 검증, 60일 시뮬레이션, Node에서 잡화점 출입 세 경우(13시 입장·환영, 23시 반 막힘, 닫을 때 안에 있다가 내보내짐)와 팻말 19개 모두 광장에서 걸어갈 수 있는지만 확인했다. 브라우저에서 팻말 그림과 대화창 글은 직접 보지 않았다. 시간표 숫자는 사용자에게 묻지 않고 정했다(JSON만 고치면 된다. 팻말 자리를 바꿀 때만 스크립트를 다시 돌린다).
- **잡화점과 세 식구 · 2026-12-06 · 커밋됨(`fc99114`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: 광장마을 tmx의 문 표식 `잡화점`(id 105, 문 칸 44,178), [map.ts](../src/game/map/map.ts) `generalStore`·`shopCounter`, [schedule.ts](../src/game/units/schedule.ts) `shopPlan()`·`SHOP_SHIFTS`, [people.ts](../src/game/units/people.ts) `initPeople()` 끝, [furniture.ts](../src/game/map/furniture.ts) `잡화점` 갈래.
  - *왜 이 방식인가*: 수레 공방 동쪽 빈터(x40~48, y170~177)에 직물점 건물 그림(9×8)을 옮겨 찍었다. 겹친 나무·들꽃·그림자·밑동 충돌 무리는 통째로 지웠고, 문에서 큰길(y182)까지 3칸 흙길을 냈다. 사이의 x30~38은 의수 상점 자리로 비워 두었다. 주인·안주인·아들은 한 집에 살며 새벽 5~11시 안주인, 낮 11~17시 주인, 밤 17~23시 아들이 계산대 칸에 서 있다. 시작 마을의 난수 순서를 덜 흔들려고 `initPeople()` 맨 끝에서 만든다. 성별에 맞는 이름을 주려고 `newName(pool)`과 `mk()`의 `extra.name`을 더했다. 사용자 요청대로 사고팔기는 넣지 않았고, 잡화점은 `houses`에 들지 않아 품삯·끼니 결산이 없다.
  - *달라진 기존 플레이*: 주민이 23명에서 26명이 됐다. 이 세 사람 뒤에 쓰는 난수가 밀려서, 같은 시드라도 시작 뒤 일어나는 일이 예전과 달라진다. 옛 저장을 불러오면 세 식구를 채워 넣는다(아래 "잡화점 거래 고침" 참고).
  - *게임 확인법*: 자유 시작 → 수레 공방 동쪽 잡화점에 들어가 계산대 탁자 뒤에 선 사람이 시각마다 바뀌는지, [말 걸기] 대사가 나오는지 본다.
  - *확인 못 한 경우*: `tsc -b`, `eslint src/game`, 하루 재현 검증, 60일 시뮬레이션(412·413), Node에서 이틀 동안 2시간마다 세 사람 위치(교대대로 계산대에 섬)만 확인했다. 브라우저 화면(건물 그림, 계산대 탁자 위치, 옷)은 직접 보지 않았다. 60일 동안 주민이 줄어드는 것은 세 사람을 빼도 똑같이 일어난다(412: 23→18, 413: 23→9). 원래 있던 경제 문제다. 낮 교대 주인은 쉬는 시간에 멀리 이웃집에 갔다가 11시를 넘겨 돌아오기도 한다.
- **최근 변경 · 2026-12-06 · 커밋됨(`0a930a5` "백업", 현재 `main`)**
  - **1) 6장 바로 시작 & 심판 날 주민 집결 제거**:
    - *어디부터 읽나*: [main.ts](../src/game/main.ts) 시작 메뉴 → [ch6.ts](../src/game/prologue/ch6.ts) `startChapter6()`·`startHiding()`, 일과/심판은 [schedule.ts](../src/game/units/schedule.ts) `plan()`·[judgment.ts](../src/game/village/judgment.ts) `runJudgment()`.
    - *왜 이 방식인가*: `startChapter6()`에서 1~5장·심판 완료 플래그(금 판정, 도주, 오른팔 결속, 반 친구 판정, 수첩, 심판 다음 날 06:00, 도구·씨앗·집 앞 밭 12칸)를 초기화한 뒤 기존 `startHiding()`을 재사용해 6장 로직 중복을 피했다. 심판 날 오전 NPC 전체가 `front`/`stage`로 모이던 스케줄은 삭제하고, `runJudgment()`는 `ch4`/`free`일 때만 돌도록 제한했다.
    - *달라진 기존 플레이*: 심판 날(`d === JDAY`) 오전 8시~11시 24분에도 마을 NPC들이 학교 앞에 몰려가지 않고 자기 직업 일과(밭일·장터 등)대로 움직인다.
    - *게임 확인법*: 시작 메뉴 → `[프롤로그 (학교·심판 건너뛰고 6장 농사부터)]` 선택 → 움막에서 분지무 4개·도구 4종·오른팔 상태를 확인하고 밭 개간/농사 및 08:00 이후 마을 NPC 일과 확인.
  - **2) 조작감·말 걸기·모바일 토스트 개선**:
    - *어디부터 읽나*: [joystick.ts](../src/game/ui/joystick.ts) `joyWalk()`·`dirOf()`, [actions.ts](../src/game/player/actions.ts) `move()`, [input.ts](../src/game/ui/input.ts) `autoWalkTick()`·`tapMap()`·`talkButton()`, [render.ts](../src/game/render/render.ts) `render()`·`drawnPos()`, [hud.ts](../src/game/ui/hud.ts) `drawToast()`.
    - *왜 이 방식인가*: 걷는 중 조이스틱 회전 220ms 정지(`TURN_MS`)는 정지 상태 첫 방향 전환(110ms)에만 남기고 경계선 각도 여유를 두었다. `move()`엔 대각선 벽 미끄러짐을 추가했고, 입력·이동 핸들러의 중복 `render()`를 제거해 `main.ts` `update()`가 한 프레임 1회만 그리며 같은 `now` 스냅샷으로 카메라·유닛 좌표를 반올림한다. 자동 이동 `walkTo`도 `setTimeout(16)` 대신 `autoWalkTick()`으로 프레임 루프에 통합하고 경로를 캐싱했다. 토스트는 글꼴 7·최대 2줄·4.5초로 줄였다.
    - *달라진 기존 플레이*: 캐릭터를 직접 눌러도 바로 대화가 걸리지 않고 선택(`G.sel`)만 되며, **[말 걸기] 버튼(또는 `T` 키)**을 눌렀을 때만 말이 걸린다.
    - *게임 확인법*: 방향키·조이스틱·땅 클릭으로 벽 모서리 비비기 및 연속 이동, 캐릭터 클릭 후 `[말 걸기]`로 대화, 모바일 폭에서 토스트가 화면 중앙을 가리지 않는지 확인.
  - **3) 전 건물 문 진입·실내 리모델링·왼쪽 상단 호수 물고기**:
    - *어디부터 읽나*: [map.ts](../src/game/map/map.ts) `room()`·`lakeFish`, [tiles.ts](../src/game/map/tiles.ts) `LAKE`, [furniture.ts](../src/game/map/furniture.ts) `furnishRoom()`, [sprites.ts](../src/game/render/sprites.ts) `furnImg()`·`fishIconImg()`·`fishRippleImg()`, [ground.ts](../src/game/render/ground.ts) `groundImg()`·`paintRug()`, [render.ts](../src/game/render/render.ts) 호수 물고기 루프, [assets.json](../assets.json).
    - *왜 이 방식인가*: Tiled 문 오브젝트가 건물 앞벽보다 1~2칸 아래 흙길에 찍혀 있던 점과 고정 5×5 `WALL` 덮어쓰기 때문에 문 앞이 막히고 실내가 3×3으로 작아졌으므로, `건물과 풍차` 연결 컴포넌트에서 실제 앞벽 문 위치로 `door`를 보정하고 건물 외형 내부 전체를 실내(`34~205칸`)로 열었다. 문 앞 1칸은 항상 `ROAD`로 열어 두고, Minifantasy 시트(`towns2Props`, `cityProps`, `cityFloor`, `fishingNode`, `fishIcons`)로 43개 건물 테마별 가구·바닥·9-slice 양탄자·내벽 창문/액자를 배치했다. 왼쪽 상단 물은 `LAKE`로 분리해 동쪽 `RIVER` 경고 텍스트를 뺐다.
    - *달라진 기존 플레이*: 문 그림 칸으로 바로 들어가며 모든 43개 건물의 실내가 훨씬 넓고 가구가 차 있다. 왼쪽 상단 호수 물가에 다가가도 `'정제하지 않은 강물이다...'` 경고가 뜨지 않고 물속에 물고기가 헤엄친다.
    - *게임 확인법*: 무상 학교·경비 초소·방앗간·주택가 여관·주인공 집·목욕탕·대장간 등 문 앞 이동 및 실내 확인, 왼쪽 상단 호숫가 걷기 및 물고기 확인.
  - **아직 확인 못 한 경우**:
    - Node 스크립트(`tsc -b`, `eslint src/game`, `npm run sim -- --days 1 --seeds 412 --verify`, 전 건물 BFS·초기화·벽 미끄러짐·조이스틱 단위 테스트)로만 검증했으며, **실제 브라우저(PC·모바일)에서 Phaser 화면·실내 가구/양탄자 겹침·벽 창문·호수 물고기·조이스틱 손맛·저장/불러오기 후 건물 위치**는 아직 직접 눈으로 플레이해 확인하지 못했다.
- **지도·길 찾기 · 2026-12-06 · 커밋됨(`46673d4`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: [townMap.ts](../src/game/ui/townMap.ts) `openTownMap()`, [village/wayfinding.ts](../src/game/village/wayfinding.ts) `readSign()`·`askWay()`·`wayLine()`, [rules/wayfinding.ts](../src/game/rules/wayfinding.ts) `readSignpost()`·`directionsTo()`, 스크립트 [build-paper-map.mjs](../scripts/build-paper-map.mjs)·[place-signposts.mjs](../scripts/place-signposts.mjs).
  - *왜 이 방식인가*: 처음에는 내 위치 점을 없앴으나, 사용자 요청으로 메뉴 [지도]에도 주인공 위치 점을 다시 찍는다(`openTownMap()`에 `here`가 없으면 `P.x`·`P.y`). 길을 알아내는 수단은 셋이다. (1) 갈림길 팻말 21개: tmx 흙길에서 세 갈래 이상 갈라지는 곳을 찾아 곁의 풀밭에 세웠다. 팻말 글은 저장하지 않고 그 자리에서 최단 길을 계산해 갈래(8방향)별로 큰 자리 가까운 셋을 적는다. 그래서 지도를 고쳐도 글이 저절로 맞는다. (2) 광장 안내판 1개: 여기서 지도를 열면 "지금 여기"가 찍힌다. (3) 마을 사람에게 길 묻기: 인연(bond)이 깊을수록 자세하다. 0 미만은 거절, 10 미만은 방향과 거리, 30 미만은 구역까지, 30 이상은 처음 들어설 길·지나는 곳·곁의 이름난 곳까지 말한다. 방문객·연방 관리·무역주 상인은 모른다고 한다. 지도 그림은 타일을 줄인 게 아니라 tmx에서 길·건물·물·밭·숲만 골라 양피지 느낌으로 칠한다. 지도에는 가게·공공 건물·출구 이름만 적고, 남의 살림집 이름은 적지 않는다. 내 집('우리 집', 6장에는 '움막')과 부모님 집만 붉게 적는다.
  - *달라진 기존 플레이*: 메뉴 버튼 이름이 [지도]가 됐고 그림이 종이 지도로 바뀌었다. 위치 점은 그대로 찍힌다. 마을 사람에게 [말 걸기]를 하면 한마디 대신 [길을 묻는다]/[그만 간다] 선택이 뜬다. 길가 곳곳에 지나갈 수 없는 2×2 팻말이 생겼다(주인공 집 밭·버려진 우물·움막 쪽 밭과는 떨어뜨렸다).
  - *게임 확인법*: `npm run dev` → 메뉴 [지도]에서 붉은 점이 주인공 자리인지 본다. 광장 남쪽 안내판 앞에서 [말 걸기](또는 안내판 누르기) → [지도를 들여다본다]로 붉은 점 확인. 갈림길 팻말 곁에서 [말 걸기]로 갈래별 글 확인. 마을 사람에게 [말 걸기] → [길을 묻는다].
  - *확인 못 한 경우*: `tsc -b`, `eslint src/game`, 하루 재현 검증, Node에서 팻말 22개 글·길 묻기 대답 계산, headless Edge 스크린숏(지도 창·안내판 점·팻말 그림)만 봤다. 실제 플레이로 팻말까지 걸어가 읽기, 인연 단계별 대답, 모바일 폭의 지도 글씨 크기는 직접 확인하지 않았다. 지도 위쪽에서 구역 이름과 출구 이름이 조금 겹친다.
- **겹친 나무 지우기 · 2026-12-06 · 커밋됨(`46673d4`) · 브랜치 `feature/village-economy`**
  - *어디부터 읽나*: [remove-overlapping-trees.mjs](../scripts/remove-overlapping-trees.mjs), 광장마을 tmx의 `숲 뒤줄`·`숲 가운데줄`·`숲 앞줄`·`나무와 들꽃`·`나무 그림자`·`충돌` 레이어.
  - *왜 이 방식인가*: 숲을 채울 때 큰 나무끼리, 큰 나무와 예전 작은 나무가 포개져 덩어리처럼 보였다. 지도 칸과 타일셋 칸의 좌표 차이로 나무 한 그루씩 묶고, 그림이 한 픽셀이라도 겹치면 큰 나무를 남겼다. 678그루 중 244그루(큰 나무 104, 작은 둥근 나무 140)를 지웠고, 그 그림자 칸과 밑동 충돌 143칸도 함께 지웠다. 남은 434그루는 서로 겹치지 않는다. 나무를 더 그린 뒤 같은 스크립트를 다시 돌리면 된다(`--dry`는 세기만 함).
  - *달라진 기존 플레이*: 숲이 성겨지고 지운 나무 밑동 자리를 걸어서 지나갈 수 있다. 길·건물·밭·문은 그대로다. 전체 지도 그림(`등잔주-광장마을.png`)도 다시 뽑았다.
  - *게임 확인법*: `npm run dev` → 마을 곳곳의 숲에서 나무가 포개지지 않는지, 나무 밑동에 막히는지, 게임 메뉴의 전체 지도 그림을 본다.
  - *확인 못 한 경우*: `tsc -b`, 하루 재현 검증(`--verify`)과 1,000일 시뮬레이션만 돌렸다. 브라우저 화면은 직접 보지 않았다. 1,000일 결과(팻말 넣기 전 지도): 412는 주민 17명(최저 10), 굶은 가구 최대 5. 413은 20명(최저 12), 최대 4. 끝날 때 굶는 집은 둘 다 0. 2026-12-05 숲 지도 기준(412: 23명·최저 17·최대 3, 413: 25명·최저 16·최대 3)보다 나쁘다. 원인은 아직 따져 보지 않았다.
- **문서 정리 · 2026-12-06 · 커밋됨(`46673d4`)** · 코드는 그대로이고 낡은 문서만 실제에 맞췄다. 저장 키 v7, 저장소는 localStorage, `data/events/` 폴더는 아직 없음(CLAUDE.md 두 사본), 커밋 상태, 지도 크기, 시듦·작물 "미정" 표현을 고쳤다. AGENTS.md에 작업 브랜치와 "작업마다 문서 갱신" 규칙을 넣었다.
- **다음 후보 · 마을 경제** · 주민이 실제로 생산하지 않고 지도에 밭이 1%뿐이라는 문제를 정리했다. 현황·설정 충돌·제안 방향·확인 방법은 [마을 경제 인수인계](village-economy-handoff.md)를 본다. 방향은 사용자가 아직 정하지 않았다.
- **지도 꾸미기 · 2026-12-05 · 커밋됨(`0a930a5`)** · 광장마을 tmx에 숲 레이어 네 개(`나무 그림자`, `숲 뒤줄`·`가운데줄`·`앞줄`)와 나무 밑동 충돌을 더했다. 밭을 넓힐 때는 이 숲과 충돌 칸을 함께 걷어낸다. 시뮬레이션(시드 412·413, 1,000일)은 정상으로 끝났다.
- **시작할 때** · 루트의 [공통 지침](../../AGENTS.md)과 [저장소 규칙](../../CLAUDE.md)을 적용하고 `git status -sb`로 미커밋 작업을 확인한다. 이어서 작업할 때는 커밋과 작업 폴더 양쪽을 기준으로 삼는다.
- **작업별 자료** · 새 기능의 상태·저장·협동 설계는 [개발 기준](feature-design.md), 서사는 [프롤로그](../prologue.md), 농사는 [주인공의 하루](player-day.md), NPC는 [행동 규칙](npc-ai.md), 전투는 [전투 설계](combat.md)를 본다. 아래 긴 기록은 해당 기능의 과거 결정이나 재현 절차가 필요할 때 찾는다.
- **넘겨줄 때** · 이 요약의 날짜와 최근 변경을 갱신한다. 구현한 동작과 진입 파일, 왜 이 방식으로 만들었는지, 게임 확인 방법, 달라진 기존 플레이, 확인하지 않은 경우를 적고 같은 내용을 아래에 다시 쌓지 않는다.

### 농사 규칙과 장기 시뮬레이션
농사의 키보드·터치 경로가 행동자와 대상 칸을 전달한다. 게임과 Node 장기 실행은 마을 초기화, NPC 걸음, 세계 턴을 공유한다. [월드 아키텍처](../../ARCHITECTURE.md)에 실행 명령과 적용 범위가 있다. 농사 저장 형식은 기존 v6을 쓴다. Edge에서 자유 시작 후 시드 412의 하루 결과가 Node와 일치했고, 실제 터치·E 키 수확, 저장 복원과 옛 wheatStage 작물 복원을 확인했다. 첫 터치의 전체화면 전환은 버튼 동작을 마친 뒤에 한다.

2026-12-04에 기본 23명으로 시드 412·413 각각 1,000일을 완주했다. 최저 주민 수는 각각 12·17명, 굶은 가구의 최대치는 두 시드 모두 4가구였다. 23·100·300명 비교는 같은 지도에 농부를 추가한 첫 24시간을 측정한다.

### 다음 작업 · 기존 싱글플레이 코드를 협동에 대비해 개편

사용자는 멀티 대비 기준을 **이미 구현된 기능에도 적용**하기로 했다. 다음 구현 작업은 기존 싱글플레이 동작과 구버전 저장 호환성을 유지하면서, 같은 마을에서 두 플레이어의 행동을 구분할 수 있도록 구조를 바꾸는 것이다.

1. **농사에 적용한 경계를 이동·거래·전투로 넓힌다.** 농사의 로컬 검증은 `npm run sim -- --days 1 --seeds 412 --verify`에 있다. 이동·거래·전투도 행동자와 대상을 명시해 공유 자원과 개인 상태를 구분한다.
2. **세계 진행과 화면 표시를 분리한다.** 세계 시각, NPC 행동, 사건 결과는 한 곳에서 결정하고 Phaser와 대화창은 결과를 표시한다. 대화창의 열림 상태와 세계 시계의 정지 사유를 구분한다. 협동 전투·수면 때 누구를 기다릴지는 추후 사용자와 정한다.
3. **저장 데이터의 소유자를 명확히 한다.** 밭·주민·마을 사건은 세계에, 위치·기력·가방·개인 진행은 플레이어 ID에 연결한다. 기존 한 명짜리 저장을 불러와 같은 인물과 사건을 이어가는 경로까지 검증한다.

협동 백엔드는 **Spring Boot + WebSocket**으로 구현하기로 했다. 현재는 설계 단계다. 먼저 로컬에서 행동자와 세계 상태를 분리한 뒤, 두 Phaser 클라이언트가 같은 방에 접속해 수확하고 재접속하는 흐름을 서버까지 연결한다. 서버의 역할과 검증 기준은 [개발 기준](feature-design.md)에 있다.

## 이전 구현 기록

Claude Code든 GPT(Codex 등)든 이 문서 하나로 이어서 작업할 수 있게 쓴다. 저장소 규칙은 [CLAUDE.md](../../CLAUDE.md), 도구 공통 안내와 지금의 작업 방식(기능은 끝까지 구현, 연습 문제로 남기지 않음)은 [AGENTS.md](../../AGENTS.md)에 있다.

2026-12-03 기준, **프롤로그 1~6장이 모두 구현됐다**(아래 "프롤로그" 절). 같은 날 **시체 시스템**과 **6장 반 친구 뒤틀림 사건**이 더해졌다(아래 "시체" 절, [프롤로그 설계](../prologue.md) 6장 "사흘째 저녁"). 다음에 이어서 할 일은 문서 끝 "다음 작업자가 이어서 할 일"에 있다. 화면 끊김(걸음을 프레임마다 처리)과 NPC 대각선 속도도 고쳤다. 다음 큰 작업은 프롤로그 뒤의 본편(`P.story === 'main'`)인데, 방향(철의 기사 추적, 2장 여행자와 재회, 기둥 살해 범인 등)은 아직 사용자와 정하지 않았다.

농사는 2026-12-02 기준으로 1~7단계가 구현됐다. 7단계로 두 번째 작물 횃불옥수수(여름), 물 부족에 따른 시듦·죽음, 품삯 기준 가격 조정이 들어갔다. 다작물 구조·시듦 규칙·가격 근거는 [주인공의 하루](player-day.md) 7단계 항목에 있다. 이어서 작물이 다섯 종(등잔밀·분지무·가시딸기·횃불옥수수·서리배추)으로 늘었고, 다시 자라는 작물과 철이 바뀔 때 덜 자란 작물이 죽는 규칙이 들어갔다. 이제 사계절 모두 심을 작물이 있다. **다음 농사 작업은 정해지지 않았다.** 하룻밤 씨앗은 여전히 늘 손해라 쓸모(사건·식구 끼니 등)를 따로 정해야 한다.

## 작업을 시작할 위치

- 같은 로컬 폴더 `C:\midas-front`를 열고 [작업 지침](../../AGENTS.md)에서 현재 작업 브랜치를 확인한다. 농사·전투·프롤로그는 커밋 "농사, 전투 보강, 프롤로그 1~6장"(`c8f3d8c`)에, 광장마을 지도와 12-05·12-06 변경은 그 뒤 커밋(`0a930a5`까지)에 들어갔다. `git log`로 확인한다. 커밋하지 않는 파일은 개인 편집기 설정 `.vscode/`뿐이다. 커밋은 사용자가 요청할 때 한다.
- 먼저 [저장소 규칙](../../CLAUDE.md)과 [전체 세계관 설정집](worldbuilding.md)을 읽는다. 농사는 특히 등잔주와 기둥 도감의 씨앗창고 항목을 참고한다. 두 CLAUDE.md 사본은 설정을 고칠 때 함께 갱신한다. 사용자와는 한국어로 소통한다.
- 게임은 `midas/index.html`에서 시작하는 Phaser 3 게임이다. 지도와 인물은 Phaser 타일맵과 이미지로 표시하고 픽셀 UI와 전투 효과는 투명 텍스처에 그린다. 장면은 `src/game/main.ts`, 화면 구성은 `render/stage.ts`와 `render/render.ts`에 있다. [주인공의 하루](player-day.md)에 계절·날씨·기력·잠·농사 규칙이, [NPC 행동](npc-ai.md)에 일과와 성향 규칙이 있다.

## 지금 플레이할 수 있는 범위

| 위치 | 동작 |
| --- | --- |
| 주인공의 집 | 새 게임의 식구 두 명은 농부다. 같은 반 네 명은 19세 학생으로 학교 일과와 심판에 참여한다. |
| 집 문 남쪽 밭 12칸 | 1~4번 키나 단축칸으로 괭이·물뿌리개·낫·씨앗을 고른 뒤 바라보는 칸에 E 또는 도구 버튼을 쓴다. 땅 갈기 기본 기력은 2, 물 주기는 1이다. 팔 상태에 따라 소모량이 달라진다. |
| 집 문에서 오른쪽 세 칸, 아래 한 칸의 우물 | 한 번에 물 여섯 칸 분량을 긷는다. 밭에는 우물물을 사용하며, 비·폭풍에는 간 땅이 젖는다. |
| 장터 상인과 무역주 상단 | 영업 중인 상인에게 말을 걸어 ‘곡식과 씨앗 거래’를 고른다. 등잔밀은 단당 4냥에 전량 판매하며 보통 씨앗은 개당 2냥이다. 봄·가을에 심고, 젖은 채로 자정을 네 번 지나면 한 단을 거둔다. |
| 횃불옥수수 | 여름에만 심는다. 씨앗 4냥(장터·상단), 젖은 채로 자정을 다섯 번 지나면 한 자루, 한 자루 7냥. 4번 씨앗 칸에서 씨를 뿌릴 때 가진 씨앗 중에 고른다. |
| 시듦 | 자라는 중인 작물이 물 없이 자정을 두 번 연달아 지나면 누렇게 시들고, 세 번이면 말라 죽는다(갈색). 시든 포기에 물을 주면 다음 자정에 되살아나되 그 밤은 자라지 않는다. 죽은 포기는 낫(‘걷어내기’)으로 뽑는다. 다 익은 작물과 하룻밤 씨앗은 시들지 않는다. |
| 작물 다섯 종 | 등잔밀(봄·가을), 분지무(봄·가을, 이틀), 가시딸기(봄·여름, 다시 자람), 횃불옥수수(여름), 서리배추(겨울). 상인은 그 계절 씨앗만 팔고, 씨앗을 사면 거래 창이 다시 열린다. 거둔 작물은 ‘거둔 것 전부 팔기’ 한 줄로 판다. 계절이 바뀐 첫 자정에 새 계절이 제철이 아닌 덜 자란 작물은 말라 죽는다(다 익은 것은 남는다). |
| 상단 전용 상품 | 하룻밤 씨앗은 개당 18냥이다. 4번 칸에서 파종할 때 씨앗 종류를 고른다. 어느 철에나 심을 수 있고 물기와 관계없이 다음 자정에 여물며 씨를 남기지 않는다. |
| 주인공 집 근처의 버려진 밭 | 개간할 땅이 44칸 있다. 지도(320×240칸)에 그려진 것이 아니라 `map.ts`가 '주인공 집' 문 좌표를 기준으로 만든다([마을 경제 인수인계](village-economy-handoff.md) 3절). 괭이로 돌·그루터기를 치우고 낫으로 풀을 벤다. 한 칸에 기본 기력 3과 한 턴(2분)이 들며, 드러난 흙에는 집 앞과 같은 농사 동작을 쓴다. |

## 프롤로그

이야기와 장마다 가르치는 것은 [프롤로그 설계](../prologue.md)에 있고, 그 문서 끝의 "구현 순서"에 장별 구현 메모가 있다. 코드는 `src/game/prologue/`에 장마다 한 파일이다.

| 장 | 파일 | `P.story` | 요점 |
| --- | --- | --- | --- |
| 1. 전쟁터 | `ch1.ts` | `ch1` | 노란 장군 대본 전투. 공격 목록·능력치·빛 색은 `combat/attacks.ts`, `combat/combat.ts`에서 `P.story === 'ch1'`로 바꾼다 |
| 2. 뒷골목 | `ch1.ts` | `ch2` | 16세, 주먹·돌만. 여행자(순례자)가 잠깐 번쩍이며 손을 뒤틀린 것의 손으로 바꿨다가 되돌린다 → `P.sawPilgrim` |
| 3. 학교 | `ch3.ts` | `ch3` | 철의 기사에게 말을 걸 때마다 한 시간. 수첩 `P.notes`(메뉴 [수첩]), 태그 `P.tags`(#이론숙지: `transformChance` ×0.6, #전투감각: 이니셔티브 +2·명중 +5) |
| 4. 심판 날과 도주 | `ch4.ts` | `ch4` → `ch4chase` | 금 고정 심판, 밤 장면, 철의 기사 집까지 추격. {친구} = `G.students[0]`, 철의 기사 = 담임(`교사`) |
| 5. 배신과 오른팔 | `ch5.ts` | `ch5` | 출구 칸까지 달아나는 대본 전투. 오른팔 스킬은 `combat/rightArm.ts` |
| 6. 숨어 지내기 | `ch6.ts` | `ch6` → 새해에 `main` | 버려진 움막(`map.ts hideout`), 메뉴 [먹을 것], 오른팔 굶주림·욕구 단계, 부모 대사, 감시꾼 |

- 시작 화면: [프롤로그: 금빛 팔]은 1장부터. 1·2장을 한 번 끝까지 보면(`localStorage` `midas.flashbackSeen`, 개발 서버에선 늘) [3장부터] / [심판 날부터]가 열린다. [자유 시작]은 `P.story = 'free'`, 예전의 무작위 심판이다. 모든 시작은 `ch3.ts judgmentMorning()`으로 모인다
- 회상(1~3장, `ch1.ts flashback()`) 동안은 세계 시계가 멈춘다(`clock.ts clockFrame`, `world.ts stepWorld`). 1·2장은 주인공의 몸·돈·이름·나이·자리를 빌렸다가 되돌린다(`borrow` / `giveBack`)
- 판별 함수: `storyMode()` = 프롤로그 이야기 중이거나 본편, `inPrologue()` = 그중 본편 전, `hiding()` = `ch6`·`main`(도망자여도 기력·잠이 돈다). 모두 `ch4.ts`, `ch6.ts`
- 저장: 새 필드(`story`, `notes`, `tags`, `sawPilgrim`, `arm`, NPC의 `follow`·`chaseP`·`watch` 등)는 저장 코드가 P와 NPC를 통째로 직렬화하므로 따로 처리하지 않았다
- 검증: 헤드리스 Edge에서 각 장을 처음부터 끝까지 돌렸다(1장 → 2장 → 3장 → 심판 날, 4장 추격 → 5장 → 6장 → 새해 본편). 임시로 `ui/choice.ts`에 대화를 엿보고 고르는 함수를 붙여 자동으로 넘겼고, 확인 뒤 지웠다
- **직접 확인하지 않은 갈래**: 2장 도망·[고개를 떨군다]·사내 피해를 낮춘 뒤의 난이도, 1장 장군이 쓰러졌다 일어서기, 4장 경비병 매수·아버지와 싸움·[바로 뿌리친다], 6장 마을 사람 비켜서기·오른팔 욕구 단계 오르기·움막 밭 농사, 3장 교실 밖 막기·태그 효과

## 시체

사람이 죽으면 로그 한 줄로 끝나지 않고 그 자리에 시체가 남는다. 코드는 `map/corpses.ts`, 자료형은 `core/types.ts Corpse`, 목록은 `G.corpses`(저장됨).

| 상황 | 누가 어떻게 치우나 |
| --- | --- |
| 식구가 있다 | 2~6시간 뒤 식구 어른 하나가 걸어와 분지 서쪽 무덤 자리(`traces.ts graveSpot`)까지 끌고 가 묻는다 |
| 연고가 없다 (외지인, 식구가 다 죽음) | 하루 기다렸다가 경비병이 와서 그 자리에서 태운다. 재(`ash` 흔적)가 나흘 남는다 |
| 서쪽 사막(지도의 `서쪽 사막` 구역, WILD)에서 죽었다 | 아무도 오지 않는다 |
| 마을 사람이던 뒤틀린 자 (`Foe.origin`) | 핵을 뽑힌 몸이 갑옷째 남는다. 식구가 절반쯤(6장 반 친구는 80%) 거둬 묻는다. 갑옷은 재질이라 썩지도 타지도 않는다 |
| 귀금속(금·은·보석 등) 재질의 뒤틀린 자 | 연방 몫이다(핵심 규칙 60번). 이튿날 아침 8시 연방 관리(`job: '연방 관리'`, 외지인)가 서쪽 길로 와서 수레에 싣고 서쪽 길 끝으로 나간다(`plan: 'collect'`, `sendOfficer`). 식구는 묻지 못하고, 주인공 메뉴에는 [물러선다]만 있다(손대면 자원 절도) |

- 밤(20시~6시)이나 시체 곁 6칸에 뒤틀린 자·사나운 적이 있으면 아무도 다가가지 않는다. 그동안 시체는 그대로다
- 아무도 치우지 않으면 썩는다: 하루 부풂 → 사흘 썩음 → 여드레 뼈 (`rotOf`, 그림 빛깔도 바뀐다). 썩는 시체가 있으면 밤 들개가 두 배로 자주 내려오고, 시체로 가서 뜯는다
- 주인공: 시체 곁에서 [말 걸기]를 하거나 시체를 누르면 살펴보고, 끌고 가 묻고(기력 5, 식구 인연 +15), 태우고(식구가 있으면 인연 -15), 품을 뒤질 수 있다(누가 보면 소문과 인연 -20)
- 그림은 사람 조각의 Die 시트 7번째 프레임(`sprites.ts corpseImg`). 뒷 프레임은 몸이 사라지는 연출이라 쓰지 않는다. `assets.json` npc anims에 `Die`를 더했다
- 모듈 순환 주의: `units/people.ts`가 `map/corpses.ts`를 바로 import하면 corpses → 기력 → 프롤로그 → people로 돌아 `MAT_COLOR`를 초기화 전에 읽는다. 그래서 `npcDie`는 `deathHook.drop`을 부르고, `main.ts`가 `dropCorpse`를 끼워 넣는다. 같은 까닭으로 `corpseMenu`는 `act`를 인자로 받는다
- 옛 저장의 `pendingGraves`(10시간 뒤 무덤)는 그대로 처리한다

## 시간과 걸음

시계(`clock.ts`)는 매 프레임 `clockFrame()`이 실제 시간을 모아 1초마다 `stepWorld()`(게임 2분)를 부르고, 걸음은 프레임마다 처리한다(`walkTick`, `keyWalk`, `joyWalk`). 그림은 `render.ts moveHint`가 걸음의 시작·끝 시각을 받아 그 사이를 이어 그린다. NPC 걸음 박자는 `npcAI.ts stepTo`(250ms, 따라오는 자는 140ms, 대각선 ×√2). 자세한 내용은 [주인공의 하루](player-day.md) 시간 항목.

## 다음 구현에서 연결할 코드

| 작업 | 현재 구현과 확인할 점 |
| --- | --- |
| 작물 데이터와 그림 | [작물 데이터](../data/crops.json)에 가격·파종 계절·성장 일수·세는 말·씨앗 id·스프라이트 좌표가 있다. [작물 상태](../src/game/map/crops.ts)는 칸마다 종류(`plantKind`)와 성장도(`plantStage`)를 두고 `growAt`으로 자정 성장을 처리한다. [밭 그림](../src/game/render/ground.ts)은 칸의 작물 종류로 그림을 고른다. 시듦은 마른 날 수 `plantDry`로 구현됐다. |
| 파종부터 판매까지 | [농사 행동](../src/game/player/farming.ts), [소지품](../src/game/player/inventory.ts), [거래](../src/game/player/actions.ts)의 `farmShop`을 함께 본다. 4번 씨앗 칸, E 키와 터치 버튼, 내 정보의 수량 표시도 새 작물을 다뤄야 한다. |
| 자정 성장과 시듦 | [세계 진행](../src/game/world.ts)의 자정 처리에서 전날 `farmSoil`의 물기로 성장한 뒤 새 날씨의 물기를 적용한다. 마른 자정 1번은 성장 정지, 2번은 시듦, 3번은 말라 죽음이고, 시든 포기는 젖은 자정 한 번에 되살아난다([주인공의 하루](player-day.md) 7단계). 농사 처리 안에서 `stepWorld()`를 다시 호출하지 않는다. |
| 돈과 품삯 | [마을 경제](../src/game/village/economy.ts)의 `wage`·`settle`과 [플레이어 품삯](../src/game/player/needs.ts)을 함께 본다. 작물 판매는 플레이어 지갑 `G.money`에 들어가고 NPC 가계는 집별로 결산한다. 보온석을 사는 겨울과 다른 계절을 나누어 비교한다. |

작물 다섯 종의 계절·가격과 시듦 수치는 [주인공의 하루](player-day.md) 7단계에 정해져 있다. 세계관상 기둥이 죽기 전에 깔아 둔 흙만 일굴 수 있다. 새 작물에도 NPC 밭(`FIELD`)과 플레이어 밭(`HOME_FIELD`)의 수확 범위를 유지한다.

## 저장 호환성과 에셋

- [저장 코드](../src/game/save.ts)는 localStorage의 `midas-deungjan-v11` 키를 쓴다. 320×240 지도 이전의 `v6`~`v10` 기록은 좌표가 맞지 않아 불러오지 않고 안내만 한다([월드 아키텍처](../../ARCHITECTURE.md) 저장 줄). 작물은 `plantKind`(0 빈 칸, n = `CROP_IDS[n-1]`)와 `plantStage`(1부터 완숙, -1 하룻밤 씨앗)로 저장한다. 옛 저장의 `wheatStage`는 불러올 때 양수를 등잔밀 성장도로, -1을 하룻밤 씨앗으로 복원한다. 농사 필드가 없는 초기 저장도 지원한다. `plantKind`가 `crops.json`의 순서 번호를 쓰므로 새 작물은 맨 뒤에 붙인다.
- (옛 기록) 예전 생성 지도는 64칸 너비였고 칸 번호가 `y * 64 + x`였다. 그 뒤 광장마을 tmx(304×216칸)를 거쳐, 팔각 성벽 마을 tmx(416×340칸)를 지나, 지금은 압축한 성벽 마을 tmx(320×240칸)를 쓴다. `clearedFields`는 개간된 칸 번호 목록이다.
- Minifantasy 원본은 저장소 루트의 `Minifantasy-as/`에 있다. [에셋 목록](../assets.json)의 `world.crops`가 Farm v3.0의 `Minifantasy_FarmSeedsAndCrops.png`를 가리킨다. 원본과 같은 폴더의 `Info.txt`에 15종 배치가 있다. 개발 서버 시작 시 필요한 파일을 `public/assets/minifantasy/`로 복사한다. 기존 작업에서 서비스용 PNG와 원본의 SHA-256 일치, 등잔밀 네 단계가 실제 캔버스에 그려지는 것까지 확인했다.

2026-12-04부터 마을의 시각별 사건은 `src/game/village/events.ts`에서 순서대로 호출한다. 3장 저장에는 다음 수업과 교실에 오기 전 좌표가 들어간다. 이 값이 없는 옛 저장은 수첩으로 마친 수업을 추정하고, 수업이 끝나면 인물을 집 문 앞으로 돌려보낸다. 경비대장과 학생은 불러온 주민 목록의 같은 ID에 다시 연결한다.

## 실행과 검증

저장소 루트에서 실행한다.

```powershell
cd midas
npx.cmd tsc -b
npx.cmd eslint src/game
npm.cmd run dev
```

화면 동작은 개발 서버(`npm run dev`, 포트 5173)를 띄운 채 헤드리스 Edge로 확인해 왔다. 임시로 `main.ts`에 `?xxxtest` 같은 주소 조건 블록을 붙여 대화를 자동으로 넘기고 `console.log('[T] …')`로 상태를 찍은 뒤, 로그에서 `[T]` 줄만 골라 본다. 확인이 끝나면 임시 코드는 지운다.

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-first-run \
  --user-data-dir="<임시 폴더>" --enable-logging=stderr --v=0 "http://localhost:5173/?xxxtest" 2>&1 | grep -a "\[T\]"
```

대본 전투는 실제 시간 간격으로 차례가 돌아서 한 판에 수십 초 걸린다. 시간 제한을 넉넉히 준다. 개발 서버의 브라우저 콘솔에서는 `window.__midas`로 상태를 보고 장면을 열 수 있다(`main.ts` 끝).

직전 구현은 타입 검사와 게임 린트를 통과했다. Edge에서 도구 선택, 우물, 파종·성장·수확, 양쪽 상점 거래, 하룻밤 씨앗의 겨울 파종, 세 장애물 개간, 구버전·신버전 저장 복원을 확인했다. 이 검증은 임시 브라우저 프로필에서 수행했고 테스트 스크립트는 저장소에 없다.

7단계는 개발 서버와 헤드리스 Edge(CDP)로 게임 모듈을 직접 불러 확인했다. 옥수수 제철·철 밖 파종, 마른 날 성장 정지, 시듦→물→회복, 말라 죽음→걷어내기, 다 익은 작물의 시듦 면제, 시든 상태 저장·불러오기, 옛 `wheatStage` 저장 복원, 두 작물 판매·씨앗 구매와 돈, 두 작물 전 단계와 시듦·죽음 그림을 보았다. 비 오는 날의 실제 날씨 흐름과 터치 조작은 직접 보지 않았다. 테스트 스크립트는 저장소에 없다.

## 농사 외 기존 이슈

이전 인수인계에서 남은 항목이다. 하룻밤 씨앗은 늘 손해라 쓸모를 정해야 한다. 심판 종료 기록 및 화면에 연결되지 않은 ‘한 달 보내기’의 품삯·기력 처리도 점검이 남았다. 긴 날씨 문구와 기력 막대의 겹침, 수면 중 기록 표시, 비 오는 날의 밝기는 실제 플레이에서 별도로 볼 항목이다.

## 다음 작업자가 이어서 할 일 (2026-12-03, 시체·반 친구 사건 이후)

GPT(Codex 등)든 Claude든 여기서부터 이어서 하면 된다. 먼저 [CLAUDE.md](../../CLAUDE.md) 핵심 규칙(특히 10·28·41·44·57·59·60번)과 이 문서의 "시체" 절, [프롤로그 설계](../prologue.md) 6장을 읽는다.

### 이번에 들어간 것 (커밋 "시체 시스템, 6장 반 친구 뒤틀림, 귀금속 시신은 연방이 거둠")

| 파일 | 내용 |
| --- | --- |
| `src/game/map/corpses.ts` (새 파일) | 시체 생성(`dropCorpse`, `dropTwistedCorpse`), 누가 치울지(`plan`: bury·burn·collect·none), 매 턴 처리(`corpseTurn`: 맡을 사람 정하기, 냄새 로그), 연방 관리 부르기(`sendOfficer`), 묻기·태우기·실어 가기, 주인공 메뉴(`corpseMenu`), 들개(`dogAtCorpse`) |
| `src/game/prologue/classmate.ts` (새 파일) | 6장 사흘째 19:30 반 친구가 뒤틀림 → 다음 날 7시 식구가 찾아옴(`plead`) → 먹이기·헌터·무시 세 갈래. 진행은 `G.cmDay`, `G.cmStage` |
| `units/npcAI.ts` | `corpseDuty`(우선순위 5½), `plead` NPC는 주인공을 따라온다(`pursue`), 6장 반 친구는 식구가 찾아오기 전엔 헌터가 건드리지 않음 |
| `units/people.ts` | `npcDie`가 `deathHook.drop`(main.ts가 `dropCorpse`를 끼움)으로 시체를 남긴다 |
| `units/foes.ts` | 들개가 썩는 시체로 간다, `Foe.anchor`(제자리에 웅크린 것) |
| `units/schedule.ts` | `연방 관리`는 할 일이 없으면 서쪽 길로 돌아간다 |
| `render/sprites.ts` | `corpseImg`(Die 시트 7번째 프레임, 썩는 빛깔), `twistedCorpseImg`, 연방 관리 옷, key `corpse` 아이콘 |
| `render/render.ts`, `render/ground.ts`, `map/traces.ts` | 시체 그리기(어둠보다 먼저), 재(`ash`) 흔적, `graveSpot` |
| `player/actions.ts`, `ui/input.ts` | 곁에 사람이 없으면 [말 걸기]가 시체 메뉴, 시체를 누르면 걸어가서 메뉴 |
| `save.ts` | `G.corpses`, `cmDay`, `cmStage` 저장. 옛 저장에 없는 G 값은 기본값을 둔다 |
| `assets.json` | npc anims에 `Die` (개발 서버가 시작할 때 `public/assets/minifantasy/npc/Die`로 복사) |

### 확인한 것 / 확인하지 않은 것

- 헤드리스 Edge로 확인: 반 친구 뒤틀림 → 마당의 시신이 뒤틀린 아이 때문에 방치됨 → 식구 방문 → [먹을 것] 갈래(따라옴) / [헌터] 갈래(사냥 → 마당 시신 묻힘 → 뒤틀린 몸 묻힘), 연고 없는 시신 하루 뒤 경비병이 태움(재), 금 갑옷 시신을 연방 관리가 8시에 와서 실어 감, 시체 그림 세 단계(갓 죽음·썩음·뼈) 스크린샷
- **확인하지 않음**: 주인공이 실제로 눌러서 하는 묻기·태우기·뒤지기(코드만 연결), 연방 관리가 오는 길에 적을 만났을 때, 시체가 있는 상태의 저장·불러오기, 터치 조작으로 시체 누르기

### 사용자에게 아직 묻지 않은/정하지 않은 것

1. 6장에서도 굶주린 주민 사건은 일어난다. 움막에 들어갈 때 마당 사건에 나올 학생을 정해 그 학생만 주민 사건 후보에서 뺀다. 옛 저장에 지정된 학생이 없으면 다음 사건 처리 때 고른다. 도망자가 움막에 있다는 이유만으로 주민이 문을 두드리지는 않는다.
2. 뒤틀린 자의 갑옷 재질이 귀금속인지 판별은 `corpses.ts precious()`의 정규식(금·은·백금·루비·보석·진주)이다. 재질이 늘면 여기에 더한다
3. 연고 없는 시신을 태우는 것은 경비병뿐이다. 경비병이 다 죽으면 시신은 계속 남는다(의도한 것, 마을이 무너지는 모습)

### 다음 후보 작업 (사용자가 고르게 한다)

- 본편(`P.story === 'main'`)의 방향: 철의 기사 추적, 2장 여행자와 재회, 기둥 살해 범인
- 앞선 대화에서 제안했던 세계관 연출: 마을에 "끔찍한데 다들 당연하게 여기는" 장면(금광인 머리카락 거두는 날의 연방 관리, 1단계로 굳은 손의 어른, 강가의 아이), 근원지 앞 중간 반전 2~3개를 문서로 정하기. 연방 관리는 이제 `연방 관리` 직업과 옷이 있으니 금광인 수거일에 다시 쓸 수 있다

### 시험하는 법 (임시 코드, 커밋하지 않는다)

1. `ui/choice.ts` 끝에 대화를 엿보고 고르는 함수를 잠깐 붙인다: `queue`를 글로 돌려주는 `__peek`, 첫 대화를 닫고 라벨에 글자가 든 선택지를 고르는 `__pick(sub)` (`close(o?.fn)`)
2. `main.ts` 끝에 `if (location.search.includes('xxxtest')) { … }` 블록을 붙인다. 순서: `__pick('심판 날부터')` → 심판이 끝나는 `2 * 1440 + 12 * 60`까지 `stepWorld()` + 대화 닫기 → `G.mins = 3 * 1440 + 5 * 60`(4·5장 건너뜀) → `P.fugitive = true; P.registered = true; startHiding()` → `G.cmStage`가 3이 될 때까지 돌리며 `console.log('[T]', …)`. 주인공이 굶어 죽지 않게 반복마다 `P.hunger = 0; P.ateDay = dayOf()`, 감시꾼 싸움을 피하려면 `G.npcs = G.npcs.filter((n) => !n.watch)`. 전투(`CB`)가 열리면 세계가 멈추므로 시험 루프에서 빠진다
3. `npm.cmd run dev` 뒤 아래처럼 돌리고 `[T]` 줄만 본다. 그림은 `--screenshot=파일.png --window-size=900,700`
   ```bash
   "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-first-run --user-data-dir="<임시 폴더>" --enable-logging=stderr --v=0 --virtual-time-budget=150000 "http://localhost:5173/?xxxtest" 2>&1 | grep -a "\[T\]"
   ```
4. 끝나면 임시 코드를 지우고 `npx.cmd tsc -b`, `npx.cmd eslint src/game`

### 지키지 않으면 깨지는 것

- `units/people.ts`에서 `map/corpses.ts`를 import하지 않는다(모듈 순환 → `MAT_COLOR` 초기화 전 접근 오류로 첫 화면이 안 뜬다). `corpses.ts`도 `player/actions.ts`를 import하지 않는다(`corpseMenu`가 `act`를 인자로 받는다)
- 저장 파일 다수가 CRLF 줄바꿈이다. 여러 줄을 바꾸는 도구가 LF로 찾으면 못 찾는다
- NPC에게 새 할 일 key를 만들면 `render/sprites.ts KEY_ICON`에 아이콘을 넣는다
