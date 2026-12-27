# 남서 지역 (남문 밖 네 계절 땅)

2026-12-28에 밑그림(10안: 8안 배치 + 크레이터 + 길목 + 빨간 선대로 세운 돌벽)을 게임에 옮겼다. 사용자가 정한 것과 남은 단계는 [인수인계](HANDOFF.md)에 있다.

## 범위

x 0~178, y 102~239칸에서 성벽 마을 자리(x 68부터, y 187까지)를 뺀 땅이다. `map/southwestPlan.ts inSouthwest`가 판단한다. 지도의 구역 이름은 `가을빛 구릉` 그대로다. 동쪽 끝은 남동 `고대 단풍 숲` 네모와 조금 겹친다.

- 북서: 산. 나무다리 셋, 동굴 입구 열둘, 석탑 터
- 가운데: 남문에서 서쪽 출구로 가는 큰길, 바위 무더기(산 길목), 황토 바위밭(유적 길목)
- 남서: 크레이터. 입구는 위쪽이고 양옆 계단으로 턱에 올라 구경한다
- 남동: 회색 돌 유적과 하얀 돌 신전. 계절이 바뀌어도 그대로다
- 서쪽 출구 옆 숲길은 석탑 터까지 가는 지름길로 늘 열려 있다

## 파일

| 파일 | 하는 일 |
|---|---|
| `scripts/southwest-cells.txt` | 칸 종류. `.` 땅, `=` 길, `T` 나무, `D` 돌문, `o` 물건, `#` 절벽·벽, 빈칸은 마을 자리 |
| `scripts/place-southwest.mjs` | 칸 종류를 tmx에 새기고 옛 표식과 없앤 집을 지운다. 여러 번 돌려도 결과가 같다 |
| `src/game/map/southwestPlan.ts` | 돌문·경고판·다리·동굴의 자리와 동굴 짝 |
| `src/game/map/cavePlan.ts` | 굴 방 여섯의 칸·드나드는 곳·구덩이·광맥. 스크립트가 쓴다 |
| `src/game/map/caves.ts` | 굴 방이 놓이는 자리(지도 파일 아래 432줄부터 더 붙인 줄. tmx에는 없다)와 구덩이 찾기 |
| `src/game/render/caves.ts`, `caveArt.ts` | 굴 방 그림. 그림은 `mana-seed/place/cave-ground-<계절>.png`·`cave-stand-<계절>.png`(git에 없다) |
| `src/game/player/deck.ts` | 다리 위 걷기(`P.onDeck`), 동굴로 드나들기, 주인공 길찾기 |
| `src/game/village/southwest.ts` | 돌문 묻기, 경고판 읽기, 눌렀을 때 설 자리 |
| `src/game/render/southwest.ts` | 그리기 |
| `src/game/render/southwestArt.ts` | 조각과 자리. **손으로 고치지 않는다** |
| `mana-seed/place/sw-ground-*.png`, `sw-stand-*.png` | 계절마다 두 장씩. git에 없다 |

## 규칙

- **돌문**: 문 칸은 늘 막혀 있다. 주인공만 곁에서 [들어간다]·[돌아선다]를 골라 건너편으로 넘어간다. 안에 그 문의 적(`Foe.gate` = 문 id)이 살아 있으면 나올 수 없다. **지금은 `gate`를 단 적이 하나도 없어 그냥 드나든다.** 적의 종류와 자리는 사용자가 정한다.
- **다리**: 위는 주인공만 걷는다. 주민과 적은 다리 밑 골짜기로 지난다.
- **동굴**: 앞 칸에서 위로 걸으면 굴 방으로 들어간다. 방에서는 빛이 드는 아래쪽으로 걸어 나간다(4번 쪽 입구와 작은 굴의 빛 나는 틈은 위로). 짝은 1-12 떨어지는 굴, 2-11 물 고인 굴, 3-8 이끼 굴, 4-7 작은 굴, 5-10 바닥 꺼진 굴, 6-9 구리 굴이다.
  - 굴 색은 계절마다 바뀐다: 봄 갈색, 여름 용암, 가을 잿빛, 겨울 푸른빛. 밤에도 낮과 똑같은 밝기다.
  - 구덩이는 곧장 걸어 들어가거나 눌러야 빠진다. 비스듬히 걸을 때와 길찾기는 피한다. 같은 굴 아래쪽에 떨어지고 두 다리가 1씩 깎인다(1 밑으로는 안 내려가 다리를 잃거나 죽지 않는다. 임시값).
  - 작은 굴의 구덩이는 물 건너 작은 방에 떨어지고, 그 방의 빛 나는 틈으로만 7번 밖에 나간다.
  - 구리 굴의 광맥 다섯은 네 칸짜리 바위이고 바깥 구리 광맥과 캐는 법이 같다.
  - 함께 다니다 굴에서 헤어진 사람은 주인공이 20칸 넘게 멀어지면 남문 앞으로 내려온 것으로 친다(`village/southwest.ts southwestTurn`).
  - 짐승이나 적은 없다. 길 위 조우도 굴 안에서는 일어나지 않는다.
- **이터널 던전 문**: 석탑 터와 신전에 그림만 있고 들어가지 못한다.
- **주민과 떠도는 적**: 남문에서 문·다리·동굴 없이 걸어 닿는 칸(`map.ts southwestOpen`)만 다닌다.
- **아무도 살지 않는다**: 새터 부지, 나무꾼 집, 고원 나무집을 없앴다. 건물 번호는 옛 저장 때문에 빈자리로 남긴다(`map.ts goneBuilding`). 옛 저장에서 거기 살던 사람은 `village/construction.ts rehomeFromGone`이 영주 빈집 → 정거장 숙소 → 떠돌이 순으로 옮긴다.
- **숲의 왕**: (44,207), 서쪽 큰길 바로 위의 작은 바위산 꼭대기. 남쪽 계단(x 46~47)으로만 오른다(사용자 결정, 2026-12-28).

## 배치나 그림을 고칠 때

밑그림은 이 PC의 `midas/mana-seed/wilds/sw/`에만 있다.

1. 그 폴더에서 `bash render10.sh`로 배치와 길을 확인한다.
2. `GAME=1 node south.mjs`로 칸 자료, 조각 자리, 그림을 다시 뽑는다.
3. `midas/`에서 `node scripts/place-southwest.mjs`, `node scripts/build-paper-map.mjs`를 차례로 돌린다.
4. 다리·문·동굴의 자리가 바뀌었으면 `southwestPlan.ts`도 고친다.

굴 방만 고칠 때는 `mana-seed/wilds/sw/caverooms.txt`를 고치고 그 폴더에서 `node caverooms.mjs`로 밑그림을 본 뒤 `GAME=1 node caverooms.mjs`를 돌린다. `cavePlan.ts`·`caveArt.ts`·그림 여덟 장이 새로 나온다. 지도 파일은 다시 만들지 않아도 된다.
5. `npm run test -- test-southwest test-town-plan`으로 확인한다.

생성기부터 다시 돌릴 때는 `place-mana-town` 다음, `build-paper-map` 앞에 `place-southwest`를 돌린다. 배포하려면 그림 여덟 장이 새로 생겼으므로 `npm run deploy:assets`가 먼저다.
