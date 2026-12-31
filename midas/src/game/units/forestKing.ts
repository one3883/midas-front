// 숲의 왕: 남서 가을빛 구릉, 서쪽 큰길 바로 위 작은 바위산 꼭대기에 사는 뒤틀린 자 하나 (프롤로그 7장 보스)
//
// 2026-12-31부터 게임에 나오지 않는다 (rules/storySwitch.ts STORY.forestKing). 아래는 남겨 둔 코드다.
// - 늘 같은 자리(FOREST_KING_ANCHOR)에 있고 바위산을 내려오지 않는다. 우연(chance·rpick)을 쓰지 않는다.
// - 꼭대기에 올라와 눈에 들어오면 덤빈다(units/awareness.ts checkDiscovery가 '발견'으로 전투를 연다).
// - 고유 물건 '숲의 왕의 핵'은 2026-12-31부터 나오지 않는다(rules/storySwitch.ts STORY.scholar).
// - 쓰러지고 FOREST_KING_RESPAWN일 뒤 새벽에 다시 자리를 잡는다(village/events.ts → ensureForestKing).
// - 황무지 뒤틀린 자 규칙(달아남·새로 나타남·길 위 유인·사냥꾼 표적)에서는 빠진다.
import { G } from '../core/state';
import { dayOf } from '../core/time';
import type { Foe, Pos } from '../core/types';
import { epass } from '../map/map';
import { D8, cheb } from '../map/path';
import { addStoryItem } from '../player/inventory';
import { P } from '../player/player';
import { STORY } from '../rules/storySwitch';
import { face } from './awareness';
import { MAT_COLOR } from './people';
import { foeFightTurn, partyFights } from './questFight';

export const FOREST_KING_NAME = '숲의 왕';
export const FOREST_KING_CORE = 'forestKingCore';

/** 주인공이 쓰러뜨렸다. 핵을 얻었으면 true. 핵은 이야기를 다시 짜는 동안 나오지 않는다 (rules/storySwitch.ts) */
export function grantHuntedForestCore(): boolean {
  if (!STORY.scholar) return false;
  addStoryItem(P.inv, FOREST_KING_CORE);
  (G.partyCore ??= { held: 0, stocked: 0 }).playerSource = 'hunted';
  return true;
}
/** 바위산 꼭대기 (안쪽 x 37..61, y 205..211, 계단은 아래쪽 x 46..47). 사용자가 정한 자리다 (2026-12-28) */
export const FOREST_KING_ANCHOR: Pos = [44, 207];
/** 쓰러진 뒤 다시 자리를 잡기까지 걸리는 날 */
export const FOREST_KING_RESPAWN = 10;
const MAT = '이끼 낀 돌';

export const forestKingOf = () => G.foes.find((f) => f.forestKing);

export function makeForestKing(): Foe {
  const [x, y] = FOREST_KING_ANCHOR;
  return {
    kind: 'tw', name: FOREST_KING_NAME, mat: MAT, x, y,
    hp: 70, max: 70, armor: 3, dmg: 6, hit: 0.6,
    color: MAT_COLOR[MAT], sleep: 0, aggr: true, sight: 4, slow: true,
    facing: [0, 1], anchor: [x, y], forestKing: true,
    desc: `바위산 꼭대기를 차지한 뒤틀린 자. ${MAT} 갑옷이 나무껍질처럼 겹겹이 자랐다. 구릉 짐승들도 이 바위산에는 오르지 않는다.`,
  };
}

/** 없고, 쓰러진 지 FOREST_KING_RESPAWN일이 지났으면 바위산 꼭대기에 다시 세운다 */
export function ensureForestKing(d = dayOf()) {
  if (!STORY.forestKing || forestKingOf()) return;
  if (d - G.forestKingDeadDay < FOREST_KING_RESPAWN) return;
  G.foes.push(makeForestKing());
}

/** 쓰러졌다 (주인공이든 다른 사람이든) */
export function forestKingFell() {
  G.forestKingDeadDay = dayOf();
}

/**
 * 매 턴 움직임 (units/foes.ts updateFoe가 맨 앞에서 부른다). 우연을 쓰지 않는다.
 * 자리에서 밀려났으면 한 칸씩 돌아가고, 가까이(시야 안) 온 주인공 쪽을 바라본다.
 */
export function forestKingStep(f: Foe) {
  if (partyFights(f)) return foeFightTurn(f, true); // 토벌대가 올라와 있다
  const [ax, ay] = f.anchor ?? FOREST_KING_ANCHOR;
  if (!P.gone && cheb(f, P) <= f.sight) {
    face(f, Math.sign(P.x - f.x), Math.sign(P.y - f.y));
    return;
  }
  if (f.x === ax && f.y === ay) return;
  let best: [number, number] | null = null;
  let bd = cheb(f, { x: ax, y: ay });
  for (const [dx, dy] of D8) {
    const nx = f.x + dx;
    const ny = f.y + dy;
    if (!epass(nx, ny) || (nx === P.x && ny === P.y)) continue;
    const nd = Math.max(Math.abs(nx - ax), Math.abs(ny - ay));
    if (nd < bd) {
      bd = nd;
      best = [dx, dy];
    }
  }
  if (!best) return;
  face(f, best[0], best[1]);
  f.x += best[0];
  f.y += best[1];
}
