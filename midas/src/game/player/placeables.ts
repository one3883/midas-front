// 주인공이 만들어 놓는 물건: 지금은 나무 상자 하나 (rules/recipes.ts chest, placeable).
// - 상자를 손에 든 채(핫바에서 고른 칸) 바라보는 빈 칸에 [E]를 누르면 놓인다.
// - 놓을 수 있는 곳: 주인공 집 안 바닥, 그리고 집 문 둘레 HOME_REACH칸 안의 바깥 땅(밭·잔해·풀포기 자리는 빼고).
// - 놓인 상자는 칸을 막는다(map.ts pass ← registerPlacedBlocker). 바라보고 [E]를 누르면 열어서 넣고 뺀다.
// - 비어 있을 때만 다시 들어 가방에 넣는다.
// - 칸·돈·물건은 G.placedChests에 담겨 저장된다(save.ts G_KEYS). 도둑은 집 궤짝(b.chest)만 노리고 이 상자는 노리지 않는다.

import { G } from '../core/state';
import type { PlacedChest, Player } from '../core/types';
import { BOULDERS, FIBER_NODES, FLOWER_NODES, GRASS_NODES, HERB_NODES, I, W, bidA, pass, registerPlacedBlocker, tile } from '../map/map';
import { DOOR, FIELD, FLOOR, HOME_FIELD, fieldDebris } from '../map/tiles';
import { RECIPES } from '../rules/recipes';
import { choose } from '../ui/choice';
import { log } from '../ui/log';
import { BAG_FULL_MSG, RELIC_FIRST, addItem, hasRoom, removeItem } from './inventory';
import { openBoxPut, openBoxTake, stockSummary } from './storageMenu';

/** 집 문에서 이만큼(가로·세로 큰 쪽) 떨어진 바깥 땅까지 상자를 놓을 수 있다 */
export const HOME_REACH = 6;

registerPlacedBlocker((i) => G.placedChests.length > 0 && G.placedChests.some((c) => c.i === i));

export const placedChestAt = (i: number): PlacedChest | undefined => G.placedChests.find((c) => c.i === i);

/** 풀포기·약초·꽃·섬유·큰 바위 자리 (칸을 막지 않는 것도 있어 따로 본다) */
let nodeCells: Set<number> | null = null;
function isNodeCell(i: number) {
  if (!nodeCells) {
    nodeCells = new Set<number>();
    for (const list of [GRASS_NODES, HERB_NODES, FLOWER_NODES, FIBER_NODES, BOULDERS]) for (const n of list) nodeCells.add(I(n.x, n.y));
    for (const b of BOULDERS) nodeCells.add(I(b.x + 1, b.y));
  }
  return nodeCells.has(i);
}

/** 이 칸이 주인공 집 안이거나 집 둘레 땅인가 */
export function inHomeGround(actor: Player, i: number): boolean {
  const h = actor.home;
  if (!h) return false;
  if (bidA[i] === h.id) return tile[i] === FLOOR;
  if (bidA[i] >= 0) return false;
  const x = i % W;
  const y = (i / W) | 0;
  return Math.max(Math.abs(x - h.door[0]), Math.abs(y - h.door[1])) <= HOME_REACH;
}

/** 이 칸에 상자를 놓을 수 있나. 안 되면 이유 */
export function placeBlockReason(actor: Player, i: number): string | null {
  if (i < 0) return '거기에는 놓을 수 없다.';
  if (!inHomeGround(actor, i)) return '상자는 내 집 안이나 집 둘레 땅에만 놓는다.';
  const t = tile[i];
  const x = i % W;
  const y = (i / W) | 0;
  if (t === DOOR || t === FIELD || t === HOME_FIELD || fieldDebris[t]) return '거기에는 놓을 수 없다. 빈 땅을 바라봐야 한다.';
  const h = actor.home!;
  if ((x === h.door[0] && y === h.door[1]) || (x === h.door[0] && y === h.door[1] + 1) || (x === h.door[0] && y === h.door[1] - 1)) return '문 앞을 막을 수는 없다.';
  if (!pass(x, y) || isNodeCell(i)) return '거기에는 놓을 수 없다. 빈 땅을 바라봐야 한다.';
  const busy =
    (actor.x === x && actor.y === y) ||
    G.items.some((it) => it.x === x && it.y === y) ||
    G.npcs.some((n) => n.x === x && n.y === y) ||
    G.foes.some((f) => f.x === x && f.y === y) ||
    G.animals.some((a) => a.x === x && a.y === y);
  if (busy) return '무언가 그 자리에 있다.';
  return null;
}

/** 손에 든 칸이 놓을 수 있는 물건인가 (그 물건 id) */
export function heldPlaceable(actor: Player): string | null {
  if (actor.hand >= RELIC_FIRST) return null;
  const s = actor.inv[actor.hand];
  if (!s || s.n <= 0) return null;
  return Object.values(RECIPES).some((r) => r.placeable && r.result.item === s.id) ? s.id : null;
}

/** 바라보는 칸에 상자를 놓는다 */
export function placeChest(actor: Player, i: number): { ok: boolean; msg: string } {
  const why = placeBlockReason(actor, i);
  if (why) return { ok: false, msg: why };
  if (!removeItem(actor.inv, 'chest', 1)) return { ok: false, msg: '가진 나무 상자가 없다.' };
  G.placedChests.push({ i, money: 0, items: {} });
  return { ok: true, msg: '나무 상자를 내려놓았다. 바라보고 [E]를 누르면 연다.' };
}

const isEmpty = (c: PlacedChest) => c.money <= 0 && Object.values(c.items).every((n) => n <= 0);

/** 빈 상자를 다시 들어 가방에 넣는다 */
export function pickUpChest(actor: Player, c: PlacedChest): { ok: boolean; msg: string } {
  if (!isEmpty(c)) return { ok: false, msg: '안에 든 것을 모두 꺼내야 상자를 들 수 있다.' };
  if (!hasRoom(actor.inv, 'chest')) return { ok: false, msg: BAG_FULL_MSG };
  G.placedChests = G.placedChests.filter((x) => x !== c);
  addItem(actor.inv, 'chest', 1);
  return { ok: true, msg: '빈 나무 상자를 들어 가방에 넣었다.' };
}

/** 놓인 상자 메뉴 */
export function openPlacedChestMenu(actor: Player, c: PlacedChest) {
  const back = () => openPlacedChestMenu(actor, c);
  choose(
    `내가 짠 나무 상자다.\n상자: ${c.money}닢 · ${stockSummary(c.items)}`,
    [
      { label: '넣는다', fn: () => openBoxPut(c, '나무 상자', '넣기', back) },
      { label: '꺼낸다', fn: () => openBoxTake(c, '나무 상자', back) },
      {
        label: isEmpty(c) ? '상자를 든다' : '상자를 든다 (비워야 한다)',
        disabled: !isEmpty(c),
        fn: () => {
          const res = pickUpChest(actor, c);
          log(res.msg);
        },
      },
      { label: '그만둔다', fn: () => {} },
    ],
    '나레이션',
  );
}

/** [E]: 바라보는 칸의 상자를 열거나, 든 상자를 놓는다. 한 일이 있으면 true */
export function tryPlaceableAction(actor: Player, i: number): boolean {
  const c = i >= 0 ? placedChestAt(i) : undefined;
  if (c) {
    openPlacedChestMenu(actor, c);
    return true;
  }
  if (heldPlaceable(actor) !== 'chest') return false;
  const res = placeChest(actor, i);
  log(res.msg);
  return true;
}

