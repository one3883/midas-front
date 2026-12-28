// 외출: 도시락을 싸 들고 남문을 나서 가을빛 구릉까지, 정해진 싸움 셋과 갈림목 둘 (docs/outing-design.md 1~2단계).
//
//   남문을 나설 때 하루 한 번 묻는다 (stepOuting이 걸음마다 성문을 넘었는지 본다)
//   → 작물을 셋까지 도시락으로 옮긴다 (openPacking)
//   → 자리 가까이 가면 길 앞쪽에 길목을 막는 무리가 선다 (placeGuards). 7칸 안이면 멈춰 고른다 (openGuardChoice)
//   → 첫째·둘째 자리를 지나면 갈림목 (openFork): 도시락을 나누고, 더 갈지 돌아갈지
//   → 성 안에 들면 끝. 남은 도시락은 가방으로 돌아온다. 싸움에서 쓰러지면 주운 것을 잃는다 (outingFell)
//
// 숲의 왕이 서 있으면 셋째 자리는 숲의 왕이다. 늘 하던 대로 바위산에 오르면 싸움이 나고, 여기서는 끝났는지만 본다.
// 2026-12-28 사용자 요청으로 닫았다: 걷다가 도시락·길목·갈림목 창이 뜨지 않게 남문에서 묻지 않는다 (outingRules.open).
// 닫힌 동안에는 보통 길처럼 다닌다: 가방의 먹을 것을 그대로 먹고, 남서 구역의 적이 제자리를 지키고, 쓰러져도 주운 것을 잃지 않는다.
//
// 상태는 G.outing 하나(선택 저장 필드). 세계 난수(chance·rpick)를 부르지 않는다. 숨기의 성패는 hash01로 정한다.

import { J } from '../core/korean';
import { hash01 } from '../core/random';
import { G } from '../core/state';
import { dayOf, hourOf } from '../core/time';
import type { ChoiceOption, Foe, Npc, Pos } from '../core/types';
import { CROPS, CROP_IDS } from '../map/crops';
import { W, epass, indoor, insideTownWalls } from '../map/map';
import { D8, bfs, cheb } from '../map/path';
import { PLAN_GATEWAY } from '../map/townPlan';
import { FULL_PER_MEAL, eat } from '../player/hunger';
import { addStoryItem, countItem, removeItem } from '../player/inventory';
import { P, pMonster } from '../player/player';
import { armFloor, feedArmCrop } from '../prologue/ch6';
import { choose, dialogOpen } from '../ui/choice';
import { log } from '../ui/log';
import { face, type Unit } from '../units/awareness';
import { PARTS, heal, isDowned } from '../units/body';
import { FOREST_KING_ANCHOR, FOREST_KING_CORE, forestKingOf } from '../units/forestKing';
import { inSwDistrict, makeBear, makeMoose } from '../units/foes';
import { CB, startCombat } from './combat';
import { hasCoverNearPlayer, roadsideCombatHooks } from './encounters';

export interface Outing {
  /** 물어본 날. 하루에 한 번만 묻는다 */
  day: number;
  /** skip 오늘은 안 간다 · out 나아가는 중 · back 돌아가는 중 · done 돌아왔다 */
  phase: 'skip' | 'out' | 'back' | 'done';
  /** 지금 향하는 자리 (0~2) */
  spot: number;
  /** 지금 자리의 무리를 세웠다 */
  placed?: boolean;
  /** 떠날 때 숲의 왕이 서 있었다: 셋째 자리가 숲의 왕이다 */
  king?: boolean;
  /** 남은 도시락 (작물 id) */
  lunch: string[];
  /** 떠날 때 가방에 있던 개수. 쓰러지면 여기서 늘어난 만큼을 잃는다 */
  bag: Record<string, number>;
}

/** 외출을 열어 두었나. 다시 쓰려면 true로 바꾼다 */
export const outingRules = { open: false };

export const LUNCH_MAX = 3;
/** 도시락 하나로 낫는 몸 (성한 몸의 비율) */
export const LUNCH_HEAL = 0.2;
/** 이만큼 가까우면 멈춰 세우고 고르게 한다 */
const PROMPT_DIST = 7;
/** 자리에 이만큼 가까워지면(또는 서쪽으로 지나치면) 무리가 선다 */
const PLACE_DIST = 12;
/** 무리가 서는 곳: 다음 자리로 가는 길에서 몇 걸음 앞 */
const AHEAD = 10;
/** 외출을 묻는 시간 */
const ASK_FROM = 6;
const ASK_TO = 16;
/** 곁의 동료로 치는 거리 */
const MATE_NEAR = 10;

