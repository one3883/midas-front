// 주인공이 만들어 놓는 물건 (rules/recipes.ts의 placeable 제작법). 종류마다 다른 점은 아래 PLACEABLES 표 하나에 둔다.
// - 나무 상자: 한 칸. 집 안 바닥이나 집 둘레 땅. 바라보고 [E]로 열어 넣고 뺀다. 비어 있을 때만 다시 든다. G.placedChests.
// - 작업대: 가로 세 칸. 집 안 바닥이나 집 둘레 땅. 곁(2칸 안)에서 작업대가 있어야 하는 제작법(용광로)을 만든다. G.placedMachines.
// - 용광로: 가로 세 칸. 집 둘레 바깥 땅에만. 광석을 넣으면 시간이 지나 주괴가 나온다(rules/smelting.ts). G.placedMachines.
// - 손에 든 채(핫바에서 고른 칸) 바라보는 빈 칸에 [E]를 누르면 놓인다. 세 칸짜리는 바라보는 칸이 가운데가 되고,
//   옆을 보고 놓으면 내 쪽 칸을 비우도록 한 칸 더 멀리 놓인다.
// - 놓을 수 있는 곳: 주인공 집 안 바닥, 그리고 집 문 둘레 HOME_REACH칸 안의 바깥 땅(밭·잔해·풀포기 자리는 빼고).
// - 놓인 것은 칸을 막는다(map.ts pass ← registerPlacedBlocker).
// - 녹이는 중이거나 다 녹은 주괴가 든 용광로는 들 수 없다.
// - 저장은 save.ts G_KEYS. 도둑은 집 궤짝(b.chest)만 노리고 놓은 상자·작업대·용광로는 노리지 않는다.

import { G } from '../core/state';
import type { PlacedChest, PlacedMachine, Player } from '../core/types';
import { BARN_LOTS, BERRY_NODES, BOULDERS, FIBER_NODES, FLOWER_NODES, GRASS_NODES, HERB_NODES, I, W, bidA, pass, registerPlacedBlocker, tile } from '../map/map';
import { DOOR, FIELD, FLOOR, HOME_FIELD, fieldDebris } from '../map/tiles';
import { RECIPES } from '../rules/recipes';
import { smeltState } from '../rules/smelting';
import { choose } from '../ui/choice';
import { openFurnace } from '../ui/furnacePanel';
import { log } from '../ui/log';
import { BAG_FULL_MSG, addItem, hasRoom, heldItemId, removeItem } from './inventory';
import { P } from './player';
import { openBoxPut, openBoxTake, stockSummary } from './storageMenu';

/** 집 문에서 이만큼(가로·세로 큰 쪽) 떨어진 바깥 땅까지 상자를 놓을 수 있다 */
export const HOME_REACH = 6;

export type PlaceableKind = 'chest' | PlacedMachine['kind'];

interface PlaceableSpec {
  name: string;
  /** 놓인 칸(가운데)에서 가로로 막는 칸들 */
  offsets: number[];
  /** 집 안 바닥에 놓을 수 있나 */
  indoors: boolean;
  /** 집 안에 놓으려 할 때 하는 말 */
  indoorMsg?: string;
  /** 놓을 곳이 아닐 때 하는 말 */
  whereMsg: string;
  /** 놓은 뒤 하는 말 */
  placedMsg: string;
  /** 놓인 그림 [시트, x, y, 폭, 높이] (상자는 가구 F_CHEST 그림을 쓴다) */
  art?: readonly [string, number, number, number, number];
  /** 일하는 동안 그림: 같은 크기 프레임이 가로로 frames개 (첫 프레임 x, 프레임 간격 step) */
  busyArt?: { sheet: string; x: number; y: number; w: number; h: number; step: number; frames: number };
  /** 바라보고 [E]를 눌렀을 때 하는 말 (일하는 메뉴가 따로 없는 작업 자리) */
  lookMsg?: string;
}

