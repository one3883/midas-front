// 이야기를 다시 짜는 동안 게임에서 빼 둔 줄기 (2026-12-31 사용자 결정).
//
// scholar: 떠돌이 학자와 숲의 왕의 핵. 꺼져 있으면
//   - 학자가 나타나지 않고, 약·십자회 명령·계절 주문(prologue/scholar.ts·restore.ts)이 열리지 않는다
//   - 숲의 왕은 그대로 살지만 쓰러뜨려도 핵이 나오지 않는다. 토벌대도 핵을 얻거나 잡화점에 맡기지 않는다
//   - 옛 저장을 불러오면 학자와 그 물건을 치운다 (save.ts → prologue/scholar.ts clearScholarStory)
// 게임 안에서는 바꾸지 않는다. 남겨 둔 대본을 보는 테스트만 켠다.
export const STORY = { scholar: false };
