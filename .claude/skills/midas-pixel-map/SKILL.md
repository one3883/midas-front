---
name: midas-pixel-map
description: 등잔주-광장마을의 Tiled(.tmx) 맵과 scripts/build-walled-town.mjs를 초안 이미지나 기획 구도에 맞춰 정밀하게 재구성하고 시각적으로 검수할 때 사용한다.
---

# 등잔주 픽셀맵 정밀 조립 및 시각 검수 스킬

이 프로젝트의 맵은 Tiled GUI로 수동 편집하지 않고 `midas/scripts/build-walled-town.mjs`가 `Minifantasy-as/` 원본 PNG에서 `{ x, y, w, h }` 픽셀 영역을 잘라 4개 화폭(`ground`, `solid`, `prop`, `decor`)에 그린 뒤 8×8 아틀라스(`Minifantasy-as/_midas_map/`)로 굽는다. 게임 로직·전투·이벤트 코드는 건드리지 않고 생성기(및 `scripts/build-paper-map.mjs`)만 고친다.

## 1단계: 좌표 추측 금지 — `pngjs` 스프라이트 실측 카탈로그 선행
코드를 수정하기 전에 반드시 원본 시트의 불투명(`alpha > 40`) 연결 덩어리 바운딩 박스 `{ x, y, w, h }`를 실측한다.

- 생성기에 `--measure` 플래그가 있다: `node scripts/build-walled-town.mjs --measure` (시트별 불투명 테두리와 덩어리 목록을 찍고 끝난다). 대상: `MC_HOUSES`, `MC_GROUND`, `MC_IPROPS`, `WZ_HOUSE`, `CS_ALL`, `MS_SOLID`, `MS_GROUND`, `MS_PROPS`, `FP_MOCK`, `FP_TILES`, `DOCKS`, `FURNACE`, `RAIL`, `TRAIN`, `TW`, `WARP_GROUND`, `WARP_SOLID`, `WARP_PROPS`, `TS_GROUND`, `TS_SOLID`, `ICY_*`.
- 새 시트를 쓸 때는 임시 Node 스크립트(`pngjs`, 작업 폴더는 scratchpad)로 빨간 테두리·번호를 그린 카탈로그 PNG를 만들어 직접 눈으로 확인한 좌표만 쓴다.
- 생성기 파일은 CRLF일 수 있다. 문자열 치환 스크립트로 고칠 때는 먼저 줄 끝을 확인한다.

## 2단계: 맵 조립 품질 규칙
1. **구형 건물 잔재 제거:** 성벽 안에 옛 `BASE_REV`의 초가지붕 집·풍차 그림을 남기지 않는다. 생성기의 `O(name)`은 옛 건물 너비에 맞는 `MC_HOUSES` 조각(빨강·청록·보라 지붕)으로 바꿔 준다. `무상 학교`는 책상 여섯 칸이 들어가는 조각(6번, 11×10)으로 고정되어 있다. `중앙 여관`은 광장 배치가 옛 좌표에 묶여 있어 옛 그림 그대로다.
2. **혼합 타일 반복 채우기(`tilePaint`) 금지:**
   - `FP_TILES`의 흙 얼룩 섞인 경계 조각을 반복 채우기하지 말고 순수 풀밭·돌바닥만 쓴다.
   - `MS_SOLID` 아래쪽 검은 공백(`y > 480`)은 잘라낸다(`MS_CUT`).
   - 변이 지대는 `WARP_GROUND`의 검은 배경만 깔지 말고, 보랏빛으로 물들인 바닥 위에 `WARP_SOLID` 절벽과 `WARP_PROPS` 균열·웅덩이를 조합한다.
   - `GH_GROUND`의 사선 절벽 줄무늬를 반복 채우기하지 않는다.
   - 바닥 칸이 일부 투명하면 검게 보인다. 생성기가 굽기 전에 풀 타일로 메우는 단계를 지우지 않는다.
