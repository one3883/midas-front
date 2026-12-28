// 프롤로그 6장: 숨어 지내는 두 달 (prologue.md 6장).
//
// 5장 탈출 뒤 새벽, 주인공은 성 안 남동쪽 제 집(주인공 집)에 숨어 산다. 부모는 집을 비우고 성 안 서쪽 작은 집(map.ts parentsH '부모님 집')으로 옮겨 갔다.
// 해가 바뀌어 스무 살이 되는 자정(world.ts 새해)까지 여기서 산다. 그 자정에 본편('main')이 열린다.
//
// 이 장에서 돌아가는 것 (P.story === 'ch6', 본편 'main'에서도 계속)
//   - 숨어 지냄: 도망자여도 기력·잠·끼니·농사가 돈다 (hiding). 식구 밥상은 없다. 거둔 작물을 먹는다
//   - 오른팔 먹이기: 작물 하나로 굶주림이 내려간다. 날마다 먹이면 욕구 단계가 오른다 (생존 → 안전 → 소속 → 존중)
//       굶주림은 자정마다 오르고, 많이 오르면 밤마다 살을 갉아먹는다 (armDay). 이건 어느 장에서든 오른팔이 있으면 돈다
//   - 부모: 시야에 들어가면 관계에 따라 한마디 한다. 대답은 못 한다
//   - 마을 사람: 말 걸기 시 평소처럼 대화 가능 (부모와 감시꾼만 별도 반응)
//   - 감시꾼: 철의 기사 쪽 헌터가 가끔 밤에 와서 멀리서 지켜본다. 곁에 붙으면 싸움이 된다

import { J } from '../core/korean';
import { chance, eventRandom, rpick } from '../core/random';
import { G } from '../core/state';
import { JDAY, dayOf, hourOf, pickWeather } from '../core/time';
import type { Building, ChoiceOption, Npc } from '../core/types';
import { CB } from '../combat/combat';
import { unitAt } from '../combat/grid';
import { outingBlocksEating } from '../combat/outing';
import { bindFriend } from '../combat/rightArm';
import { CROP_IDS, CROPS, clearPlant } from '../map/crops';
import { B, I, bidA, epass, homePlot, houses, offset, parentsH, tile } from '../map/map';
import { cheb } from '../map/path';
import { HOME_FIELD } from '../map/tiles';
import { BARE, farmSoil, fieldOwner } from '../map/traces';
import { clearRelicSlots, countItem, removeItem, startingInventory } from '../player/inventory';
import { P } from '../player/player';
import { FULL_PER_MEAL, TOO_FULL, eat } from '../player/hunger';
import { sleepRunning } from '../player/sleepRun';
import { gainStamina } from '../player/stamina';
import { STAMINA_PER_MEAL } from '../rules/stamina';
import { render } from '../render/render';
import { choose, say } from '../ui/choice';
import { log } from '../ui/log';
import { canSee } from '../units/awareness';
import { sidestep } from '../units/npcAI';
import { family, removeNpc } from '../units/people';
import { initNpcPlans } from '../units/schedule';
import { judgeKid } from '../village/judgment';
import { rumor } from '../village/rumor';
import { skipChapter3 } from './ch3';
import { GOLD_RES, friendOf, inPrologue, setupPrologue } from './ch4';
import { MIND_POTION, scholarTurn } from './scholar';
import { cookieOptions } from './cookie';
import { classmateTurn, planClassmate } from './classmate';
import { receive } from '../player/pickup';
import { startCropGoal } from './cropGoal';

/** 숨어 지내는 중인가 (6장, 그리고 본편에서도 도망자로 계속 숨어 산다) */
export const hiding = () => P.story === 'ch6' || P.story === 'main';

/** 주인공네 집 (h6, 성 안 남동쪽 '주인공 집'). 숨어 지내는 동안에도 주인공은 여기 산다 */
const oldHome = () => houses[5];
/**
 * 부모가 사는 집. 그날 밤 뒤로 부모는 집을 비우고 성 안 서쪽 부모님 집(map.ts parentsH)으로 옮겨 간다 (moveParentsOut).
 * 옮기기 전에는 원래 집(주인공 집)이다.
 */
