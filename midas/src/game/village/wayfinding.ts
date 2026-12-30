// 길 찾기: 갈림길 팻말 읽기. 광장 안내판은 없앴다(2026-12-30 사용자 결정. 마을 소식은 중앙 여관 주인이 들려준다). 마을 사람에게 길을 묻는 선택지는 없앴다(2026-12-27 사용자 결정).
// 지도와 함께 쓰는 길잡이다. 팻말로 어느 길로 가야 하는지 알려 준다.
// 방향·거리 계산은 rules/wayfinding.ts.

import { type Signpost, readSignpost } from '../rules/wayfinding';
import { say } from '../ui/choice';
import { openQuestBoard } from '../ui/questPanel';
import { HORSE_PRICE } from './horses';
import { readHoursSign } from './shops';

/** 팻말 앞에서 [말 걸기] */
export function readSign(s: Signpost) {
  if (s.kind === 'hours') {
    readHoursSign(s); // 가게 영업시간 팻말 (village/shops.ts)
    return;
  }
  if (s.kind === 'quest') return openQuestBoard(); // 중앙 여관 의뢰 게시판 (ui/questPanel.ts)
  if (s.kind === 'stable') {
    say('말 우리 팻말', `「말 팝니다」\n한 마리에 ${HORSE_PRICE}닢. 살 사람은 중앙 여관 주인을 찾으시오.\n(말을 타면 훨씬 빠르게 이동할 수 있음!)`);
    return;
  }
  const lines = readSignpost(s);
  if (!lines.length) {
    say('길 팻말', '글자가 닳아 읽을 수 없다.');
    return;
  }
  say('길 팻말', '갈래마다 칼로 새긴 글자가 있다.\n' + lines.map((l) => `${l.arrow} ${l.dir}: ${l.names.join(', ')}`).join('\n'));
}