/** 세 자리 (docs/outing-design.md "길과 세 싸움") */
export const OUTING_SPOTS: readonly { at: Pos; name: string }[] = [
  { at: [96, 191], name: '구릉 어귀' },
  { at: [49, 203], name: '구리 바위' },
  { at: FOREST_KING_ANCHOR, name: '작은 바위산' },
];

const isAt = (name: string) => J(name, '이다', '다');

/** 외출하는 중인가 (나아가거나 돌아가는 중) */
export const outingOn = () => G.outing?.phase === 'out' || G.outing?.phase === 'back';
/** 외출 중이면 남은 도시락, 아니면 null. 외출 중에는 가방의 먹을 것 대신 이것만 쓴다 */
export const outingLunch = (): readonly string[] | null => (outingOn() ? G.outing!.lunch : null);
/** 도시락에서 하나를 꺼낸다. 외출 중이 아니거나 없으면 false */
export function takeLunch(id: string): boolean {
  const k = outingLunch()?.indexOf(id) ?? -1;
  if (k < 0) return false;
  G.outing!.lunch.splice(k, 1);
  return true;
}
/** 외출 중에 가방의 먹을 것을 먹으려 하면 막는다. 막았으면 true */
export function outingBlocksEating(): boolean {
  if (!outingOn()) return false;
  log('성 밖에서는 싸 온 도시락만 먹는다. 갈림목에 닿으면 꺼내기로 한다.');
  return true;
}

// ───────── 떠나기 ─────────

/** 바로 앞 걸음의 자리 (저장하지 않는다). 성문을 걸어서 넘었는지 볼 때만 쓴다 */
let lastStep: Pos | null = null;

/**
 * 방금 걸어서 남문을 다 나왔나. 문길 안에서는 주인공이 성벽에 가려 보이지 않으므로,
 * 문길 맨 아랫줄에서 문 앞 첫 줄로 내려서는 걸음을 본다
 */
function walkedOut(): boolean {
  const was = lastStep;
  lastStep = [P.x, P.y];
  const [x, y, w, h] = PLAN_GATEWAY;
  return !!was && P.y === y + h && was[1] === y + h - 1 && was[0] >= x && was[0] < x + w && Math.abs(P.x - was[0]) <= 1;
}

export function canAskOuting(): boolean {
  if (P.story !== 'ch6' && P.story !== 'main') return false;
  if (P.gone || pMonster() || P.nameless || G.outing?.day === dayOf()) return false;
  const h = hourOf();
  return h >= ASK_FROM && h < ASK_TO;
}

const lunchLine = (lunch: readonly string[]) => (lunch.length ? lunch.map((id) => CROPS[id].name).join(', ') : '없음');

/** 남문 밖에서 묻는다: 도시락을 싸서 외출할지. 고르는 동안에는 가방을 건드리지 않는다 */
export function openPacking(lunch: string[] = []) {
  const opts: ChoiceOption[] = [];
  if (lunch.length < LUNCH_MAX)
    for (const id of CROP_IDS) {
      const left = countItem(P.inv, id) - lunch.filter((x) => x === id).length;
      if (left > 0 && CROPS[id].foodMeals > 0) opts.push({ label: `${CROPS[id].name} 하나를 싼다 (${left})`, fn: () => openPacking([...lunch, id]) });
    }
  const leave = { label: `도시락 ${lunch.length}개로 떠난다`, fn: () => startOuting(lunch) };
  // 첫 단추는 실수로 누르기 쉽다: 아직 하나도 안 쌌으면 쌀 것을 먼저 보인다
  if (lunch.length || !opts.length) opts.unshift(leave);
  else opts.splice(3, 0, leave);
  opts.push({
    label: '오늘은 외출하지 않는다',
    fn: () => { G.outing = { day: dayOf(), phase: 'skip', spot: 0, lunch: [], bag: {} }; },
  });
  choose(`가을빛 구릉까지 나갔다 올 참이다. 도시락은 ${LUNCH_MAX}개까지 들어간다. 돌아올 때까지 먹을 것은 이것뿐이다. 지금 싼 것: ${lunchLine(lunch)}.`, opts, '나레이션');
}