export const parentsHome = () =>
  family(parentsH).length && P.home !== parentsH ? parentsH : oldHome();
const parents = () => family(parentsHome()).filter((n) => n.job !== '아이');

/**
 * 부모가 집을 비우고 부모님 집으로 옮긴다. 집 살림(돈·곳간·씨앗·물건)과 부모 몫 밭도 함께 가져간다.
 * 주인공 집에는 집 앞 밭(homePlot)만 남는다(축사는 목수에게 맡겨 짓는다, village/livestock.ts). 숨어 지내는 동안 식구 밥상은 없다
 */
export function moveParentsOut(home: Building) {
  const out = family(home);
  if (!out.length) return;
  const to = parentsH;
  for (const n of out) {
    n.home = to;
    const floors = to.floors.filter(([x, y]) => epass(x, y) && !unitAt(x, y));
    [n.x, n.y] = floors.length ? rpick(floors) : to.floors[0];
    n.path = [];
  }
  to.money = home.money;
  to.hunger = 0;
  to.tier = home.tier;
  to.householdLabel = '주인공 부모가 사는 작은 집';
  to.pantry = home.pantry ?? {};
  to.seeds = home.seeds ?? {};
  to.goods = home.goods ?? {};
  to.forSale = home.forSale ?? {};
  home.money = 0;
  home.hunger = 0;
  home.pantry = {};
  home.seeds = {};
  home.goods = {};
  home.forSale = {};
  const fromId = B.indexOf(home), toId = B.indexOf(to);
  for (let i = 0; i < fieldOwner.length; i++) if (fieldOwner[i] === fromId) fieldOwner[i] = toId;
}

// ───────── 시작 ─────────

/** 5장을 빠져나온 직후 (prologue/ch5.ts afterFight). afterOpening = 오프닝(ui/opening.ts)에서 바로 왔나: 버려진 집에 숨어든 이야기를 이미 봤다 */
export function startHiding(afterOpening = false) {
  P.story = 'ch6';
  const home = oldHome();
  P.home = home;
  moveParentsOut(home);
  initNpcPlans(hourOf());
  const bed = home.beds?.[1] ?? home.floors[0];
  [P.x, P.y] = bed;
  // 집 구석에 지난해 거두다 만 분지무 몇 뿌리 (첫 며칠을 버틸 먹을 것)
  for (let i = 0; i < 4; i++) receive('basinRadish');
  if (countItem(P.inv, 'seed') < 4) for (let i = countItem(P.inv, 'seed'); i < 4; i++) receive('seed');
  if (P.arm) {
    P.arm.stage ??= 1;
    P.arm.fed ??= 0;
  }
  if (!afterOpening) {
    say('나레이션', '새벽, 성 안 남동쪽 우리 집. 문이 열려 있다. 부엌의 솥도, 곳간의 자루도 비었다.');
    say('나레이션', '부모님은 그날 밤 뒤로 집을 비우고 성 안 서쪽 끝 작은 집으로 옮겨 갔다고 한다. 팔에 뒤틀린 것을 단 자식과 한 지붕 아래 있을 수 없다고.');
  }
  // 오프닝이 이미 다 말했으므로 여기서는 말없이 바로 움직이게 한다 (2026-12-26 사용자 결정). 할 일은 목표 장부가 알려 준다
  startCropGoal(); // 목표 장부에 '작물 4개 기르기'가 생긴다 (prologue/cropGoal.ts)
  rumor('학교 선생 집 벽이 무너졌대. 금 나온 그 애가 거기서 달아났다나. 팔에 뭘 달고 다닌대.');
  planClassmate(); // 처음 집 밖에 나서면 클라라의 반 친구가 찾아와 동료가 된다 (prologue/classmate.ts)
}

/**
 * 새 게임은 늘 여기서 시작한다: 오프닝(ui/opening.ts)이 끝나면 6장(화면 5장, 농사 시작 시점)이 바로 열린다 (main.ts).
 * 1~5장과 심판이 끝난 상태의 플래그·날짜·도구·밭을 세팅한 뒤 startHiding()으로 들어간다.
 */
