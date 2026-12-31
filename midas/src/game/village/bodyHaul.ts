// 주민이 굳은 몸을 들고 걸어간다 (2026-12-31 사용자 결정: 소지품에 넣지 않고 들고 간다).
//
//   쓰러뜨린 뒤틀린 자의 몸 (Npc.bodies)   잡은 사람이 그 자리에서 들고 잡화점까지 가서 판다. 닿아야 돈이 된다
//   온몸을 바꾼 식구의 몸 (Npc.haul)       가공비를 치렀으면 대장간으로, 끝내 못 구했으면 잡화점으로 식구가 든다.
//                                         돈을 대신 낸 주민이 있으면 그 사람이, 들 사람이 없으면 받을 가게 사람이 와서 든다
//   잡화점에서 산 굳은 몸 (Npc.haul)       산 사람이 잡화점에서 대장간까지 든다
//
// 어디로 갈지는 따로 적어 두지 않고 유물의 상태에서 읽는다(goalOf). 가는 길에 돈이 마련되면 대장간으로 발을 돌린다.
// 한 사람은 한 구만 든다. 들던 사람이 쓰러지거나 사라지면 몸은 그 자리에 놓이고, 다른 사람이 이어서 든다. 난수를 쓰지 않는다.
// 걸음은 units/npcAI.ts haulDuty, 그림은 render/render.ts.
import { npcFieldBattle } from '../combat/fieldRow';
import { G } from '../core/state';
import type { Building, FamilyRelic, Npc, Pos, StoreRelic } from '../core/types';
import { B, bidA, generalStore, I, pass, smithyH, warpIn, workFloors } from '../map/map';
import { canStep, cheb } from '../map/path';
import { isDowned } from '../units/body';
import { family } from '../units/people';
import { PLAYER_ID } from '../units/thoughts';
import { cashBodies } from './bodySpoils';
import { handsBusy } from './downedHelp';
import { addHouseLog, ensureHouseFields } from './farmEconomy';
import { onTrip } from './questParty';
import { bodyArrived, lyingIn } from './relicTrade';

type Item = FamilyRelic | StoreRelic;
const idOf = (r: Item) => ('origin' in r ? r.origin.id : r.key);
/** 옮길 수 있는 굳은 몸들. 굳은 팔은 작아서 들고 다니지 않는다 */
const bodies = (): Item[] => [...G.familyRelics, ...(G.storeRelics ?? []).filter((r) => r.body)];
const relicById = (id: number | string | undefined) => (id === undefined ? undefined : bodies().find((r) => idOf(r) === id));

/** 이 몸이 지금 가야 할 가게. 이미 놓였거나 옮길 까닭이 없으면 undefined. 들고 있는 동안은 내려놓을 때까지 끝나지 않는다 */
function goalOf(r: Item, held = false): Building | undefined {
  const { state } = r;
  if ('origin' in r && state.kind === 'body') {
    const to = r.paid ? smithyH : r.due !== undefined && G.mins >= r.due ? generalStore : undefined;
    return to && (held || !lyingIn(r, to)) ? to : undefined;
  }
  return state.kind === 'raw' && state.owner !== undefined && state.owner !== PLAYER_ID && !state.brought ? smithyH : undefined;
}

const able = (n: Npc) => !isDowned(n.body) && !(n.jailedUntil && G.mins < n.jailedUntil);
/** 들고 갈 만한 사람들 */
function bearersOf(r: Item, to: Building): Npc[] {
  const kin = 'origin' in r ? r : undefined; // 식구가 온몸을 바꾼 몸
  const only = r.state.kind === 'raw' ? r.state.owner : kin?.payer;
  const own = (only !== undefined && G.npcs.some((n) => n.id === only) ? G.npcs.filter((n) => n.id === only) : kin ? family(B[kin.homeId]) : []).filter(able);
  return own.length || r.state.kind === 'raw' ? own : family(to).filter(able);
}

/** 의뢰·원정으로 마을 밖에 나가 있다 */
const away = (n: Npc, key: string | null | undefined) => onTrip(n) || !!key && /^(quest|bond|exp)/.test(key);