export function startOuting(lunch: string[]) {
  const packed = lunch.slice(0, LUNCH_MAX).filter((id) => removeItem(P.inv, id, 1));
  const bag: Record<string, number> = {};
  for (const s of P.inv) if (s.id && s.n > 0) bag[s.id] = (bag[s.id] ?? 0) + s.n;
  G.outing = { day: dayOf(), phase: 'out', spot: 0, king: !!forestKingOf(), lunch: packed, bag };
  log(`도시락 ${packed.length}개를 허리에 묶고 남문을 나선다. 먼저 닿을 곳은 ${isAt(OUTING_SPOTS[0].name)}.`);
}

// ───────── 길목의 무리 ─────────

const guardsNow = () => G.foes.filter((f) => f.outing);
const clearGuards = () => { G.foes = G.foes.filter((f) => !f.outing); };

const outingDog = (x: number, y: number): Foe => ({
  kind: 'dog', name: '들개', x, y, hp: 4, max: 4, armor: 0, dmg: 2, hit: 0.4, sleep: 0, aggr: true, sight: 10,
  desc: '황무지의 굶주린 들개. 몇 마리가 한 무리로 다닌다.',
});

/** 이 자리의 무리. 숲의 왕이 없는 외출은 들개 둘 → 곰 → 큰사슴 */
function guardsFor(o: Outing): Foe[] {
  if (o.spot === 0) return [outingDog(0, 0), outingDog(0, 0)];
  return o.spot === 1 && !o.king ? [makeBear(0, 0, [1, 0])] : [makeMoose(0, 0, [1, 0])];
}

const freeSpot = (x: number, y: number) =>
  epass(x, y) && !indoor(x, y) && !(x === P.x && y === P.y) && !G.foes.some((f) => f.x === x && f.y === y) && !G.npcs.some((n) => n.x === x && n.y === y);

/** 다음 자리로 가는 길 앞쪽에 무리를 세운다. 옆길로 와도 앞을 막도록 자리가 아니라 길을 기준으로 잡는다 */
function placeGuards(o: Outing) {
  const goal = o.spot < 2 ? OUTING_SPOTS[o.spot + 1].at : FOREST_KING_ANCHOR;
  const path = bfs(P.x, P.y, goal[0], goal[1], epass);
  if (!path?.length) return; // 길이 없으면 다음 걸음에 다시 본다
  const c = path[Math.min(AHEAD, path.length) - 1];
  const [cx, cy] = [c % W, (c / W) | 0];
  const cells = [[cx, cy], ...D8.map(([dx, dy]) => [cx + dx, cy + dy]), ...D8.map(([dx, dy]) => [cx + dx * 2, cy + dy * 2])].filter(([x, y]) => freeSpot(x, y));
  const group = guardsFor(o);
  if (cells.length < group.length) return;
  group.forEach((f, i) => {
    [f.x, f.y] = cells[i];
    f.outing = true;
    face(f, P.x - f.x, P.y - f.y);
    G.foes.push(f);
  });
  o.placed = true;
}

/** 지금 자리에서 숲의 왕을 기다리나 */
const atKing = (o: Outing) => o.spot === 2 && !!o.king;