3. **남서 단풍 숲:** 보라색 죽은 숲 대신 가을 단풍나무 군락과 `FP_MOCK`·`TS_SOLID`의 거석 고리·돌기둥, 숲속 돌 가마(`FURNACE`)를 배치하되 `무덤 터`·`외곽 소각로` 좌표와 길 연결은 유지한다. 구역 이름은 `단풍 거석 성소` 그대로 둔다(게임 코드 `outerZones.ts`·`expedition.ts`·테스트가 이 이름으로 찾는다. 바꾸려면 게임 코드도 같이 고쳐야 하므로 사용자에게 먼저 묻는다).
4. **광장 축제 & 원정 거점:** `심판과 축제 광장` 위쪽에 심판 무대·깃발 줄·진열대를 두고(가운데 길 ±4칸·분수 둘레·큰길 어귀는 비운다), 북문 밖과 동쪽 기차역 옆에 원정 야영 천막·보급 상자를 둔다.
5. **북동 요정의 심연:** `Fae_Depths` 완성본을 (187,0)에 통째로 붙이고, 바깥은 같은 완성본의 캐노피 질감과 큰 나무로 막힌 숲을 채운다. 완성본은 숲 벽으로 닫혀 있으므로 `faeTrail` 숲길(동쪽 쪽문·북문 초소·가운데→호수)을 지우지 않는다. 숲길로 닿지 않는 외딴 빈칸은 생성기가 `충돌` 층으로 막는다(못 가는 호숫가가 낚시 자리로 뽑히지 않게). 성채 북쪽 빈터(`inFaeGlade`, x<166·y<48)는 테스트의 빈 풀밭 시험터(TX=116, TY=6)라 숲으로 채우지 않는다.
6. **성 안 바닥·주인공 밭:** 성 안 바닥은 풀밭(SOIL)이고 `paveTownRoads()`가 광장·큰길(남문·동서 쪽문, 3칸 폭)·집 문 골목만 돌로 포장한다(포장한 칸만 ROAD). 건물을 옮기거나 더하면 골목은 자동으로 다시 이어진다. `주인공 집`은 서쪽 살림집 줄 (104,132)이고 주인공네 밭은 남문 밖 `HOME_F`(118..129 × 192..197), 우물은 (136,190)이다. 성 안 남동쪽 정원 아래는 빈터로 둔다(2026-12-10 사용자가 되돌림).
7. **게임 규칙·동선 무결성:** `houses[0..15]` ID 순서, 모든 문 앞 1칸 `ROAD`, 건물 사이 `GAP >= 3`, 축사 터(`BARN_HOUSES`), 은신처 묵은 밭, 성 밖 민가 0채를 깨뜨리지 않는다. 구역 경계 산울타리는 2026-12-09에 사용자 요청으로 없앴다(`hedge()`는 그리지도 막지도 않고 건물이 피할 자리만 남긴다). 다시 그리지 않는다.
6. **탑·성문 지붕은 지나간다:** 생성기 `markRoof`가 탑·성문 지붕 줄을 `roofWalk` 오브젝트로 적고 `map.ts`가 그 칸을 벽으로 치지 않는다(그림은 건물층 그대로라 캐릭터가 지붕 뒤로 가려진다). 남쪽 모서리 탑의 성벽 선 바깥쪽 칸은 막아 둔다. 풀면 성벽 밑 띠가 성 밖으로 이어진다.

## 3단계: `--preview` 시각 대조 루프 (가장 중요)
1. `node scripts/build-walled-town.mjs --preview`로 전체 맵 미리보기(`Minifantasy-as/_midas_map/preview.png`, 2560×1920 = 320×240칸 × 8px)를 만들고 이미지 도구로 연다. 한 번에 보기엔 크므로 구역별로 잘라(2배 축소 전체 + 1배 확대 구역) 본다.
2. 초안 이미지와 구역별로 나란히 비교해 **검은 공백, 격자 반복 깨짐, 휑한 빈 풀밭, 잘린 지붕, 구형 건물 혼재**가 하나라도 보이면 고치고 `--preview`를 다시 돌린다(최소 2회 이상).
3. **주의:** `--preview`도 tmx를 새로 쓴다. 그래서 후처리(팻말·영업시간)는 반드시 마지막 생성 뒤에 돌린다. 시각 검수가 끝나면 아래를 순서대로 모두 실행한다(`midas/` 폴더에서):
   - `node scripts/build-walled-town.mjs`
   - `node scripts/remove-overlapping-trees.mjs`
   - `node scripts/place-signposts.mjs`
   - `node scripts/place-shop-hours.mjs`
   - `node scripts/build-paper-map.mjs`
   - `npm run assets`
   - `npx tsc -b && npx eslint src/game && npm test && npm run sim -- --days 1 --seeds 412,413 --verify`
4. 결과 보고에 미리보기 PNG 경로와 각 검증 결과를 적는다. 커밋·푸시·`npm run deploy:assets`는 사용자가 시킬 때만 한다(`_midas_map`은 git에 없으므로 배포 전에 생성기를 다시 돌린 상태여야 한다).
