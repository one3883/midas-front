// 이야기를 다시 짜는 동안 게임에서 빼 둔 줄기 (2026-12-31 사용자 결정).
//
// scholarMeet: 떠돌이 학자가 나타나 팔을 캐묻고 마을에 눌러사는 것까지 (2027-01-01, docs/story-step1-plan.md 4번). 약도 재료도 주지 않는다.
//
// scholar: 학자의 옛 대본과 숲의 왕의 핵. 꺼져 있으면
//   - 약·십자회 명령·계절 주문(prologue/scholar.ts·restore.ts)이 열리지 않는다
//   - 숲의 왕을 쓰러뜨려도 핵이 나오지 않는다. 토벌대도 핵을 얻거나 잡화점에 맡기지 않는다
//   - 옛 저장을 불러오면 그 물건을 치운다. scholarMeet까지 꺼져 있으면 학자도 치운다 (save.ts → prologue/scholar.ts clearScholarStory)
//
// forestKing: 바위산의 숲의 왕 (2026-12-31 사용자 결정으로 폐기. 중간보스부터는 모두 뒤틀린 자로 새로 만든다). 꺼져 있으면
//   - 바위산 꼭대기에 서지 않고(units/forestKing.ts), 게시판에도 붙지 않는다(village/questBoard.ts)
//   - 옛 저장을 불러오면 서 있던 왕을 치우고, 맡은 의뢰는 없던 일로 돌린다 (save.ts → questBoard.ts clearForestKing)
// 게임 안에서는 바꾸지 않는다. 남겨 둔 대본을 보는 테스트만 켠다.
export const STORY = { scholarMeet: true, scholar: false, forestKing: false };