function openGuardChoice(lead: Foe) {
  const o = G.outing!;
  const group = guardsNow();
  const release = (mins: number) => {
    for (const f of group) {
      f.outing = undefined;
      f.aggr = false;
      f.provoked = false;
      f.calmUntil = G.mins + mins;
      f.fleeing = true;
    }
  };
  const h = hourOf();
  const pHide = Math.min(0.92, 0.58 + (hasCoverNearPlayer() ? 0.22 : 0) + (h >= 21 || h < 5 ? 0.14 : 0)); // 길 위 조우와 같다 (encounters.ts)
  const food = o.lunch[0];
  choose(`${OUTING_SPOTS[o.spot].name}. ${cheb(P, lead)}칸 앞에서 ${group.length > 1 ? `${lead.name} ${group.length}마리가` : J(lead.name, '이', '가')} 길을 막고 있다.`, [
    {
      label: '몸을 숨겨 지나간다',
      fn: () => {
        if (hash01(G.mins, o.day, 5303 + o.spot) < pHide) {
          release(180);
          log('풀숲에 몸을 낮추고 지나왔다. 뒤따라오는 소리는 없다.');
        } else {
          log('마른 가지를 밟았다. 고개가 이쪽으로 돌아온다.');
          startCombat(group, '발견');
        }
      },
    },
    {
      label: food ? `도시락 하나(${CROPS[food].name})를 던져 준다 (남은 ${o.lunch.length}개)` : '도시락을 던져 준다 (남은 것 없음)',
      disabled: !food,
      fn: () => {
        if (!food || !takeLunch(food)) return;
        release(360);
        log(`${J(CROPS[food].name, '을', '를')} 던졌다. ${J(lead.name, '이', '가')} 그것을 물고 길에서 비켜난다.`);
      },
    },
    { label: '맞서 싸운다', fn: () => startCombat(group, '발견') },
  ]);
}

// ───────── 갈림목 ─────────

/** 성한 몸의 LUNCH_HEAL만큼 낫는다. 잃은 부위는 돌아오지 않는다 */
function healByLunch(who: { body: Npc['body'] }) {
  const max = PARTS.reduce((n, [k]) => n + (who.body[k].hp > 0 ? who.body[k].max : 0), 0);
  for (let n = Math.round(max * LUNCH_HEAL); n > 0; n--) heal(who.body);
}
const hurtNow = (who: { body: Npc['body'] }) => PARTS.some(([k]) => who.body[k].hp > 0 && who.body[k].hp < who.body[k].max);
/** 곁을 따라다니는 사람들 */
const matesHere = () => G.npcs.filter((n) => n.follow && !isDowned(n.body) && cheb(n, P) <= MATE_NEAR);

/** 갈림목: 도시락을 나누고 더 갈지 돌아갈지 고른다. 도시락을 쓰면 같은 창이 다시 열린다 */
export function openFork() {
  const o = G.outing!;
  const food = o.lunch[0];
  const opts: ChoiceOption[] = [];
  const give = (label: string, off: boolean, fn: (id: string) => void) =>
    opts.push({
      label,
      disabled: !food || off,
      fn: () => {
        if (!food || !takeLunch(food)) return;
        fn(food);
        openFork();
      },
    });
  give('도시락을 내가 먹는다', !hurtNow(P), (id) => {
    healByLunch(P);
    eat(CROPS[id].foodMeals * FULL_PER_MEAL, '길가에 앉아 도시락을 먹었다. 아픈 데가 조금 가라앉는다.');
  });
  for (const n of matesHere())
    give(`도시락을 ${n.name}에게 준다`, !hurtNow(n), () => {
      healByLunch(n);
      log(`${J(n.name, '이', '가')} 도시락을 받아 말없이 먹는다. 낯빛이 조금 돌아온다.`);
    });
  if (P.arm) give(`도시락을 오른팔의 ${P.arm.name}에게 준다 (굶주림 ${P.arm.hunger})`, P.arm.hunger <= armFloor(), feedArmCrop);
  opts.push(
    {
      label: `더 간다 (${OUTING_SPOTS[o.spot].name})`,
      fn: () => log(`더 들어가기로 한다. 다음은 ${isAt(OUTING_SPOTS[o.spot].name)}.`),
    },
    { label: '돌아간다', fn: turnBack },
  );
  choose(`갈림목에 섰다. 다음은 ${isAt(OUTING_SPOTS[o.spot].name)}. 쓰러지면 여기까지 주운 것을 모두 잃는다. 남은 도시락: ${lunchLine(o.lunch)}.`, opts, '나레이션');
}

function turnBack() {
  G.outing!.phase = 'back';
  clearGuards();
  log('여기서 발길을 돌린다. 주운 것은 모두 챙겼다. 성 안에 들어서면 외출이 끝난다.');
}

/** 지금 자리를 지났다 */
function passSpot(o: Outing) {
  clearGuards();
  if (o.spot >= OUTING_SPOTS.length - 1) {
    turnBack();
    return;
  }
  o.spot++;
  o.placed = false;
  openFork();
}

// ───────── 끝 ─────────