export function startChapter6() {
  setupPrologue();
  P.sawPilgrim = true;
  skipChapter3();

  const f = friendOf();
  const friendName = f?.name ?? '친구';
  P.res = GOLD_RES;
  P.age = 19;
  P.mat = '금';
  P.matKind = 'gold';
  P.registered = false;
  P.fugitive = true;
  P.chaseTurn = 0;

  for (const kid of G.students) {
    if (kid === f) continue;
    const r = judgeKid(kid);
    kid.res = r;
    kid.age = 19;
    kid.met = true;
    kid.mat =
      r.kind === 'gold'
        ? '금 (금광인 등록)'
        : r.kind === 'unknown'
          ? '알 수 없음 (쓸모없음으로 기록)'
          : r.mat;
  }
  if (!G.clues.includes('start')) G.clues.push('start');

  if (f) {
    f.follow = false;
    removeNpc(f);
  }
  bindFriend(friendName, 0);

  // 심판 다음 날 아침(06:00)
  G.mins = (JDAY + 1) * 1440 + 6 * 60;
  G.lastHour = Math.floor(hourOf());
  G.weather = pickWeather(dayOf(), eventRandom());

  for (const slot of startingInventory()) {
    if (P.toolUpgrade?.tool === slot.id) continue; // 대장장이에게 맡긴 연장은 가진 것이다
    const cur = countItem(P.inv, slot.id);
    if (cur < slot.n) receive(slot.id, slot.n - cur);
  }
  P.hand = 0;
  clearRelicSlots(P.inv);
  P.canWater = 0;
  P.stamina = P.maxStamina;
  P.full = 80; // 심판 다음 날 아침: 배부름도 새로 시작한다
  P.hunger = 0;
  P.ateDay = -1;
  P.stress = 0;

  // 집 앞 밭 12칸을 초기 농사 가능 상태로 보장
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      const i = I(...offset(homePlot, x, y));
      tile[i] = HOME_FIELD;
      farmSoil[i] = BARE;
      clearPlant(i);
    }
  }

  initNpcPlans(hourOf());

  startHiding(true);
  render();
}

// ───────── 먹을 것 (메뉴: ui/panels.ts) ─────────

/** 가진 작물 종류들 */
const cropsHeld = () => CROP_IDS.filter((id) => countItem(P.inv, id) > 0);

function takeCrop(id: string) {
  const st = P.inv.find((it) => it.id === id);
  if (!st || st.n <= 0) return false;
  st.n--;
  return true;
}

/** 메뉴에 [먹을 것]을 보일까: 오른팔이 있거나 작물을 가졌을 때 */
export const showFoodMenu = () => !!P.arm || cropsHeld().length > 0;

export function foodMenu() {
  if (outingBlocksEating()) return;
  const today = dayOf();
  const opts: ChoiceOption[] = [];
  for (const id of cropsHeld()) {
    const c = CROPS[id];
    const n = countItem(P.inv, id);
    opts.push({
      label: `${c.name} 한 ${J(c.unit, '을', '를')} 먹는다 (${n})${P.ateDay === today ? ' — 오늘은 먹었다' : ''}`,
      fn: () => eatCrop(id),
    });
    if (P.arm)
      opts.push({
        label: `${c.name} 한 ${J(c.unit, '을', '를')} 오른팔에 먹인다 (굶주림 ${P.arm.hunger})`,
        disabled: P.arm.hunger <= armFloor(),
        fn: () => feedArm(id),
      });
  }
  opts.unshift(...cookieOptions());
  if (P.arm && !P.arm.potion && countItem(P.inv, MIND_POTION) > 0)
    opts.unshift({ label: '사람 마음을 키우는 약을 오른팔에게 먹인다 (한 병뿐)', fn: feedPotion });
  if (!opts.length) {
    log('먹을 것이 없다. 밭에서 거두거나 장터에서 산다.');
    return;
  }
  opts.push({ label: '그만둔다', fn: () => {} });
  const armLine = P.arm ? ` 오른팔의 ${P.arm.name}: 굶주림 ${P.arm.hunger}, ${STAGE_NAME[(P.arm.stage ?? 1) - 1]} 단계.` : '';
  choose(`무엇을 먹을까?${armLine}`, opts, '나레이션');
}

