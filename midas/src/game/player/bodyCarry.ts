// 주인공이 굳은 몸을 들고 걷는다 (2026-12-31 사용자 결정: 가방에 넣지 않고 들고 간다. 주민은 village/bodyHaul.ts).
//
//   한 번에 한 구만 든다 (P.carryBody). 나머지는 땅에 놓여 있고 (state.spot), 다시 와서 들 때까지 그 자리에 남는다.
//   굳은 팔은 전처럼 가방에 든다.
//   팔기·가공·되살리기·영감에는 들고 있거나 곁에 내려놓은 몸만 쓴다 (bodyAtHand).
//   싸움·잠·쓰러짐에서는 시신처럼 내려놓는다 (map/corpses.ts dropCarriedCorpse가 함께 부른다).
import { G } from '../core/state';
import type { BodyGrade, FamilyRelic, Player, Pos, StoreRelic } from '../core/types';
import { bidA, I, pass } from '../map/map';
import { cheb } from '../map/path';
import { log } from '../ui/log';
import { PLAYER_ID } from '../units/thoughts';
import { P, pMonster } from './player';

type Item = FamilyRelic | StoreRelic;
type Spot = { x: number; y: number };
export const itemKey = (r: Item) => ('origin' in r ? `body:${r.origin.id}` : r.key);
/** 굳은 몸의 등급. 팔이면 undefined. 스스로 온몸을 바꾼 몸은 영웅이다(가공할 때 드물게 전설) */
export const bodyGrade = (r: Item): BodyGrade | undefined => ('origin' in r ? '영웅' : r.body);
export const bodyName = (grade: BodyGrade) => `굳은 몸 (${grade})`;

/** 주인공 것인 굳은 몸 모두. 들고 있는 것과 땅에 놓인 것 */
export const ownBodies = (): Item[] => [...G.familyRelics, ...(G.storeRelics ?? [])]
  .filter((r) => bodyGrade(r) && r.state.kind === 'raw' && r.state.owner === PLAYER_ID);
/** 지금 들고 있는 굳은 몸. 팔거나 녹인 몸은 주인공 것이 아니게 되므로 저절로 빈손이 된다 */
export const carriedBody = (a: Player = P): Item | undefined => (a.carryBody === undefined ? undefined : ownBodies().find((r) => itemKey(r) === a.carryBody));
const spotOf = (r: Item): Pos | undefined => (r.state.kind === 'raw' && r !== carriedBody() ? r.state.spot : undefined);
/** 땅에 놓인 굳은 몸들 (그리기·누르기) */
export const lyingBodies = () => ownBodies().flatMap((r) => { const s = spotOf(r); return s ? [{ r, x: s[0], y: s[1] }] : []; });

/** 두 손이 찼을 때 무엇을 하고 있나: 시신·사람·굳은 몸. 빈손이면 undefined */
export const ladenWith = (a: Player = P): string | undefined =>
  a.carryDowned !== undefined ? '사람을 업은' : a.carryCorpse !== undefined ? '시신을 든' : carriedBody(a) ? '굳은 몸을 든' : undefined;

/** 들고 있거나, 같은 곳에서 세 칸 안에 내려놓았다 */
export function bodyAtHand(r: Item): boolean {
  if (r === carriedBody()) return true;
  const s = spotOf(r);
  return !!s && cheb(P, { x: s[0], y: s[1] }) <= 3 && bidA[I(...s)] === bidA[I(P.x, P.y)];
}

/** 몸을 놓을 칸. 이미 다른 몸이 놓였으면 그 둘레의 빈 칸 */
function spotNear(at: Spot): Pos {
  const taken = new Set(lyingBodies().map((b) => I(b.x, b.y))), here = bidA[I(at.x, at.y)];
  for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const [x, y] = [at.x + dx, at.y + dy];
    if (!taken.has(I(x, y)) && (!r || (pass(x, y) && bidA[I(x, y)] === here))) return [x, y];
  }
  return [at.x, at.y];
}
/** 그 자리 가까운 빈 칸에 놓는다 */
export const layAt = (r: Item, at: Spot) => { if (r.state.kind === 'raw') r.state.spot = spotNear(at); };

/** 굳은 몸이 주인공 것이 되었다. 빈손이면 바로 들고, 아니면 그 자리에 놓인다 */
export function takeBody(r: Item, at: Spot = P) {
  if (ladenWith() || pMonster()) {
    layAt(r, at);
    log('굳은 몸을 바닥에 내려놓았다.'); // 손이 차서 들지 못했다
  } else hold(r);
}
function hold(r: Item) {
  if (r.state.kind === 'raw') delete r.state.spot;
  P.carryBody = itemKey(r);
}

/** 땅의 굳은 몸을 든다 */
export function liftBody(r: Item): boolean {
  if (pMonster()) log('뒤틀린 손으로는 무엇도 거둘 수 없다.');
  else if (ladenWith()) log('이미 무언가를 지고 있다.');
  else {
    hold(r);
    log('굳은 몸을 들어 올렸다.');
    return true;
  }
  return false;
}

/** 들고 있던 굳은 몸을 발치에 내려놓는다 */
export function layBody(quiet = false): boolean {
  const r = carriedBody();
  P.carryBody = undefined;
  if (!r) return false;
  layAt(r, P);
  if (!quiet) log('굳은 몸을 바닥에 내려놓았다.');
  return true;
}

/** 주인공 곁(1칸)에 놓인 굳은 몸. 바라보는 칸이 먼저 */
export function bodyNearP(): Item | undefined {
  const near = lyingBodies().filter((b) => cheb(b, P) <= 1);
  return (near.find((b) => b.x === P.x + (P.facing?.[0] ?? 0) && b.y === P.y + (P.facing?.[1] ?? 0)) ?? near[0])?.r;
}

/** 불러온 뒤 (save.ts): 가방에 들어 있던 옛 저장의 굳은 몸은 발치에 놓는다 */
export function restoreBodies() {
  if (!carriedBody()) P.carryBody = undefined;
  for (const r of ownBodies()) if (r !== carriedBody() && !spotOf(r)) layAt(r, P);
}
