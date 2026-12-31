// 여관 말 우리의 말과 주인공의 말 (2026-12-27).
// - 여관 주인에게 말을 산다(actions.ts). 한 사람이 한 마리만 가진다.
// - 말 곁에서 [말 타기], 탄 채로 [내리기]. 타면 걸음이 빨라지고 다친 다리나 바닥난 기력에 느려지지 않는다.
// - 건물이나 물에는 타고 들어가지 못해 그 앞에서 저절로 내린다. 싸움이 나도 내린다.
// - 세워 둔 말은 새벽 다섯 시가 지나면 우리 집 앞에 와 있다. 말을 잃어버리는 일은 없다.
// 상태는 P.horse 하나다(선택 필드). 난수를 쓰지 않는다. 그림은 render/manaHorse.ts.

import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { Npc, Pos } from '../core/types';
import { I, indoor, pass, setLiveBlock, tile } from '../map/map';
import { LAKE } from '../map/tiles';
import { CB } from '../combat/combat';
import { P, pMonster } from '../player/player';
import { log } from '../ui/log';
import { addHouseLog } from './farmEconomy';
import { ladenWith } from '../player/bodyCarry';

/** 말 한 마리 값 (닢) */
export const HORSE_PRICE = 180;
/** 말을 탔을 때 한 걸음에 드는 시간 (걷기 = 1) */
export const RIDE_STEP = 0.6;

export interface StableHorse {
  /** 그림 번호 (Hardy Horse 팩의 털빛) */
  v: number;
  name: string;
  /** 말 우리 안 자리 */
  at: Pos;
  /** 보는 쪽: 2 왼쪽, 3 오른쪽 */
  dir: 2 | 3;
}
export const STABLE: readonly StableHorse[] = [
  { v: 1, name: '밤색 말', at: [116, 121], dir: 3 },
  { v: 4, name: '금빛 밤색 말', at: [120, 122], dir: 2 },
  { v: 10, name: '크림색 말', at: [120, 125], dir: 2 },
  { v: 7, name: '검은 밤색 말', at: [116, 126], dir: 3 },
];
/** 어미 곁의 망아지. 팔지 않는다 */
export const FOAL_AT: Pos = [118, 123];
/** 산 말을 내주는 자리: 말 우리 문 앞 */
const HANDOVER: Pos = [118, 129];

/** 아직 우리에 있는 말 */
export const stabled = () => STABLE.filter((h) => h.v !== P.horse?.v);

/** 지금 말을 타고 있나. 다른 데로 옮겨졌으면(쓰러져 의원에서 깨어남 등) 내린 것이다 */
export const riding = (): boolean => {
  const h = P.horse;
  return !!h?.riding && h.x === P.x && h.y === P.y && !CB && canRide();
};
const canRide = () => !pMonster() && !P.gone && !ladenWith() && !indoor(P.x, P.y) && tile[I(P.x, P.y)] !== LAKE;

/** 여관 주인에게서 말을 산다 */
export function buyHorse(v: number, seller: Npc): { ok: boolean; msg: string } {
  const h = STABLE.find((s) => s.v === v);
  if (!h) return { ok: false, msg: '그런 말은 없다.' };
  if (P.horse) return { ok: false, msg: '이미 말이 한 마리 있다.' };
  if (G.money < HORSE_PRICE) return { ok: false, msg: '돈이 모자라다.' };
  G.money -= HORSE_PRICE;
  seller.home.money += HORSE_PRICE;
  addHouseLog(seller.home, `${seller.name}: 말 한 마리 판매 +${HORSE_PRICE}닢`);
  P.horse = { v, x: HANDOVER[0], y: HANDOVER[1], day: dayOf() };
  stableTurn();
  return { ok: true, msg: `${h.name}을 ${HORSE_PRICE}닢에 샀다. 여관 말 우리 문 앞에 있다.` };
}

/** [E]로 할 수 있는 말 일. 없으면 null */
export function horseLabel(): string | null {
  const h = P.horse;
  if (!h) return null;
  if (riding()) return '내리기';
  const near = (h.x === P.x && h.y === P.y) || (h.x === P.x + P.facing[0] && h.y === P.y + P.facing[1]);
  return near && canRide() && !CB ? '말 타기' : null;
}
/** 타거나 내린다 */
export function horseAction() {
  const h = P.horse;
  if (!h || !horseLabel()) return;
  if (riding()) {
    delete h.riding;
    return;
  }
  P.x = h.x;
  P.y = h.y;
  h.riding = true;
}

/** 주인공이 한 칸 옮긴 뒤 (actions.ts move). wasRiding = 옮기기 전에 타고 있었나 */
export function carryRider(wasRiding: boolean) {
  const h = P.horse;
  if (!h || !wasRiding) return;
  if (canRide()) [h.x, h.y] = [P.x, P.y];
  else delete h.riding; // 문이나 물 앞에 말을 세워 둔다
}

/** 우리 집 문 앞의 빈 칸 */
function homeSpot(): Pos {
  const [dx, dy] = P.home.door;
  const spots: Pos[] = [[dx + 3, dy + 1], [dx + 2, dy + 1], [dx - 2, dy + 1], [dx + 3, dy + 2], [dx - 3, dy + 1], [dx, dy + 2]];
  return spots.find(([x, y]) => pass(x, y) && !indoor(x, y)) ?? [dx, dy + 1];
}

/** 매 턴 (world.ts): 우리에 남은 말이 선 칸을 막고, 내린 말을 새벽에 집으로 돌려보낸다 */
export function stableTurn() {
  setLiveBlock('stable', [...stabled().map((h) => h.at), FOAL_AT]);
  const h = P.horse;
  if (!h) return;
  if (h.riding && !riding()) delete h.riding;
  if (h.day === dayOf() || hourOf() < 5) return;
  h.day = dayOf();
  if (!h.riding) [h.x, h.y] = homeSpot();
}

/** 여관 주인 대화의 말 고르기 줄 */
export const horseOffers = (seller: Npc) => stabled().map((h) => ({
  label: `${h.name}을 산다 (${HORSE_PRICE}닢)`,
  disabled: G.money < HORSE_PRICE,
  fn: () => log(buyHorse(h.v, seller).msg),
}));
