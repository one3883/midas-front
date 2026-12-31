// 새 게임 길잡이의 서민 동창 (2026-12-30 사용자 결정, prologue.md "튜토리얼 4단계").
//
//   게시판에서 토벌을 맡으면 동창 한 사람이 찾아와 말을 걸고, 지름길까지 앞장선다. 주인공이 뒤처지면 서서 기다린다.
//   - 반 친구(G.students)는 모두 직접 만든 주민이라 뒤틀리지 않는다(units/crafted.ts). 그래서 이름만 채운 품일꾼과 이주민 가운데서 고른다.
//   - 의뢰를 맡은 뒤에 고른다. 그 전에 이야기꾼이 누구를 데려갔든 남은 사람 가운데서 나온다. 고르기는 hash01이다.
//   - 저장에 남는 것은 P.tutorialMate(번호, 말을 나눴나)와 Npc.follow다. 고른 사람은 온몸 바꾸기·이사 같은 다른 일에서 빠진다
//     (extras.ts, familyDevotion.ts, economy.ts desperate, wants.ts).
//   - 크게 다치거나 사라지면 다른 동창이 온다. 아무도 없으면 화살표만 따라가면 된다.
//   - 지름길의 도적과는 둘이서 넷과 싸운다. 도적은 동창만 노리고, 동창은 체력이 다하거나 마지막 도적이 쓰러지려 하면 꼭 뒤틀린다 (2026-12-30 사용자 결정. schoolmateFight, 판은 battle-dd/engine.ts breakDown).
//   - 걸음은 units/npcAI.ts pursue가 옮기고, 여기서는 다음 칸만 정한다.
import { CB } from '../combat/combat';
import type { DuelScript } from '../combat/duel';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import type { Npc } from '../core/types';
import { I, OUTDOOR_H, W, indoor, pass, warpIn } from '../map/map';
import { D8, cheb, roadPath } from '../map/path';
import { P, pMonster } from '../player/player';
import { dialogOpen, say } from '../ui/choice';
import { isDowned, lostParts, needsBedRest } from '../units/body';
import { addBond } from '../units/relations';
import { isFoeUnit, type Unit } from '../units/awareness';
import { samePlayerSpace } from '../village/awareness';
import { twistNpc } from '../village/economy';
import { isExtra } from '../village/extras';
import { COMPANION_FROM, COMPANION_TO, besidePlayer, classmateFriend } from './classmate';
import { TUTORIAL_POST, cutAway, cutFront, findWay, tutorialHunting } from './tutorial';

/** 이만큼 앞서면 서서 기다린다 */
export const LEAD_AHEAD = 4;
/** 이보다 멀어지면 앞장서기를 그만두고 주인공에게 되돌아온다 */
const LEAD_BACK = 10;
/** 이보다 먼 길이면 이만큼 앞까지 와 있는 것으로 친다 (집에서 오는 길, 굴이나 다른 집에서 나왔을 때) */
const ARRIVE = 14;

const byId = (id: number | undefined) => (id === undefined ? undefined : G.npcs.find((n) => n.id === id));
/** 지금 주인공을 찾아오거나 앞장선 동창 */
export const schoolmate = (): Npc | undefined => byId(P.tutorialMate?.id);
/** 말을 나누고 함께 걷는 동창인가. 싸움이 나면 우리 편에 선다 (combat/combat.ts isCompanion) */
export const isSchoolmate = (n: Npc) => !!P.tutorialMate?.met && P.tutorialMate.id === n.id && !!n.follow;

const fit = (n: Npc) => !isDowned(n.body) && !needsBedRest(n.body) && !lostParts(n.body).length && !n.transforming && !n.fugitive &&
  !n.leaving && !n.outsider && n.backDay === undefined && n.carriedBy === undefined && n.rescueId === undefined && !(n.jailedUntil && G.mins < n.jailedUntil);

/** 품을 파는 서민 가운데 한 사람. 귀금속 재질은 등록된 금광인이라 빼고, 2단계를 배우는 사람도 뺀다. 샤를로트네 식구도 뺀다 (제 손으로 식구를 쓰러뜨리게 된다) */
export function pickSchoolmate(): Npc | undefined {
  const seed = G.gameSeed ?? 0, rescuerHome = classmateFriend()?.home;
  return G.npcs.filter((n) => isExtra(n) && fit(n) && n !== G.culprit && n.home !== P.home && n.home !== rescuerHome && !n.school && !n.follow && !/^(금|은|백금)/.test(n.mat))
    .sort((a, b) => hash01(a.id, seed, 4127) - hash01(b.id, seed, 4127) || a.id - b.id)[0];
}