export const PLACEABLES: Record<PlaceableKind, PlaceableSpec> = {
  chest: { name: '나무 상자', offsets: [0], indoors: true, whereMsg: '상자는 내 집 안이나 집 둘레 땅에만 놓는다.', placedMsg: '나무 상자를 내려놓았다. 바라보고 [E]를 누르면 연다.' },
  workbench: {
    name: '작업대', offsets: [-1, 0, 1], indoors: true, whereMsg: '작업대는 내 집 안이나 집 둘레 땅에만 놓는다.', placedMsg: '작업대를 내려놓았다. 곁에서 작업대가 있어야 하는 것을 만든다.',
    art: ['woodworkProps', 135, 13, 21, 14], lookMsg: '내가 짠 작업대다. 곁에 서면 작업대가 있어야 하는 것도 [제작] 쪽에서 만들 수 있다.',
  },
  furnace: {
    name: '용광로', offsets: [-1, 0, 1], indoors: false, indoorMsg: '불을 집 안에 들일 수는 없다.', whereMsg: '용광로는 내 집 둘레 바깥 땅에만 놓는다.', placedMsg: '용광로를 내려놓았다. 바라보고 [E]를 누르면 광석을 넣는다.',
    art: ['blacksmithProps', 39, 1, 18, 29], busyArt: { sheet: 'furnaceWorking', x: 7, y: 1, w: 18, h: 29, step: 32, frames: 8 },
  },
  // 나중 작업 자리(모루·제재소·베틀·실험대 등)는 RECIPES에 한 줄, 여기 한 줄, PlacedMachine kind에 이름 하나를 더한다.
  // 일하는 메뉴가 없으면 lookMsg만 두면 작업대처럼 "곁에서 만드는 자리"가 된다.
};

/** 이 작업 자리가 지금 일하는 중인가 (그림을 바꾼다). 지금은 녹이는 중인 용광로뿐 */
export const machineBusy = (m: PlacedMachine) => m.kind === 'furnace' && smeltState(m).kind === 'busy';

export const isPlaceableKind = (id: string): id is PlaceableKind => id in PLACEABLES;

/** 이 칸을 차지한 작업대·용광로 (가운데 칸이 아니어도 찾는다) */
export const placedMachineAt = (i: number): PlacedMachine | undefined =>
  G.placedMachines.find((m) => PLACEABLES[m.kind].offsets.some((d) => m.i + d === i));

registerPlacedBlocker((i) => (G.placedChests.length > 0 && G.placedChests.some((c) => c.i === i)) || (G.placedMachines.length > 0 && !!placedMachineAt(i)));

export const placedChestAt = (i: number): PlacedChest | undefined => G.placedChests.find((c) => c.i === i);

