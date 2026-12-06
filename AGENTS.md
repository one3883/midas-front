# AGENTS.md

이 저장소의 규칙과 세계관은 [CLAUDE.md](CLAUDE.md)에 있다. 어느 AI 도구로 작업하든 작업 전에 반드시 읽고 따른다. `midas/CLAUDE.md`는 같은 내용의 사본이므로, 고칠 때는 두 파일을 똑같이 고친다.

게임 코드를 수정하기 전에 루트의 [월드 아키텍처](ARCHITECTURE.md)를 읽고 상태 소유권·의존 방향·검증 경로를 따른다.

이어서 작업한다면 [인수인계 문서](midas/docs/HANDOFF.md) 맨 위의 요약부터 읽는다. 새 게임 기능을 설계할 때는 [기능 개발과 멀티 대비 기준](midas/docs/feature-design.md)을 참고한다. 프롤로그 이야기는 [midas/prologue.md](midas/prologue.md)에 있다.

- 작업 브랜치: `feature/village-economy` (2026-12-06 최신 `main`에서 갈라졌다. `prologue`는 이미 `main`에 합쳐졌다). `git checkout feature/village-economy` 후 시작한다
- 게임 코드: `midas/src/game/` (Phaser 3, TypeScript)
- 확인: `cd midas && npx tsc -b && npx eslint src/game`
- 사용자와는 한국어로 이야기한다
- 커밋은 사용자가 요청할 때만 한다
- **작업 하나를 끝낼 때마다 문서를 반드시 갱신한다.** 문서를 고쳐야 작업이 끝난 것이다. [인수인계 문서](midas/docs/HANDOFF.md) 맨 위 요약은 "넘겨줄 때" 형식에 맞춰 고친다. 파일 구조나 상태 소유권이 바뀌었다면 [ARCHITECTURE.md](ARCHITECTURE.md)도 고친다. 관련 기능 문서(`midas/docs/*.md`, `midas/prologue.md`)도 함께 맞춘다

## 지금의 작업 방식 (CLAUDE.md "개발 방식"보다 우선)

2026-12부터 사용자는 **게임 완성이 먼저**다. CLAUDE.md에는 "비슷한 함수는 하나만 쓰고 나머지는 사용자가 써 보게 문제로 남긴다"고 되어 있지만, 지금은 그렇게 하지 않는다. 기능은 끝까지 다 구현하고, 연습 문제로 남기지 않는다. 무엇을 왜 그렇게 썼는지 짧게 설명하는 것과, 한 번에 확인할 수 있는 크기로 나눠 진행하는 것은 그대로 지킨다.