function eatCrop(id: string) {
  if (P.full >= TOO_FULL) {
    log('배가 불러 더 들어가지 않는다.');
    return;
  }
  if (!takeCrop(id)) return;
  eat(CROPS[id].foodMeals * FULL_PER_MEAL, `${J(CROPS[id].name, '을', '를')} 씹어 삼킨다. 배가 조금 찬다.`);
  gainStamina(CROPS[id].foodMeals * STAMINA_PER_MEAL, '');
}

/** 욕구 단계 이름 (세계관 3장: 생존 → 안전 → 소속 → 존중. 5단계 자아실현은 아직 정하지 않았다. 옛 이름으로는 사람으로 돌아오지 않는다) */
const STAGE_NAME = ['생존', '안전', '소속', '존중'];
/** 다음 단계로 오르는 데 필요한 먹인 날 수 (2단계, 3단계, 4단계) */
const STAGE_AT = [0, 5, 15, 35];

/**
 * 약(8장)을 먹기 전 오른팔은 사람 고기를 바란다. 곡식·채소로는 굶주림이 이 아래로 내려가지 않고,
 * 이만큼만 굶주려도 밤마다 살을 갉는다 (prologue.md 7장)
 */
const CROP_FLOOR = 40;
/** 약을 먹은 뒤: 이만큼 굶주리면 살을 갉는다 */
const BITE_AT = 60;
/** 아직 약을 먹지 않았나 (작물로는 허기가 다 안 찬다) */
export const armCraving = () => !!P.arm && !P.arm.potion;
/** 작물로 내릴 수 있는 굶주림의 바닥 */
export const armFloor = () => (armCraving() ? CROP_FLOOR : 0);
/** 이만큼 굶주리면 밤에 살을 갉거나 곳간을 뒤진다 */
const biteAt = () => (armCraving() ? CROP_FLOOR : BITE_AT);

function feedArm(id: string) {
  if (P.arm && takeCrop(id)) feedArmCrop(id);
}

/** 이미 꺼낸 작물 하나를 오른팔에 먹인다 (가방에서 꺼낸 것, 또는 외출 도시락 combat/outing.ts) */
export function feedArmCrop(id: string) {
  const arm = P.arm;
  if (!arm) return;
  arm.hunger = Math.max(armFloor(), arm.hunger - 50);
  const today = dayOf();
  log(`${J(CROPS[id].name, '을', '를')} 오른팔에 내민다. 점토 틈이 벌어지며 통째로 삼킨다. (굶주림 ${arm.hunger})`);
  if (armCraving() && arm.hunger <= CROP_FLOOR)
    log('그래도 허기가 가시지 않는다. 오른팔이 내 어깨에 코를 박고 냄새를 맡는다. 곡식으로는 안 된다.');
  if (arm.fedDay === today) return; // 먹인 날 수는 하루에 한 번만 센다
  arm.fedDay = today;
  arm.fed = (arm.fed ?? 0) + 1;
  if (inPrologue()) return; // 프롤로그에서는 단계가 이야기 사건(약·구운 과자)으로만 오른다 (prologue.md 6~10장)
  const stage = arm.stage ?? 1;
  if (stage < 4 && arm.fed >= STAGE_AT[stage]) {
    arm.stage = stage + 1;
    stageUp(arm.stage, arm.name);
  }
}