/** 매 턴 (world.ts): 들고 가는 몸의 자리를 맞추고, 낮에는 옮길 몸마다 들 사람을 정한다 */
export function haulTurn(t: number, h: number) {
  for (const n of G.npcs) {
    if (!n.haul) continue;
    const r = relicById(n.haul.relic);
    if (!r || !goalOf(r, n.haul.held) || !able(n)) {
      dropHaul(n);
      continue;
    }
    if (n.haul.held && r.state.kind === 'body') [r.state.x, r.state.y] = [n.x, n.y];
  }
  if (t % 10 !== 0 || h < 6 || h >= 21) return;
  for (const r of bodies()) {
    const to = goalOf(r);
    if (!to || G.npcs.some((n) => n.haul?.relic === idOf(r))) continue;
    const at = r.state.kind === 'body' ? r.state : { x: generalStore.door[0], y: generalStore.door[1] };
    const n = bearersOf(r, to).filter((m) => !handsBusy(m) && !away(m, m.plan?.key ?? m.key) && m.key !== 'injuredRest' && m.key !== 'withdraw')
      .sort((a, b) => cheb(a, at) - cheb(b, at) || a.id - b.id)[0];
    if (n) n.haul = { relic: idOf(r) };
  }
}

/** 들던 몸을 내려놓는다 */
export function dropHaul(n: Npc) {
  const r = relicById(n.haul?.relic);
  if (n.haul?.held && r?.state.kind === 'body') [r.state.x, r.state.y] = [n.x, n.y];
  n.haul = undefined;
  if (n.key === 'haul') {
    n.key = null;
    n.path = [];
  }
}

export interface HaulStep { label: string; to: Pos; here: boolean; /** 닿기 한 칸 앞에서 멈춘다 */ beside?: true; act: () => void }

/** 가게 안에서 몸을 내려놓을 칸: 문간을 막지 않게 두 칸 안쪽의 빈 바닥 가운데 문에서 가장 가까운 곳 */
function spotIn(shop: Building, n: Npc): Pos {
  const [ex, ey] = warpIn.get(I(...shop.door)) ?? shop.door, entry = { x: ex, y: ey };
  const dist = ([x, y]: Pos) => cheb(entry, { x, y });
  const floors = workFloors(shop).filter(([x, y]) => pass(x, y) && !G.npcs.some((m) => m !== n && m.x === x && m.y === y)).sort((a, b) => dist(a) - dist(b));
  return floors.find((c) => dist(c) >= 2) ?? floors[0] ?? workFloors(shop)[0];
}
const goInto = (n: Npc, shop: Building, label: string, act: () => void): HaulStep => {
  const to = n.path.length && n.key === 'haul' ? undefined : spotIn(shop, n); // 걷는 동안에는 다시 고르지 않는다
  return { label, to: to ?? [n.x, n.y], here: !!to && to[0] === n.x && to[1] === n.y, act };
};

/** 이 주민이 굳은 몸 때문에 이번에 할 걸음. 옮길 것이 없으면 undefined */
export function haulStep(n: Npc, planKey: string | null | undefined): HaulStep | undefined {
  const r = relicById(n.haul?.relic), shop = r && goalOf(r, n.haul?.held);
  if (n.haul && r && shop) {
    const haul = n.haul, { state } = r;
    if (haul.held) {
      return goInto(n, shop, shop === smithyH ? '굳은 몸을 들고 대장간으로 간다' : '굳은 몸을 들고 잡화점으로 간다', () => {
        dropHaul(n);
        bodyArrived(r);
      });
    }
    const label = '굳은 몸을 가지러 간다', lift = () => { haul.held = true; };
    if (state.kind !== 'body') return goInto(n, generalStore, label, lift);
    const near = cheb(n, state) <= 1 && (bidA[I(n.x, n.y)] === bidA[I(state.x, state.y)] || canStep(n.x, n.y, state.x, state.y));
    return { label, to: [state.x, state.y], here: near, beside: true, act: lift };
  }
  if (!n.bodies?.length || away(n, planKey)) return undefined;
  return goInto(n, generalStore, '굳은 몸을 들고 잡화점으로 간다', () => {
    const got = cashBodies(n);
    if (n.home.visitor) n.purse = (n.purse ?? 0) + got;
    else {
      ensureHouseFields(n.home);
      n.home.money += got;
      addHouseLog(n.home, `${n.name}: 굳은 몸 판매 +${got}닢`);
    }
  });
}

/** 지금 가지고 있는 굳은 몸: 온몸을 바꾼 사람의 웅크린 몸인가, 뒤틀린 자의 누운 몸인가 (그리기용) */
export const bodyWith = (n: Npc): 'devoted' | 'twisted' | undefined => (n.haul?.held ? (typeof n.haul.relic === 'string' ? 'twisted' : 'devoted') : n.bodies?.length ? 'twisted' : undefined);
/** 두 팔로 들고 있나. 싸우거나 누워 있는 동안은 발치에 내려놓는다 */
export const inArms = (n: Npc) => !isDowned(n.body) && !['fight', 'sleep', 'injuredRest', 'withdraw', 'hurt'].includes(n.key ?? '') && !npcFieldBattle(n);
