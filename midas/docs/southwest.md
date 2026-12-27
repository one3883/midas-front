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
| `src/game/player/deck.ts` | 다리 위 걷기(`P.onDeck`), 동굴로 드나들기, 주인공 길찾기 |
| `src/game/village/southwest.ts` | 돌문 묻기, 경고판 읽기, 눌렀을 때 설 자리 |
| `src/game/render/southwest.ts` | 그리기 |
| `src/game/render/southwestArt.ts` | 조각과 자리. **손으로 고치지 않는다** |
| `mana-seed/place/sw-ground-*.png`, `sw-stand-*.png` | 계절마다 두 장씩. git에 없다 |

## 규칙

- **돌문**: 문 칸은 늘 막혀 있다. 주인공만 곁에서 [들어간다]·[돌아선다]를 골라 건너편으로 넘어간다. 안에 그 문의 적(`Foe.gate` = 문 id)이 살아 있으면 나올 수 없다. **지금은 `gate`를 단 적이 하나도 없어 그냥 드나든다.** 적의 종류와 자리는 사용자가 정한다.
- **다리**: 위는 주인공만 걷는다. 주민과 적은 다리 밑 골짜기로 지난다.
- **동굴**: 위로 걸어 들어가면 짝 동굴 앞으로 나온다. 짝은 1-12, 2-11, 3-8, 4-7, 5-10, 6-9. 사이의 동굴 방은 아직 없다.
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
5. `npm run test -- test-southwest test-town-plan`으로 확인한다.

생성기부터 다시 돌릴 때는 `place-mana-town` 다음, `build-paper-map` 앞에 `place-southwest`를 돌린다. 배포하려면 그림 여덟 장이 새로 생겼으므로 `npm run deploy:assets`가 먼저다.