/** 학자의 약을 먹인다 (프롤로그 8장): 떨림이 멎고 처음으로 말을 한다. 안전 단계, 굶주림 바닥이 없어진다 */
export function feedPotion() {
  const arm = P.arm;
  if (!arm || arm.potion || !removeItem(P.inv, MIND_POTION, 1)) return;
  arm.potion = true;
  P.potionDay = dayOf();
  arm.stage = Math.max(arm.stage ?? 1, 2);
  say('나레이션', '마개를 뽑아 오른팔의 점토 틈에 병 주둥이를 댄다. 흐린 초록 물이 한 방울도 남김없이 빨려 들어간다.');
  say('나레이션', '손끝까지 늘 차 있던 떨림이 멎는다. 오른팔이 처음으로 가만히 있다. 숨소리 같은 것이 들린다.');
  say('오른팔', '“가…… 자……”');
  say('나레이션', `쉬고 갈라졌지만 ${arm.name}의 목소리다. 같은 말을 한 번 더 하고 조용해진다. 거적 밑에 흙을 긁어모으고 그 위에 몸을 붙인다. (안전 단계)`);
  log('오른팔이 “가…자…”라고 말했다. 처음 하는 말이다.');
}

function stageUp(stage: number, name: string) {
  if (stage === 2)
    say('나레이션', `오른팔이 집 구석을 자꾸 더듬는다. 거적 밑에 흙을 긁어모아 둔다. ${J(name, '이', '가')} 이 집을 제 자리로 여기기 시작했다. (안전 단계)`);
  if (stage === 3)
    say('나레이션', '먹을 것을 내밀자 오른팔이 손등을 한 번 툭 친다. 먹을 것을 주는 사람을 알아본다. 시키는 대로 움직이는 일도 늘었다. (소속 단계: 지시가 덜 엇나간다)');
  if (stage === 4) {
    say('오른팔', '“……배. 고파. 너. 누구.”');
    say('나레이션', `${J(name, '이', '가')} 말을 한다. 사람만큼 생각한다. 그러나 자기가 누구였는지는 모른다. (존중 단계: 무시당하면 성낸다)`);
  }
}

/** 오른팔이 말을 얼마나 안 듣나에 곱하는 값 (combat/rightArm.ts disobeyChance). 소속부터 덜 엇나간다 */
export const armObey = () => {
  const s = P.arm?.stage ?? 1;
  return s >= 4 ? 0.25 : s >= 3 ? 0.5 : 1;
};

// ───────── 하루 (world.ts가 세계 턴마다) ─────────

/** 오른팔의 굶주림: 자정마다 오르고, 많이 오르면 밤마다 살을 갉아먹는다 (오른팔이 있으면 어느 장에서든) */
export function armDay(t: number) {
  const arm = P.arm;
  if (!arm || P.gone) return;
  if (t === 0) arm.hunger = Math.min(100, arm.hunger + 25);
  if (t === 3 * 60) raidPantry(arm);
  if (t === 21 * 60 + 30 && arm.hunger >= biteAt() && (arm.stage ?? 1) < 4) {
    const torso = P.body['몸통'];
    torso.hp = Math.max(1, torso.hp - 1); // 굶주림만으로는 죽지 않는다 (rightArm.ts와 같다)
    arm.bites = (arm.bites ?? 0) + 1;
    log(armCraving() && arm.hunger < BITE_AT
      ? `곡식으로는 채워지지 않는 허기다. 오른팔의 ${J(arm.name, '이', '가')} 어깨 살을 조금씩 갉는다. 몸통 체력 -1.`
      : `오른팔의 ${J(arm.name, '이', '가')} 허기로 살을 파고든다. 몸통 체력 -1. 먹여야 한다.`);
  }
}

/**
 * 주인공이 제 집에서 잠든 사이, 굶주린 오른팔이 곳간을 뒤져 작물 하나를 먹어 치운다 (prologue.md 7장).
 * 오른팔은 주인공 몸에 붙어 있으니 집 밖에서 자거나 깨어 있을 때는 하지 못한다. 말을 하게 된 뒤(존중 단계)로는 준 것만 먹는다
 */
function raidPantry(arm: NonNullable<typeof P.arm>) {
  if (!sleepRunning() || !P.home || bidA[I(P.x, P.y)] !== B.indexOf(P.home)) return;
  if ((arm.stage ?? 1) >= 4 || arm.hunger < biteAt()) return;
  const pantry = P.home.pantry ?? {};
  const id = CROP_IDS.find((c) => (pantry[c] ?? 0) > 0);
  if (!id) return;
  pantry[id]--;
  if (pantry[id] <= 0) delete pantry[id];
  arm.hunger = Math.max(armFloor(), arm.hunger - 50);
  log(`자는 사이 오른팔이 곳간을 뒤졌다. ${CROPS[id].name} 한 ${J(CROPS[id].unit, '이', '가')} 없다. 손끝에 흙이 묻어 있다.`);
}