function join(n: Npc) {
  n.follow = true;
  n.attitude = '우호';
  n.label = P.tutorialMate?.met ? '앞장서서 걷는다' : '너를 찾아온다';
  n.key = null;
  n.path = [];
}

function release(n: Npc | undefined) {
  if (!n?.follow) return;
  n.follow = false;
  n.attitude = undefined;
  n.label = undefined;
  n.key = null;
  n.path = [];
}

/** 밤에 주인공이 제 집에 들어가 있으면 동창도 집에 가서 잔다 */
const resting = () => {
  const t = G.mins % 1440;
  return (t >= COMPANION_TO || t < COMPANION_FROM) && indoor(P.x, P.y) && samePlayerSpace(...P.home.floors[0]);
};

/** 멀리 있으면 오는 길 위, 주인공에게서 ARRIVE칸 앞까지 옮긴다. 문을 지나는 길이면 문에서 걸어 들어온다 */
function comeNear(n: Npc) {
  if (cheb(n, P) <= LEAD_BACK) return;
  const path = roadPath(n.x, n.y, P.x, P.y, pass);
  if (!path) return besidePlayer(n);
  if (path.length <= ARRIVE) return;
  const c = path[path.length - 1 - ARRIVE];
  [n.x, n.y, n.path] = [c % W, Math.floor(c / W), []];
}

/** 매 턴 (world.ts). 난수를 쓰지 않는다 */
export function schoolmateTurn() {
  if (CB || G.paused || G.dead || G.monthRun) return;
  let n = schoolmate();
  if (P.tutorialMate && (!n || (!n.follow ? !fit(n) : isDowned(n.body) || needsBedRest(n.body)))) { // 죽었거나 크게 다쳤다. 다른 사람이 온다
    release(n);
    delete P.tutorialMate;
    n = undefined;
  }
  if (!tutorialHunting()) { // 의뢰를 놓았거나 마쳤다. 다시 맡으면 같은 사람이 온다
    release(n);
    if (G.questBoard?.taken?.won || P.tutorial !== 'on') delete P.tutorialMate;
    return;
  }
  if (resting()) return release(n);
  if (!n) {
    n = pickSchoolmate();
    if (!n) return;
    P.tutorialMate = { id: n.id };
    n.age = 20; // 함께 심판을 받은 사람이다
  }
  if (!n.follow) {
    join(n);
    comeNear(n);
  }
  if (!P.tutorialMate!.met) {
    comeNear(n);
    if (cheb(n, P) <= 1 && samePlayerSpace(n.x, n.y) && !dialogOpen() && !pMonster()) meet(n);
    return;
  }
  const inside = indoor(P.x, P.y);
  if (!inside) comeNearIfLost(n);
  if (!inside && cutAway() <= LEAD_AHEAD && cheb(n, P) > LEAD_AHEAD) besidePlayer(n); // 싸움이 나기 전에 곁에 와 있는다
}

/** 앞장서다가 놓쳤을 때. 바로 앞 문에서 나오는 중이면 그냥 걸어 나온다 */
function comeNearIfLost(n: Npc) {
  if (n.y < OUTDOOR_H && P.y < OUTDOOR_H && cheb(n, P) <= ARRIVE + LEAD_AHEAD) return;
  comeNear(n);
}

function meet(n: Npc) {
  P.tutorialMate!.met = true;
  n.met = true;
  join(n);
  say(n, '“어, 너 맞지? 같은 반이었잖아. 아까 게시판에서 토벌 맡는 거 봤어.”');
  say(n, '“나도 돈이 필요해. 장비부터 맞추고, 언젠가는 이 서민 노릇도 끝낼 거야.”');
  say(n, '“도적이 나온다는 그 지름길, 내가 길을 알아. 같이 가자. 앞장설게.”');
}

/**
 * 길잡이의 도적 넷은 여느 날의 길목 도적보다 세다. 칼 든 둘은 원작의 중간 단계, 활 든 둘은 가장 어려운 단계다 (2026-12-30 사용자 결정).
 * 동창이 다 이긴 싸움에서 갑자기 뒤틀리지 않고, 밀리다가 쓰러지며 뒤틀리게 하려는 것이다
 */
