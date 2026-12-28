// 함께 걷는 사람이 심심해서 꺼내는 말 (2026-12-28 사용자 요청).
// 동료를 데리고 어느 만큼 걸을 때마다 한마디씩 화면 위에 스친다(ui/log.ts speak). 둘 이상이면 한 사람이 말하고 다른 사람이 받기도 한다.
// 보이기만 한다: 세계 상태·난수·저장을 건드리지 않는다. 무엇을 말할지는 hash01로 고른다.
// 대사: data/dialogue/banter.json (빈 자리는 그냥 건너뛴다)

import banter from '../../../data/dialogue/banter.json';
import { fill } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf, isWet, seasonOf } from '../core/time';
import type { Npc } from '../core/types';
import { indoor, insideTownWalls, OUTDOOR_H } from '../map/map';
import { cheb } from '../map/path';
import { P, pMonster } from '../player/player';
import { sleepRunning } from '../player/sleepRun';
import { dialogOpen } from '../ui/choice';
import { speak } from '../ui/log';
import { isDowned, PARTS } from '../units/body';
import { matesNow } from './classmateCompanion';

/** 한마디 뒤 다음 말까지: 게임 분과 걸은 칸 수. 서 있을 때는 말하지 않는다 */
export const BANTER_GAP = 40;
export const BANTER_STEPS = 10;
/** 말이 들리는 거리 */
const EARSHOT = 4;
/** 대답이 뜨기까지 (실제 밀리초) */
const REPLY_MS = 2200;
/** 최근에 한 말은 이만큼 되풀이하지 않는다 */
const REMEMBER = 8;

let steps = 0, at: readonly [number, number] = [-1, -1], last = -Infinity;
let said: string[] = [];

/** 지금 형편에 어울리는 혼잣말들 */
function solos(): string[] {
  const h = hourOf(), out = P.y < OUTDOOR_H && !indoor(P.x, P.y);
  return [
    ...banter.walk,
    ...(out && !insideTownWalls(P.x, P.y) ? banter.outside : []),
    ...(out && isWet(G.weather) ? banter.wet : []),
    ...(h >= 17 && h < 19 ? banter.evening : []),
    ...(PARTS.some(([k]) => P.body[k].hp > 0 && P.body[k].hp < P.body[k].max) ? banter.hurt : []),
    ...(P.stamina <= P.maxStamina * 0.3 ? banter.tired : []),
  ];
}

/** 세계 한 턴마다 (world.ts) */
export function stepPartyTalk() {
  if (at[0] !== P.x || at[1] !== P.y) steps++;
  at = [P.x, P.y];
  if (steps < BANTER_STEPS || Math.abs(G.mins - last) < BANTER_GAP || Math.abs(G.mins - G.lastRemarkMins) < 6) return;
  if (P.gone || pMonster() || dialogOpen() || sleepRunning()) return;
  const near = matesNow().filter((n) => cheb(n, P) <= EARSHOT && !isDowned(n.body));
  if (!near.length) return;
  const roll = (k: number) => hash01(G.mins, near[0].id, k);
  const a = near[Math.floor(roll(91) * near.length)], b = near.find((n) => n !== a);
  const vars = { a: a.name, b: b?.name, player: P.name, season: seasonOf(dayOf()) };
  const talks: string[][] = b && roll(92) < 0.6 ? banter.pairs : solos().map((s) => [s]);
  const fresh = talks.filter(([s]) => !said.includes(s));
  const pick = (fresh.length ? fresh : talks)[Math.floor(roll(93) * (fresh.length || talks.length))];
  said = [...said, pick[0]].slice(-REMEMBER);
  steps = 0;
  last = G.mins;
  speak(a.name, fill(pick[0], vars));
  if (b && pick[1]) speak(b.name, fill(pick[1], vars), REPLY_MS);
}

/** 스쳐 가며 건네는 말: 사람마다 하루 한 번, 마을 전체로는 게임 30분에 한 번 */
export const PASS_GAP = 30;
let passed: { day: number; ids: Set<number> } = { day: -1, ids: new Set() }, passedAt = -Infinity;

/** 따로 할 말이 없는 아는 사람이 스쳐 가며 한마디 건넨다 (npcCare.ts). 세계 상태는 바꾸지 않는다 */
export function passBy(n: Npc, stage: keyof typeof banter.pass) {
  const day = dayOf(), lines = banter.pass[stage];
  if (passed.day !== day) passed = { day, ids: new Set() };
  if (passed.ids.has(n.id) || Math.abs(G.mins - passedAt) < PASS_GAP || !lines.length) return;
  passed.ids.add(n.id);
  passedAt = G.mins;
  speak(n.name, fill(lines[Math.floor(hash01(n.id, day, 94) * lines.length)], { player: P.name }));
}