/** 외출을 마친다: 남은 도시락은 가방으로 돌아온다 */
function endOuting(o: Outing) {
  for (const id of o.lunch) addStoryItem(P.inv, id, 1);
  clearGuards();
  G.outing = { day: o.day, phase: 'done', spot: o.spot, lunch: [], bag: {} };
}

/** 싸움에서 쓰러졌다 (duel.ts afterDuel): 떠난 뒤 가방에서 늘어난 만큼을 잃는다. 원래 가진 것·돈·숲의 왕의 핵은 그대로다 */
export function outingFell() {
  const o = G.outing;
  if (!o || !outingOn()) return;
  let lost = 0;
  for (const id of new Set(P.inv.map((s) => s.id))) {
    if (!id || id === FOREST_KING_CORE) continue;
    const extra = countItem(P.inv, id) - (o.bag[id] ?? 0);
    if (extra > 0 && removeItem(P.inv, id, extra)) lost += extra;
  }
  endOuting(o);
  log(lost ? `쓰러진 사이에 밖에서 주운 것 ${lost}개가 모두 사라졌다.` : '외출은 여기까지다. 잃어버린 물건은 없다.');
}

/** 쓰러지지 않고 끝난 싸움 뒤 (duel.ts afterDuel). 달아났으면 무리가 그대로 남아 다시 길을 막는다 */
export function outingFought(foes: Unit[], fled: boolean) {
  const o = G.outing;
  if (!o || !outingOn() || fled) return;
  for (const f of foes) if ('outing' in f) f.outing = undefined;
  if (o.phase === 'out' && foes.some((f) => 'forestKing' in f && f.forestKing)) turnBack();
}

// ───────── 걸음마다 · 턴마다 ─────────

/** 걸음마다(player/actions.ts)와 세계 턴마다(world.ts) 부른다. walked: 주인공이 방금 한 걸음 걸었다 */
export function stepOuting(walked = false) {
  const out = walked && walkedOut();
  const o = G.outing;
  if (!outingRules.open) {
    if (o && outingOn()) endOuting(o); // 외출 도중에 저장한 기록: 남은 도시락을 돌려주고 무리를 거둔다
    return;
  }
  if (o && outingOn() && (P.gone || pMonster() || dayOf() !== o.day || insideTownWalls(P.x, P.y))) {
    endOuting(o);
    if (!P.gone) log('성 안으로 돌아왔다. 남은 도시락과 주운 것을 가방에 옮겨 담았다.');
    return;
  }
  if (P.gone || CB || G.paused || G.dead || dialogOpen()) return;
  if (out && canAskOuting()) {
    roadsideCombatHooks.stopWalk?.();
    openPacking();
    return;
  }
  if (o?.phase !== 'out') return;
  if (atKing(o)) {
    if (!forestKingOf()) passSpot(o); // 다른 사람이 먼저 쓰러뜨렸다
    return;
  }
  if (!o.placed) {
    const [sx, sy] = OUTING_SPOTS[o.spot].at;
    if (inSwDistrict(P.x, P.y) && (P.x <= sx || cheb(P, { x: sx, y: sy }) <= PLACE_DIST)) placeGuards(o);
    return;
  }
  const guards = guardsNow();
  if (!guards.length) {
    roadsideCombatHooks.stopWalk?.();
    passSpot(o);
    return;
  }
  const lead = guards.find((f) => f.sleep <= 0 && cheb(P, f) <= PROMPT_DIST);
  if (!lead) return;
  roadsideCombatHooks.stopWalk?.();
  openGuardChoice(lead);
}

/** [목표] 창 줄 (ui/objective.ts). 외출 중이 아니면 null */
export function outingObjective(): { title: string; next: string; detail: string } | null {
  const o = G.outing;
  if (!o || !outingOn()) return null;
  return {
    title: '외출',
    next: o.phase === 'back' ? '성 안으로 돌아간다' : `남서 가을빛 구릉의 ${OUTING_SPOTS[o.spot].name}${atKing(o) ? '에서 숲의 왕과 맞선다' : '까지 간다'} (${o.spot + 1}/${OUTING_SPOTS.length})`,
    detail: `남은 도시락 ${o.lunch.length}개: ${lunchLine(o.lunch)}.`,
  };
}