const STRONG_BANDITS = { brigand_cutthroat_A: 'brigand_cutthroat_B', brigand_fusilier_A: 'brigand_fusilier_C' };

/** 길잡이의 도적과 붙었고 동창이 함께 왔으면 그 싸움의 짝과 대본. 동창이 없으면 여느 싸움이다 (combat/combat.ts startCombat) */
export function schoolmateFight(foe: Unit): { mate: Npc; script: DuelScript } | null {
  const mate = schoolmate();
  if (!mate || !isSchoolmate(mate) || isDowned(mate.body) || !tutorialHunting() || !isFoeUnit(foe) || foe.post !== TUTORIAL_POST || !samePlayerSpace(mate.x, mate.y)) return null;
  // 주인공이 쓰러진 순간 샤를로트가 끼어든다. 마을에 없거나 쓰러져 있으면 주인공은 집에서 깨어난다
  const friend = classmateFriend(), helper = friend && friend !== mate && !isDowned(friend.body) && friend.carriedBy === undefined ? friend : undefined;
  return { mate, script: { noFlee: true, noParley: true, postRows: STRONG_BANDITS, mateBreaks: {
    say: '이젠 싫어…',
    twist: (n) => {
      if (helper) {
        besidePlayer(helper);
        helper.met = true;
        addBond(helper, 5);
      }
      const foe = twistNpc(n, { wholeBody: true, aggr: true, away: true });
      foe.bodyGrade = '일반'; // 원작의 가장 쉬운 단계로 선다 (combat/rowDuel.ts twistedMate)
      return foe;
    },
    helper: helper && { npc: helper, say: [`${helper.name}의 굳은 머리카락이 뒤틀린 동창의 팔을 쳐 낸다.`, '“일어나. 아직 안 끝났어. 같이 싸우자.”'] },
  } } };
}

const atDoor = (n: Npc) => warpIn.has(I(n.x, n.y)) || D8.some(([dx, dy]) => warpIn.has(I(n.x + dx, n.y + dy)));
/** 앞장서 가는 길. 벗어나면 다시 찾는다. 저장하지 않는다 */
let way: { id: number; path: number[] } | null = null;

/**
 * 앞장선 동창의 다음 걸음 (units/npcAI.ts pursue).
 * 칸 목록 = 그대로 걷는다, 빈 목록 = 서서 기다린다, null = 앞장설 때가 아니다 (여느 동료처럼 주인공에게 간다)
 */
export function leadSteps(n: Npc): number[] | null {
  if (!isSchoolmate(n) || !tutorialHunting()) return null;
  const inside = indoor(n.x, n.y), same = samePlayerSpace(n.x, n.y);
  if (!same && inside) return null; // 안에 남았으면 따라 나온다
  if (!same && !atDoor(n)) return []; // 먼저 나왔으면 문간을 비켜서서 기다린다
  if (same && !inside && cutAway() <= LEAD_AHEAD) return null; // 길목 앞에서는 곁에 붙는다
  const { path, k } = wayOf(n), next = path.slice(k + 1, k + 4);
  if (!same || behind(n)) return next;
  if (cheb(n, P) > LEAD_BACK) return null;
  return cheb(n, P) > LEAD_AHEAD ? [] : next;
}

function wayOf(n: Npc) {
  const here = I(n.x, n.y);
  let k = way?.id === n.id ? way.path.indexOf(here) : -1;
  if (k < 0) {
    way = { id: n.id, path: [here, ...findWay(n, cutFront())] };
    k = 0;
  }
  return { path: way!.path, k };
}

/** 가는 길 앞쪽에 주인공이 있나 = 뒤처졌다. 이때는 서지 않고 잰걸음으로 앞질러 간다 (npcAI.ts applyStepMove) */
export function behind(n: Npc): boolean {
  if (!isSchoolmate(n) || !tutorialHunting() || !samePlayerSpace(n.x, n.y)) return false;
  const { path, k } = wayOf(n);
  return path.slice(k + 2, k + 2 + ARRIVE + LEAD_AHEAD).some((c) => cheb({ x: c % W, y: Math.floor(c / W) }, P) <= 1);
}
