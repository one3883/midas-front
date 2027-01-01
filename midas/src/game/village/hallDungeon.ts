// 마을 회관의 비밀 벽과 그 안쪽 던전 (방 자료는 map/dungeonPlan.ts, 그림은 render/mana.ts drawSecretWall).
//
//   - 집무실 레버 곁에서 [말 걸기]를 누르거나 레버를 누르면 벽이 열리고 닫힌다. 회관에 깨어 있는 눈이 있으면 손대지 못한다.
//   - 벽은 주인공이 회관을 나서면 저절로 닫힌다. 그래서 마을 사람은 이 벽을 모른다.
//   - 던전의 뒤틀린 자는 주인공이 안에 있는 동안만 세계에 있다. 나가면 거두고, 쓰러뜨린 것과 비운 궤짝만 적어 둔다.
//     주민의 하루나 황무지의 뒤틀린 자 셈에 섞이지 않고, 문이 닫힌 실내에서 못 움직이는 적의 규칙도 여기서만 따로 푼다.
//   - 우연(chance)을 새로 쓰지 않는다.
import { G } from '../core/state';
import type { Foe, Pos } from '../core/types';
import { DUNGEON_FOES, DUNGEON_ROOM } from '../map/dungeonPlan';
import { HALL_SECRET, I, MANOR_DUNGEON, bidA, lordH, warpIn } from '../map/map';
import { cheb } from '../map/path';
import { inDungeon, joinWall, slideWall } from '../map/secretWall';
import { ITEM_NAMES, BAG_FULL_MSG, addItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { RELICS, equipRelic } from '../player/relics';
import { log } from '../ui/log';
import { takeVault } from './relicTrade';
import { COLD } from '../rules/relicArms';
import { crateEmpty, VAULT, vaultRelics } from '../map/dungeonCrates';
import { playSfx } from '../ui/sfx';
import { canSee } from '../units/awareness';
import { TW_MATS } from '../units/foes';
import { J } from '../core/korean';

/** 저장에 남는 던전의 상태 */
export interface HallDungeon {
  /** 비밀 벽이 열려 있다 */
  open?: boolean;
  /** 주인공이 안에 있어 적을 풀어 놓았다 */
  inside?: boolean;
  /** 쓰러뜨렸거나 데리고 나간 적 (DUNGEON_FOES 번호) */
  dead: number[];
  /** 비운 궤짝 (LOOT 번호) */
  taken: number[];
}

/** 궤짝 속. 대역 인형은 보물 방, 첫 번째 사다리는 유물 방에 있다. 저장이 번호로 비운 궤짝을 기억하므로 새 것은 뒤에 더한다 */
export const LOOT: readonly ({ item: string; n: number } | { money: number } | { relic: 'doll' | 'firstLadder' })[] = [
  { item: 'ingotIron', n: 3 }, { item: 'oreCoal', n: 5 }, { money: 120 }, { item: 'ingotCopper', n: 5 }, { relic: 'doll' }, { relic: 'firstLadder' },
];
const CRATES = DUNGEON_ROOM.items.filter((f) => f.loot !== undefined).map((f) => ({ k: f.loot!, x: (MANOR_DUNGEON?.x ?? 0) + f.x, y: (MANOR_DUNGEON?.y ?? 0) + f.y }));

const state = (): HallDungeon => (G.hallDungeon ??= { dead: [], taken: [] });

// ───────── 비밀 벽 ─────────
/** 레버 앞에 서는 칸 (레버는 그 위 벽에 있다) */
export const LEVER_SPOT: Pos = [(HALL_SECRET[0]?.[0] ?? 0) - 1, HALL_SECRET[0]?.[1] ?? 0];
const nearLever = () => HALL_SECRET.length > 0 && cheb(P, { x: LEVER_SPOT[0], y: LEVER_SPOT[1] }) <= 1;
/** 불러온 뒤: 열려 있던 벽을 다시 잇는다 (map.ts resetDynamicBuildings가 지웠다) */
export function restoreHallDungeon() {
  joinWall(!!G.hallDungeon?.open);
}
function moveWall(open: boolean) {
  state().open = open || undefined;
  joinWall(open);
  slideWall();
}
/** 회관에서 깨어 주인공을 보고 있는 사람 */
const watcher = () => G.npcs.find((n) => n.key !== 'sleep' && n.downSince === undefined && bidA[I(n.x, n.y)] === lordH.id && canSee(n, P));

function pullLever() {
  const eye = P.creator || P.tester ? undefined : watcher();
  if (eye) return log(`${J(eye.name, '이', '가')} 이쪽을 보고 있다. 벽의 레버에서 손을 거둔다.`);
  const open = !G.hallDungeon?.open;
  moveWall(open);
  playSfx('stone_break');
  log(open ? '레버를 당기자 돌 끌리는 소리가 나며 벽이 밀려난다. 그 뒤로 내려가는 계단이 있다.' : '레버를 되돌리자 벽이 제자리로 돌아온다. 이은 자국은 보이지 않는다.');
}

// ───────── 궤짝 ─────────
const crateNear = () => CRATES.find((c) => cheb(c, P) <= 1 && !crateEmpty(c.k));
function openCrate(k: number) {
  if (k === VAULT) {
    for (const name of takeVault()) log(`${J(name, '을', '를')} 얻었다.`);
    if (vaultRelics().length) log(COLD);
  }
  if (state().taken.includes(k)) return playSfx('door');
  const got = LOOT[k];
  if ('item' in got) {
    if (!addItem(P.inv, got.item, got.n)) return log(BAG_FULL_MSG);
    log(`${ITEM_NAMES[got.item]} ${got.n}개를 얻었다.`);
  } else if ('money' in got) {
    G.money += got.money;
    log(`${got.money}닢을 얻었다.`);
  } else {
    if (got.relic === 'doll') {
      P.doll += 1;
      equipRelic(got.relic);
    } else {
      P.firstLadder = 1; // 끼워야 힘을 내는 유물은 가방에만 넣는다
      log(`${J(RELICS[got.relic].name, '을', '를')} 가방에 넣었다.`);
    }
  }
  state().taken.push(k);
  playSfx('door');
}

/** 곁의 레버나 궤짝을 가리키는 짧은 안내. 없으면 빈 글 */
export function dungeonHint(): string {
  if (pMonster()) return '';
  if (HALL_SECRET.some(([x, y]) => P.x === x && P.y === y) && G.hallDungeon?.open) return '위로 걸으면 지하';
  if (nearLever()) return '말 걸기: 레버';
  if (!inDungeon(P.x, P.y)) return '';
  if (P.x === MANOR_DUNGEON!.exit[0] && P.y === MANOR_DUNGEON!.exit[1]) return '아래로 걸으면 회관';
  if (warpIn.has(I(P.x, P.y))) return '위로 걸으면 회관';
  return crateNear() ? '말 걸기: 궤짝' : '';
}
/** [말 걸기]: 곁의 레버를 당기거나 궤짝을 연다. 한 일이 있으면 true */
export function touchDungeonThing(): boolean {
  if (pMonster()) return false;
  const c = inDungeon(P.x, P.y) ? crateNear() : undefined;
  if (c) openCrate(c.k);
  else if (nearLever()) pullLever();
  else return false;
  return true;
}
/** 지도에서 누른 칸이 레버나 아직 안 연 궤짝이면, 걸어가 설 곳에 닿았는지 보는 함수 */
export function dungeonThingAt(x: number, y: number): { to: Pos; near: () => boolean } | undefined {
  if (HALL_SECRET.length && x === LEVER_SPOT[0] && (y === LEVER_SPOT[1] - 1 || y === LEVER_SPOT[1] - 2)) return { to: LEVER_SPOT, near: nearLever };
  const c = CRATES.find((o) => o.x === x && (o.y === y || o.y === y + 1) && !crateEmpty(o.k));
  return c && { to: [c.x, c.y], near: () => cheb(c, P) <= 1 };
}

// ───────── 던전의 적 ─────────
function spawn(k: number): Foe {
  const [[x, y], m, big] = DUNGEON_FOES[k], [mat, color, part, look] = TW_MATS[m], hp = big ? 60 : 32;
  return {
    kind: 'tw', name: '뒤틀린 자', mat, twistedPart: part, color, x: MANOR_DUNGEON!.x + x, y: MANOR_DUNGEON!.y + y, hp, max: hp, armor: big ? 3 : 2, dmg: big ? 5 : 4, hit: 0.55, sleep: 0, aggr: true, sight: 7, slow: true, facing: [0, 1],
    desc: `${J(mat, '이', '가')} ${part}에서 뒤틀린 자. ${look}.`, dungeon: k,
  };
}
/** 매 턴 (world.ts): 들어오면 남은 적을 풀고, 나가면 거둔다. 회관을 나서면 벽이 닫힌다 */
export function hallDungeonTurn() {
  const s = G.hallDungeon, here = inDungeon(P.x, P.y) && !P.gone;
  if (here && !s?.inside) {
    const now = state();
    now.inside = true;
    DUNGEON_FOES.forEach((_, k) => { if (!now.dead.includes(k)) G.foes.push(spawn(k)); });
  } else if (!here && s?.inside) {
    s.inside = undefined;
    const left = new Set(G.foes.filter((f) => f.dungeon !== undefined && !f.follow).map((f) => f.dungeon));
    s.dead = DUNGEON_FOES.map((_, k) => k).filter((k) => !left.has(k));
    for (const f of G.foes) if (f.dungeon !== undefined && f.follow) { f.dungeon = undefined; [f.x, f.y] = [P.x, P.y]; }
    if (G.sel && 'dungeon' in G.sel && G.sel.dungeon !== undefined) G.sel = null;
    G.foes = G.foes.filter((f) => f.dungeon === undefined);
    G.corpses = G.corpses.filter((c) => c.carrier !== undefined || !inDungeon(c.x, c.y)); // 거기 남은 시신은 아무도 거두러 오지 않는다
  }
  if (s?.open && !here && bidA[I(P.x, P.y)] !== lordH.id) moveWall(false);
}