/** 풀포기·약초·꽃·섬유·큰 바위 자리 (칸을 막지 않는 것도 있어 따로 본다) */
let nodeCells: Set<number> | null = null;
function isNodeCell(i: number) {
  if (!nodeCells) {
    nodeCells = new Set<number>();
    for (const list of [GRASS_NODES, BERRY_NODES, HERB_NODES, FLOWER_NODES, FIBER_NODES, BOULDERS]) for (const n of list) nodeCells.add(I(n.x, n.y));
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

/** 외양간을 세울 터의 칸인가 */
const onBarnLot = (i: number) => BARN_LOTS.some((l) => i % W >= l.x && i % W < l.x + l.w && ((i / W) | 0) >= l.y && ((i / W) | 0) < l.y + l.h);

/** 축사 터가 옮겨지기 전의 저장: 새 터에 놓인 상자·작업대·용광로를 가장 가까운 빈 땅으로 옮긴다 (save.ts) */
export function clearBarnLots() {
  const move = (p: { i: number }, kind: PlaceableKind) => {
    const { offsets } = PLACEABLES[kind];
    if (!offsets.some((d) => onBarnLot(p.i + d))) return;
    for (let r = 1; r <= 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const to = p.i + dy * W + dx;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && offsets.every((d) => bidA[to + d] < 0 && !cellBlockReason(P, to + d))) { p.i = to; return; }
    }
  };
  for (const c of G.placedChests) move(c, 'chest');
  for (const m of G.placedMachines) move(m, m.kind);
}

/** 이 칸(가운데)에 그 물건을 놓을 수 있나. 안 되면 이유. 세 칸짜리는 세 칸을 다 본다 */
export function placeBlockReason(actor: Player, i: number, kind: PlaceableKind = 'chest'): string | null {
  if (i < 0) return '거기에는 놓을 수 없다.';
  const spec = PLACEABLES[kind];
  if (!spec.indoors && actor.home && bidA[i] === actor.home.id) return spec.indoorMsg ?? spec.whereMsg;
  for (const d of spec.offsets) {
    const c = i + d;
    if (!inHomeGround(actor, c) || (bidA[c] !== bidA[i])) return spec.whereMsg;
    const why = cellBlockReason(actor, c);
    if (why) return why;
  }
  return null;
}

/** 한 칸이 비어 있어 무언가 놓을 수 있나 */
function cellBlockReason(actor: Player, i: number): string | null {
  const t = tile[i];
  const x = i % W;
  const y = (i / W) | 0;
  if (t === DOOR || t === FIELD || t === HOME_FIELD || fieldDebris[t]) return '거기에는 놓을 수 없다. 빈 땅을 바라봐야 한다.';
  const h = actor.home!;
  if ((x === h.door[0] && y === h.door[1]) || (x === h.door[0] && y === h.door[1] + 1) || (x === h.door[0] && y === h.door[1] - 1)) return '문 앞을 막을 수는 없다.';
  if (!pass(x, y) || isNodeCell(i) || onBarnLot(i)) return '거기에는 놓을 수 없다. 빈 땅을 바라봐야 한다.';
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
  if (!heldItemId(actor)) return null;
  const s = actor.inv[actor.hand];
  if (!s || s.n <= 0) return null;
  return Object.values(RECIPES).some((r) => r.placeable && r.result.item === s.id) ? s.id : null;
}

/** 세 칸짜리를 옆을 보고 놓으면, 내 칸을 비우도록 가운데를 한 칸 더 멀리 둔다 */
export function placeAnchor(actor: Player, i: number, kind: PlaceableKind): number {
  if (i < 0 || PLACEABLES[kind].offsets.length < 2) return i;
  const x = i % W;
  const y = (i / W) | 0;
  return y === actor.y && x !== actor.x ? i + Math.sign(x - actor.x) : i;
}

/** 작업대·용광로를 바라보는 칸에 놓는다 */
export function placeMachine(actor: Player, i: number, kind: PlacedMachine['kind']): { ok: boolean; msg: string } {
  const at = placeAnchor(actor, i, kind);
  const why = placeBlockReason(actor, at, kind);
  if (why) return { ok: false, msg: why };
  if (!removeItem(actor.inv, kind, 1)) return { ok: false, msg: `가진 ${PLACEABLES[kind].name}가 없다.` };
  G.placedMachines.push({ i: at, kind });
  return { ok: true, msg: PLACEABLES[kind].placedMsg };
}

/** 작업대·용광로를 다시 들어 가방에 넣는다. 용광로에 무언가 들어 있으면 못 든다 */
export function pickUpMachine(actor: Player, m: PlacedMachine): { ok: boolean; msg: string } {
  const name = PLACEABLES[m.kind].name;
  if (m.job) return { ok: false, msg: G.mins < m.job.readyAt ? '불이 꺼지고 주괴를 꺼내야 용광로를 들 수 있다.' : '든 주괴를 꺼내야 용광로를 들 수 있다.' };
  if (!hasRoom(actor.inv, m.kind)) return { ok: false, msg: BAG_FULL_MSG };
  G.placedMachines = G.placedMachines.filter((x) => x !== m);
  addItem(actor.inv, m.kind, 1);
  return { ok: true, msg: `${name}를 들어 가방에 넣었다.` };
}

/** 놓인 작업대·용광로를 쓴다. 용광로는 큰 화면(ui/furnacePanel.ts)을 연다 */
export function openMachineMenu(actor: Player, m: PlacedMachine) {
  if (m.kind === 'furnace') {
    openFurnace(actor, m, () => pickUpMachine(actor, m));
    return;
  }
  const { name, lookMsg } = PLACEABLES[m.kind];
  choose(lookMsg ?? `내가 놓은 ${name}다.`, [{ label: `${name}를 든다`, fn: () => log(pickUpMachine(actor, m).msg) }, { label: '그만둔다', fn: () => {} }], '나레이션');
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
  const m = i >= 0 ? placedMachineAt(i) : undefined;
  if (m) {
    openMachineMenu(actor, m);
    return true;
  }
  const held = heldPlaceable(actor);
  if (!held || !isPlaceableKind(held)) return false;
  const res = held === 'chest' ? placeChest(actor, i) : placeMachine(actor, i, held);
  log(res.msg);
  return true;
}

