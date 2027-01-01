// 보통 뒤틀린 자의 전투 그림 (art/combat/twisted/<그림>.png): 기괴한 판금 기사 열여섯을 재질과 상관없이 돌려 쓴다 (2027-01-01 사용자 결정).
// 자리를 지키는 적과 보스의 그림은 여기서 고르지 않는다(map/southwestPosts.ts·eternalPosts.ts의 art).
// 그림은 모두 왼쪽을 본다(적 자리 그대로, 뒤집지 않는다). 오리기: node scripts/build-twisted-art.mjs

import { hash01 } from '../core/random';
import type { Foe } from '../core/types';

/** 이빨 투구 · 긴 목 · 가슴 머리 · 배 입 · 손 망토 · 꽃 투구 · 얼굴 갑옷 · 제 투구를 든 기사, 그리고 등 촉수 · 외날개 · 꼬리 칼 · 어깨 송곳 · 지네 · 쌍날개 · 부엉이 · 반쯤 먹힌 기사 */
export const KNIGHTS = ['iron', 'bone', 'chest-head', 'belly-maw', 'many-hands', 'bloom-helm', 'face-crown', 'own-helm',
  'back-claws', 'blade-wing', 'tail-blade', 'shoulder-drill', 'centipede', 'twin-wings', 'owl-grin', 'half-eaten'] as const;
export type TwistedArtKey = (typeof KNIGHTS)[number];

/** 사람일 때의 번호(`life.originId`)로 고르므로 한 사람은 저장하고 불러와도 늘 같은 그림이다. 번호가 없는 것(회관 던전, 호수)은 바뀌지 않는 값으로 고른다 */
export function twistedArtKey(f: Pick<Foe, 'life' | 'origin' | 'mat' | 'twistedPart' | 'dungeon'>): TwistedArtKey {
  const word = [...`${f.origin ?? ''}${f.mat ?? ''}${f.twistedPart ?? ''}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7);
  const who = f.life ? f.life.originId : word + (f.dungeon ?? 0);
  return KNIGHTS[Math.floor(hash01(who, 0, 1213) * KNIGHTS.length)];
}
