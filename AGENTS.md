# AGENTS.md

이 저장소의 규칙과 세계관은 [CLAUDE.md](CLAUDE.md)에 있다. 어느 AI 도구로 작업하든 작업 전에 반드시 읽고 따른다. `midas/CLAUDE.md`는 같은 내용의 사본이므로, 고칠 때는 두 파일을 똑같이 고친다.

게임 코드를 수정하기 전에 루트의 [월드 아키텍처](ARCHITECTURE.md)를 읽고 상태 소유권·의존 방향·검증 경로를 따른다.

이어서 작업한다면 [인수인계 문서](midas/docs/HANDOFF.md) 맨 위의 요약부터 읽는다. 새 게임 기능을 설계할 때는 [기능 개발과 멀티 대비 기준](midas/docs/feature-design.md)을 참고한다. 프롤로그 이야기는 [midas/prologue.md](midas/prologue.md)에 있다.

## 작업 위치 (시작 전에 반드시 확인)

- 작업 폴더는 `C:/midas-front`, 작업 브랜치는 `map-moat-walled-life`다.
- 시작하기 전에 `git rev-parse --show-toplevel`과 `git branch --show-current`로 둘 다 확인한다.
- **둘 중 하나라도 다르면 브랜치를 바꾸거나 다른 폴더로 옮기지 말고, 멈추고 사용자에게 묻는다.** `git switch`, `git checkout`, `git stash`, `git reset`은 사용자가 시킬 때만 쓴다.
- `C:/midas-front/.portrait-feature-village-60` 같은 다른 워크트리는 옛 브랜치다. 읽지도 고치지도 않는다.
- 작업 브랜치가 바뀌면 이 절을 먼저 고친다.

## 확인과 마무리

- 게임 코드: `midas/src/game/` (Phaser 3, TypeScript)
- 확인: `cd midas && npm run check` (타입 빌드 + 게임 코드 린트 + 통합 테스트). 세 가지가 모두 통과해야 작업이 끝난 것이다. 실패하면 출력과 함께 그대로 알린다
- `npm run sim`은 사용자가 시킬 때만 돌린다
- 작업이 끝나면 바꾼 파일 목록(`git status --short`)을 보고에 붙인다. 시킨 일과 상관없는 파일(그림, 지도, 다른 문서)을 건드렸으면 왜 건드렸는지 밝힌다
- 사용자와는 한국어로 이야기한다
- 커밋은 사용자가 요청할 때만 한다
- **작업 하나를 끝낼 때마다 문서를 반드시 갱신한다.** 문서를 고쳐야 작업이 끝난 것이다. [인수인계 문서](midas/docs/HANDOFF.md) 맨 위 요약은 "넘겨줄 때" 형식에 맞춰 고친다. 파일 구조나 상태 소유권이 바뀌었다면 [ARCHITECTURE.md](ARCHITECTURE.md)도 고친다. 관련 기능 문서(`midas/docs/*.md`, `midas/prologue.md`)도 함께 맞춘다

## 지금의 작업 방식 (CLAUDE.md "개발 방식"보다 우선)

2026-12부터 사용자는 **게임 완성이 먼저**다. CLAUDE.md에는 "비슷한 함수는 하나만 쓰고 나머지는 사용자가 써 보게 문제로 남긴다"고 되어 있지만, 지금은 그렇게 하지 않는다. 기능은 끝까지 다 구현하고, 연습 문제로 남기지 않는다. 무엇을 왜 그렇게 썼는지 짧게 설명하는 것과, 한 번에 확인할 수 있는 크기로 나눠 진행하는 것은 그대로 지킨다.