/** 숨어 지내는 동안 매 턴: 부모의 한마디, 길을 비키는 마을 사람 */
export function hidingTurn() {
  if (P.story !== 'ch6' || CB || G.paused || P.gone) return;
  const today = dayOf();

  // 부모: 시야에 들어가면 하루 한 번 한마디. 대답은 못 한다 (잠자는 중엔 건너뛴다)
  if (!G.sleeping) for (const pa of parents()) {
    if (pa.saidDay === today || cheb(pa, P) > 6 || !canSee(pa, P)) continue;
    pa.saidDay = today;
    say(pa, parentLine(pa));
    log('대답할 수 없다. 그냥 스쳐 지나간다.');
    return;
  }

  // 마을 사람: 가까이 오면 눈을 피하고 비켜선다
  for (const n of G.npcs) {
    if (n.outsider || n.watch || n.plead || n.follow || n.scholar || n === G.sel || parents().includes(n) || cheb(n, P) > 1) continue; // 곁을 따르는 동료와 주인공이 고른 사람(찾아간 사람)은 비켜서지 않는다
    if (['경비병', '경비대장', '상인', '기사'].includes(n.job)) continue;
    sidestep(n);
  }

  // 밤의 감시꾼(팔을 노리는 헌터)은 없앴다 (2026-12-27 사용자 결정). 옛 저장에 서 있던 사람만 치운다
  const w = G.npcs.find((n) => n.watch);
  if (w) removeNpc(w);
}

/**
 * 부모의 한마디: 원망 또는 변명, 가끔은 소문.
 * 도끼를 든 그날 밤 뒤라 인연이 높아도 "돌아와라"처럼 갑자기 다정해지지 않는다
 */
function parentLine(pa: Npc): string {
  const b = pa.bond ?? 0;
  if (chance(0.3)) return rpick(['“네 선생이 네 얘길 묻고 다닌다더라. 조심해라.”', '“네 팔 값으로 겨울 날 곡식을 들였다.”', '“학교 앞에서 사람들이 네 팔 얘기만 한다.”']);
  if (b < 0) return rpick(['“팔 하나면 끝날 일이었다. 달아나긴 왜 달아나.”', '“금이 나왔으면 집을 살려야지. 넌 식구를 버렸다.”']);
  return rpick(['“그날 밤엔… 다들 들떠 있었다. 네 얼굴을 볼 생각을 못 했어.”', '“팔 하나면 다 같이 살 줄 알았다. 정말이다.”']);
}

/** 숨어 지내는 동안 말 걸기 (player/actions.ts talk). 처리했으면 true */
export function hidingTalk(n: Npc): boolean {
  if (P.story !== 'ch6') return false;
  if (parents().includes(n)) {
    say(n, parentLine(n));
    log('대답이 목에서 걸려 나오지 않는다.');
    return true;
  }
  return false;
}

// ───────── 본편으로 (world.ts 새해 자정) ─────────

export function endPrologue() {
  if (P.story !== 'ch6') return;
  P.story = 'main';
  const name = P.arm?.name ?? '친구';
  say('나레이션', `해가 바뀌었다. 스무 살이다. 이제 주 경계를 넘을 수 있다. 오른팔의 ${J(name, '은', '는')} 오늘도 배가 고프다.`);
  say('나레이션', '프롤로그가 끝났다. 여기서부터는 네 인생이다.');
  log(`(지금 시각 ${Math.floor(hourOf())}시. 엠버리를 떠날지, 남을지는 네가 정한다.)`);
}

export function hiddenLifeTurn(day: number, minute: number) {
  armDay(minute);
  hidingTurn();
  classmateTurn(day, minute);
  scholarTurn(minute);
}
