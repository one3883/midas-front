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
import { R, chance, eventRandom, rpick } from '../core/random';
import { G } from '../core/state';
import { JDAY, dayOf, hourOf, isWet, pickWeather, seasonOf } from '../core/time';
import type { Building, ChoiceOption, Foe, Npc } from '../core/types';
import { ARM_SKILLS, HERO_SKILLS, type Battle } from '../battle/engine';
import type { FoeId } from '../battle/foes';
import { CB, startCombat } from '../combat/combat';
import { unitAt } from '../combat/grid';
import { bindFriend } from '../combat/rightArm';
import { CROP_IDS, CROPS, clearPlant } from '../map/crops';
import { B, I, VISIT, bidA, epass, hideout, homePlot, houses, offset, parentsH, tile } from '../map/map';
import { cheb } from '../map/path';
import { HOME_FIELD } from '../map/tiles';
import { BARE, farmSoil, fieldOwner } from '../map/traces';
import { countItem, removeItem, startingInventory } from '../player/inventory';
import { P } from '../player/player';
import { FULL_PER_MEAL, TOO_FULL, eat } from '../player/hunger';
import { sleepRunning } from '../player/sleepRun';
import { gainStamina } from '../player/stamina';
import { render } from '../render/render';
import { choose, dialogOpen, say } from '../ui/choice';
import { log } from '../ui/log';
import { canSee, isFoeUnit } from '../units/awareness';
import { sidestep } from '../units/npcAI';
import { dress, family, mk, removeNpc, who } from '../units/people';
import { initNpcPlans } from '../units/schedule';
import { judge } from '../village/judgment';
import { rumor } from '../village/rumor';
import { skipChapter3 } from './ch3';
import { GOLD_RES, friendOf, inPrologue, setupPrologue } from './ch4';
import { claraParentsTurn, planClaraParents } from './claraParents';
import { MIND_POTION, scholarTurn } from './scholar';
import { cookieOptions } from './cookie';
import { classmateTurn, planClassmate } from './classmate';
import { receive } from '../player/pickup';

/** 숨어 지내는 중인가 (6장, 그리고 본편에서도 도망자로 계속 숨어 산다) */
export const hiding = () => P.story === 'ch6' || P.story === 'main';

/** 주인공네 집 (h6, 성 안 남동쪽 '주인공 집'). 숨어 지내는 동안에도 주인공은 여기 산다 */
const oldHome = () => houses[5];
/**
 * 부모가 사는 집. 그날 밤 뒤로 부모는 집을 비우고 성 안 서쪽 부모님 집(map.ts parentsH)으로 옮겨 간다 (moveParentsOut).
 * 옮기기 전에는 원래 집(주인공 집)이다. 부모가 움막으로 나가던 옛 판의 저장도 그대로 읽는다
 */
export const parentsHome = () =>
  family(parentsH).length && P.home !== parentsH ? parentsH : family(hideout).length && P.home !== hideout ? hideout : oldHome();
const parents = () => family(parentsHome()).filter((n) => n.job !== '아이');

/**
 * 부모가 집을 비우고 부모님 집으로 옮긴다. 집 살림(돈·곳간·씨앗·물건)과 부모 몫 밭도 함께 가져간다.
 * 주인공 집에는 집 앞 밭(homePlot)만 남는다(축사는 목수에게 맡겨 짓는다, village/livestock.ts). 숨어 지내는 동안 식구 밥상은 없다
 */
function moveParentsOut(home: Building) {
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
  to.householdLabel = '주인공 부모가 옮겨 간 작은 집';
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

/** 5장을 빠져나온 직후 (prologue/ch5.ts afterFight) */
export function startHiding() {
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
  const name = P.arm?.name ?? '친구';
  say('나레이션', '새벽, 성 안 남동쪽 우리 집. 문이 열려 있다. 부엌의 솥도, 곳간의 자루도 비었다.');
  say('나레이션', '부모님은 그날 밤 뒤로 집을 비우고 성 안 서쪽 끝 작은 집으로 옮겨 갔다고 한다. 팔에 뒤틀린 것을 단 자식과 한 지붕 아래 있을 수 없다고.');
  say('나레이션', `구석에 누가 거두다 만 분지무 몇 뿌리가 굴러다닌다. 오른팔의 ${J(name, '이', '가')} 그쪽으로 머리를 튼다.`);
  say('나레이션', '이제 나는 도망친 금광인이다. 해가 바뀌어 스무 살이 될 때까지 두 달 남짓, 주 경계를 넘을 수 없다. 그때까지 여기서 버틴다.');
  say('나레이션', `${J(name, '은', '는')} 날마다 먹어야 한다. 굶기면 살을 파먹고, 싸움에서 말을 듣지 않는다. 내가 할 줄 아는 건 농사뿐이다.`);
  say('조작', '메뉴의 [먹을 것]에서 거둔 작물을 먹거나 오른팔에 먹인다. 집 앞 밭은 일궈 둔 열두 칸 말고는 버려져 있다. 돌·그루터기는 괭이로, 잡초는 낫으로 치우고 일군다. 물은 집 앞 우물에서 긷는다. 집 안에서 잠잔다.');
  rumor('철의 기사네 집 벽이 무너졌대. 그 금 나온 애가 헌터 셋을 쓰러뜨렸다나. 팔에 뭘 달고 다닌대.');
  planClassmate(); // 사흘 뒤 저녁, 같은 반 친구가 뒤틀린다 (prologue/classmate.ts)
  planClaraParents(); // 닷새 뒤 아침, 클라라의 부모가 찾아온다 (prologue/claraParents.ts)
}

/**
 * 시작 메뉴에서 학교·심판을 건너뛰고 6장(농사 시작 시점)부터 바로 시작한다.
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
    const r = judge();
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
    const cur = countItem(P.inv, slot.id);
    if (cur < slot.n) receive(slot.id, slot.n - cur);
  }
  P.hand = 0;
  P.bar = [null, null, null, null];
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

  startHiding();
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
  gainStamina(10, '');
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
  const arm = P.arm;
  if (!arm || !takeCrop(id)) return;
  arm.hunger = Math.max(armFloor(), arm.hunger - 50);
  const today = dayOf();
  log(`${J(CROPS[id].name, '을', '를')} 오른팔에 내민다. 점토 틈이 벌어지며 통째로 삼킨다. (굶주림 ${arm.hunger})`);
  if (armCraving() && arm.hunger <= CROP_FLOOR)
    log('그래도 허기가 가시지 않는다. 오른팔이 내 팔꿈치 안쪽에 코를 박고 냄새를 맡는다. 곡식으로는 안 된다.');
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
      ? `곡식으로는 채워지지 않는 허기다. 오른팔의 ${J(arm.name, '이', '가')} 팔꿈치 안쪽 살을 조금씩 갉는다. 몸통 체력 -1.`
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

/** 숨어 지내는 동안 매 턴: 부모의 한마디, 길을 비키는 마을 사람, 감시꾼 */
export function hidingTurn(t: number) {
  if (P.story !== 'ch6' || CB || G.paused || P.gone) return;
  const today = dayOf();

  // 부모: 시야에 들어가면 하루 한 번 한마디. 대답은 못 한다
  for (const pa of parents()) {
    if (pa.saidDay === today || cheb(pa, P) > 6 || !canSee(pa, P)) continue;
    pa.saidDay = today;
    say(pa, parentLine(pa));
    log('대답할 수 없다. 그냥 스쳐 지나간다.');
    return;
  }

  // 마을 사람: 가까이 오면 눈을 피하고 비켜선다
  for (const n of G.npcs) {
    if (n.outsider || n.watch || n.plead || n.scholar || parents().includes(n) || cheb(n, P) > 1) continue;
    if (['경비병', '경비대장', '상인', '기사'].includes(n.job)) continue;
    sidestep(n);
  }

  // 감시꾼: 밤 8시에 가끔 오고, 새벽 5시에 떠난다
  if (t === 20 * 60 && chance(0.3) && !G.npcs.some((n) => n.watch)) spawnWatcher();
  const w = G.npcs.find((n) => n.watch);
  if (w && t === 5 * 60) {
    removeNpc(w);
    log('밤새 골목 끝에 서 있던 그림자가 동이 트자 사라졌다.');
  } else if (w && cheb(w, P) <= 1) confront(w);
}

/**
 * 부모의 한마디: 원망 또는 변명, 가끔은 소문.
 * 도끼를 든 그날 밤 뒤라 인연이 높아도 "돌아와라"처럼 갑자기 다정해지지 않는다
 */
function parentLine(pa: Npc): string {
  const b = pa.bond ?? 0;
  if (chance(0.3)) return rpick(['“철의 기사가 네 얘길 묻고 다닌다더라. 조심해라.”', '“빚쟁이가 새 집까지 찾아왔다.”', '“학교 앞에서 사람들이 네 팔 얘기만 한다.”']);
  if (b < 0) return rpick(['“네가 도망친 뒤로 빚쟁이가 날마다 온다. 그 팔로 무슨 짓을 하고 다니는 거냐.”', '“금이 나왔으면 집을 살렸어야지. 넌 집을 버렸다.”']);
  return rpick(['“그날 밤엔… 우리도 어쩔 수 없었다. 빚이 너무 많았어.”', '“도끼를 들 생각은 없었다. 정말이다.”']);
}

/** 철의 기사 쪽 하급 헌터 하나가 밤에 와서 멀리서 지켜본다 */
function spawnWatcher() {
  const w = mk('헌터', VISIT, 22 + R(30), { outsider: true, watch: true, mat: '쇠' });
  // 주인공이 사는 집에서 북쪽으로 여덟 칸쯤 떨어진 빈 칸
  for (let d = 8; d <= 14; d++) {
    const x = P.home.door[0] + R(5) - 2;
    const y = P.home.door[1] - d;
    if (epass(x, y) && !unitAt(x, y)) {
      [w.x, w.y] = [x, y];
      break;
    }
  }
  dress(w);
  w.cloth = [60, 60, 70];
  w.label = '멀리서 지켜본다';
  log('골목 끝에 그림자 하나가 선다. 다가오지는 않는다. 철의 기사 쪽 사람이다. 지금의 너는 셋을 쓰러뜨린 금광인이고, 팔에 뒤틀린 것을 달고 있다.');
}

/** 감시꾼 곁에 붙었다 → 싸움 (죽지 않는 판: 프롤로그가 여기서 끝나지 않게) */
function confront(w: Npc) {
  w.watch = false;
  w.attitude = '적대';
  w.met = true;
  say(w, '“핵만 내놓으면 된다. 팔째로.”');
  startCombat([w], '대본', {
    noDeath: true,
    onEnd: (res) => {
      if (res === 'down') {
        for (const part of ['몸통', '머리'] as const) P.body[part].hp = Math.max(2, P.body[part].hp);
        log(`${J(who(w), '이', '가')} 쓰러진 너의 오른팔 사슬을 잡아챈다. 그 순간 오른팔이 그의 손목을 문다. 비명과 함께 그가 달아난다.`);
      } else if (res === 'win') log('헌터가 진흙 위에 엎어진다. 소문은 더 커질 것이다.');
      if (G.npcs.includes(w)) removeNpc(w);
    },
  });
}

/** 숨어 지내는 동안 말 걸기 (player/actions.ts talk). 처리했으면 true */
export function hidingTalk(n: Npc): boolean {
  if (P.story !== 'ch6') return false;
  if (parents().includes(n)) {
    say(n, parentLine(n));
    log('대답이 목에서 걸려 나오지 않는다.');
    return true;
  }
  if (n.watch) {
    confront(n);
    return true;
  }
  return false;
}

// ───────── 5장 튜토리얼: ① 날씨·계절, ② 인연 ─────────

/**
 * ① 날씨·계절 튜토리얼: 숨어 지내기 둘째 날(G.cmDay - 2) 아침 06:02 이후 처음 깨어 있을 때 띄운다.
 * 06:00 정각에 띄우면 sleepUntilMorning이 중도 기상으로 끊기므로 06:02 이후를 쓴다.
 */
function startWeatherTutorial(day: number, minute: number) {
  if (P.story !== 'ch6' || P.ch6WeatherTut || G.sleeping || sleepRunning()) return;
  if (G.cmDay < 0 || day !== G.cmDay - 2 || minute < 6 * 60 + 2 || minute >= 12 * 60) return;
  const s = seasonOf(day);
  const w = G.weather;
  say('나레이션', `[임시] 오늘 아침 계절은 ${s}, 날씨는 ${w}다. 왼쪽 위에서 계절과 날씨를 늘 볼 수 있다. 비나 폭풍이 오면 밭 고랑이 저절로 젖어 우물물을 주지 않아도 되고, 계절이 바뀌면 철 지난 덜 자란 작물은 말라 죽는다.`);
  choose('[임시] 오늘 날씨에 맞춰 집 앞 밭에서 일을 한 번 해 볼까?', [
    { label: '[임시] 밭에서 해 본다', fn: () => { P.ch6WeatherTut = 'active'; } },
    { label: '[임시] 건너뛴다', fn: () => { P.ch6WeatherTut = 'done'; } },
  ], '나레이션');
}

/** 집 앞 밭에서 밭일을 한 번 마치거나 비에 젖은 고랑을 확인했을 때 (player/farming.ts) */
export function onCh6WeatherFarm(): boolean {
  if (P.story !== 'ch6' || P.ch6WeatherTut !== 'active') return false;
  P.ch6WeatherTut = 'done';
  say('나레이션', isWet(G.weather)
    ? '[임시] 비가 오는 날엔 고랑이 빗물에 젖어 우물물을 따로 주지 않아도 된다.'
    : '[임시] 마른 날엔 집 앞 우물에서 물을 길어 줘야 자정마다 자란다. 계절이 바뀌기 전에 익은 작물부터 거두자.');
  return true;
}

/** ② 인연 튜토리얼: 반 친구 식구 또는 클라라 부모 방문 가운데 먼저 끝난 쪽 바로 뒤에 한 번만 띄운다 */
export function onCh6VisitEnded() {
  if (P.story !== 'ch6' || P.ch6BondTut) return;
  say('나레이션', '[임시] 방금처럼 행동이나 대화가 쌓이면 사람과의 인연이 바뀐다. 아무 주민에게나 하루에 한 번 말을 걸어 인연을 조금씩 쌓을 수 있다.');
  choose('[임시] 주민에게 말을 걸어 인연이 오른 뒤, 인물 카드나 [내 정보]에서 확인해 볼까?', [
    { label: '[임시] 확인해 본다', fn: () => { P.ch6BondTut = 'talk'; } },
    { label: '[임시] 건너뛴다', fn: () => { P.ch6BondTut = 'done'; } },
  ], '나레이션');
}

/**
 * 주인공이 말을 걸어 인연이 올랐을 때 'talk' → 'check'로 넘긴다 (player/actions.ts openNormalTalk의 하루 한 번 인연).
 * 마을 일로 저절로 오르는 인연(addBond는 곳곳에서 불린다)은 치지 않으려고 말 걸기 한 곳에서만 부른다.
 */
export function onCh6BondTalk() {
  if (P.story !== 'ch6' || P.ch6BondTut !== 'talk') return;
  P.ch6BondTut = 'check';
  log('[임시] 인연이 올랐다. 이제 그 사람의 [정보] 카드나 메뉴의 [내 정보]에서 [인연]을 열어 보자.');
}

/** 인물 카드(openRecord) 또는 [내 정보](openStats)를 열었을 때 ② 인연 튜토리얼 완료 판정 */
export function onCh6BondViewed(who?: Npc | Foe): boolean {
  if (P.story !== 'ch6' || P.ch6BondTut !== 'check') return false;
  if (who && (isFoeUnit(who) || !who.met)) return false;
  P.ch6BondTut = 'done';
  say('나레이션', '[임시] 이렇게 쌓인 인연은 상대의 인물 카드와 [내 정보]에서 볼 수 있다. 인연이 깊어지면 속내를 듣거나 도움을 청할 수도 있다.');
  return true;
}

// ───────── 6장 튜토리얼: 채집 → 장인에게 팔기 → 닢 → 장터 ─────────

/**
 * 새 6장(코드 6장 전반) 채집 → 장인 판매 → 장터 구매 튜토리얼.
 * 오른팔이 살을 갉기 시작한 뒤(P.arm.bites >= 1), scholarTurn 앞에서 깨어 있는 첫 턴에 한 번만 띄운다.
 */
function startGatherTutorial(minute: number) {
  if (P.story !== 'ch6' || P.ch6GatherTut || CB || G.paused || P.gone || G.sleeping || sleepRunning() || !P.arm) return;
  if ((P.arm.bites ?? 0) < 1) return;
  if (minute < 7 * 60 || minute >= 17 * 60) return; // 가게·장인이 문을 연 낮에만 띄운다 (학자 등장 scholarTurn과 같은 시간대)
  say('나레이션', '[임시] 집 앞 밭만으로는 빠듯하다. 성 안 풀밭이나 성 밖에서 약초·섬유·풀을 맨손([E])으로 뜯어 의원이나 재봉사에게 팔면 닢을 벌 수 있다. 번 닢으로는 장터나 잡화점에서 먹을 것과 씨앗을 살 수 있다.');
  choose('[임시] 채집해서 장인에게 팔고, 번 닢으로 장터나 가게에서 물건을 사 볼까?', [
    { label: '[임시] 해 본다', fn: () => { P.ch6GatherTut = 'gather'; } },
    { label: '[임시] 건너뛴다', fn: () => { P.ch6GatherTut = 'done'; } },
  ], '나레이션');
}

/** 1단계 채집 완료 (player/gathering.ts gatherWorkTick, 팔지 않는 꽃 제외) */
export function onCh6GatherDone() {
  if (P.story !== 'ch6' || P.ch6GatherTut !== 'gather') return;
  P.ch6GatherTut = 'sell';
  log('[임시] 채집을 마쳤다. 이제 의원에게 [약초를 판다]나 재봉사에게 [섬유·풀을 판다]로 팔아 닢을 받아 보자.');
}

/** 2단계 장인에게 팔기 완료 (player/gathering.ts sellGathered) */
export function onCh6GatherSold() {
  if (P.story !== 'ch6' || P.ch6GatherTut !== 'sell') return;
  P.ch6GatherTut = 'buy';
  log('[임시] 장인에게 팔아 닢을 받았다. 이제 장터 상인이나 잡화점에서 물건을 하나 사 보자.');
}

/** 3단계 장터·가게에서 사기 완료 (ui/storePanel.ts executeEntryTrade) */
export function onCh6StoreBought(): boolean {
  if (P.story !== 'ch6' || P.ch6GatherTut !== 'buy') return false;
  P.ch6GatherTut = 'done';
  say('나레이션', '[임시] 이렇게 채집해 장인에게 팔고 번 닢으로 장터와 가게를 오갈 수 있다. 도끼나 곡괭이를 사면 나무와 광석도 캘 수 있다.');
  return true;
}

// ───────── 7장 튜토리얼: 대치 전투 본격 (숲의 왕 첫 대치) ─────────

/** 새 7장(코드 6장 후반) 숲의 왕 첫 대치 튜토리얼을 띄울 조건인지 (combat/duel.ts startDuel) */
export function ch6DuelTutEligible(foeId: FoeId | null): boolean {
  return P.story === 'ch6' && G.scholarStage === 2 && foeId === 'forestKing' && !P.ch6DuelTut && !P.gone;
}

/**
 * 숲의 왕 첫 대치 직전 안내 (대치 화면 .bt-overlay가 대화창을 덮으므로 화면을 열기 전에 끝내고 openBattle을 부른다).
 * 바로 싸우면 'done', 요령을 떠올리면 'active'로 두고 4줄 안내 뒤 대치 화면을 연다.
 */
export function startDuelTutorial(openBattle: () => void) {
  say('나레이션', '[임시] 바위산 꼭대기의 숲의 왕은 지금까지 맞선 것들과 격이 다르다.');
  choose('[임시] 맞서기 전에 대치 전투의 요령을 떠올려 볼까?', [
    {
      label: '[임시] 요령을 떠올린다',
      fn: () => {
        P.ch6DuelTut = 'active';
        say('나레이션', '[임시] ① 부위 노리기: 공격 기술을 고른 뒤 오른쪽 적 판의 [머리]·[왼팔]·[오른팔]·[다리] 단추를 누르면 그 부위를 노린다. 부위가 부서지면 적은 그 부위 공격을 못 쓴다.');
        say('나레이션', '[임시] ② 긴장 다루기: 왼쪽 판의 [긴장]이 100에 차면 몸이 굳거나 흔들린다. [방어·도주]의 [숨 고르기]나 [봉 세워 막기]로 긴장을 낮출 수 있다.');
        say('나레이션', '[임시] ③ 몸 바꾸기: [재질·기술]의 [팔을 굳혀 막기]는 다음 두 공격의 피해를 반으로 줄인다. 다만 한 번 굳힌 팔은 되돌릴 수 없다.');
        say('나레이션', '[임시] ④ 오른팔 기술: [재질·기술]의 [분사 돌진]·[팔 내려찍기]·[분사 쏘기]·[분사 비행]은 기력 대신 [오른팔] 굶주림을 써서 거리와 흐름을 바꾼다.');
        choose('[임시] 준비가 끝났다. 숲의 왕과 맞설까?', [{ label: '[임시] 맞선다', fn: openBattle }], '나레이션');
      },
    },
    {
      label: '[임시] 바로 싸운다',
      fn: () => {
        P.ch6DuelTut = 'done';
        openBattle();
      },
    },
  ], '나레이션');
}

/** 숲의 왕 대치가 끝났을 때(combat/duel.ts finishDuel) ①~④ 중 하나 이상을 썼는지 판정한다 */
export function onCh6DuelFinished(b: Battle): boolean {
  if (P.story !== 'ch6' || P.ch6DuelTut !== 'active' || b.foe.id !== 'forestKing') return false;
  const used = b.usedActs ?? [];
  const learned = used.some(({ id, part }) =>
    (HERO_SKILLS[id]?.aim && part !== 'torso')
    || id === 'breathe'
    || id === 'guard'
    || id === 'harden'
    || id === 'hardenedStrike'
    || ARM_SKILLS.has(id),
  );
  if (!learned) return false;
  P.ch6DuelTut = 'done';
  log('[임시] 숲의 왕과의 대치에서 부위 노리기·긴장 다루기·몸 바꾸기·오른팔 기술 가운데 하나를 실전에 써 보았다.');
  return true;
}

// ───────── 8장 튜토리얼: 아침 소문 · 꽃 선물 · 연대기 ─────────

/**
 * 새 8장(코드 6장, 약을 먹인 뒤) 아침 소문·꽃 선물·연대기 튜토리얼.
 * 약을 먹인 다음 날 이후 첫 깨어 있는 낮(7~17시) 턴에 한 번만 띄운다.
 * 6장 채집 튜토리얼이 진행 중이면 끝날 때까지 기다린다.
 */
export function startMindTutorial(minute: number) {
  if (P.story !== 'ch6' || P.ch6MindTut || CB || G.paused || P.gone || G.sleeping || sleepRunning() || !P.arm?.potion) return;
  if (dialogOpen()) return; // 같은 턴에 다른 튜토리얼·대화가 떠 있으면 다음 턴으로 미룬다
  if (P.potionDay === undefined || dayOf() <= P.potionDay) return;
  if (minute < 7 * 60 || minute >= 17 * 60) return;
  if (P.ch6GatherTut && P.ch6GatherTut !== 'done') return;
  const winter = seasonOf(dayOf()) === '겨울';
  const giftHint = winter
    ? '겨울이라 꽃이 시들었으니 가진 물건 가운데 하나를 주민에게 선물해 보자.'
    : '성 밖이나 풀밭에서 꺾은 꽃을 주민에게 선물해 보자.';
  say('나레이션', `[임시] 오른팔이 가라앉은 뒤부터 마을의 하루도 다시 눈에 들어온다. 주민 둘이 나누는 대화를 가까이서 엿들으면 마을 소문을 들을 수 있고, ${giftHint} 들은 일과 마을의 큰 흐름은 [연대기] 탭에 차곡차곡 쌓인다.`);
  choose('[임시] 마을 소문 듣기, 선물 건네기, [연대기] 열어 보기를 차례없이 하나씩 해 볼까?', [
    { label: '[임시] 해 본다', fn: () => { P.ch6MindTut = {}; } },
    { label: '[임시] 건너뛴다', fn: () => { P.ch6MindTut = { done: true }; } },
  ], '나레이션');
}

function completeMindStep(key: 'gossip' | 'flower' | 'chronicle', msg: string): boolean {
  if (P.story !== 'ch6' || !P.ch6MindTut || P.ch6MindTut.done || P.ch6MindTut[key]) return false;
  P.ch6MindTut[key] = true;
  log(msg);
  if (P.ch6MindTut.gossip && P.ch6MindTut.flower && P.ch6MindTut.chronicle) {
    P.ch6MindTut.done = true;
    say('나레이션', '[임시] 아침 소문과 엿듣기, 선물, [연대기]까지 모두 살펴보았다. 마을 사람들이 겪는 일은 이렇게 서로 이어져 흘러간다.');
  }
  return true;
}

/** ① 아침 한마디(village/npcCare.ts) 또는 엿듣기(village/rumor.ts overhearRumor)로 소문을 들었을 때 */
export const onCh6MindGossip = () =>
  completeMindStep('gossip', '[임시] 마을 소문을 들었다. 아침에 아는 사람 곁을 스치거나 주민끼리의 말을 엿들으면 이렇게 소식이 들어온다.');

/** ② 주민에게 꽃(겨울에는 아무 선물)을 건넸을 때 (player/actions.ts openGiftMenu) */
export const onCh6MindFlower = () =>
  completeMindStep('flower', '[임시] 주민에게 선물을 건넸다. 좋아하는 물건을 자주 챙겨 주면 인연이 더 빨리 깊어진다.');

/** ③ [연대기] 창을 열었을 때 (ui/panels.ts openChronicle) */
export const onCh6MindChronicle = () =>
  completeMindStep('chronicle', '[임시] [연대기]를 열어 마을에 쌓인 큰일을 살펴보았다.');

/** 5~8장(ch6) [목표] 튜토리얼 안내 (ui/objective.ts). 해당 없으면 null */
export function ch6TutorialObjective(): { title: string; next: string; detail: string } | null {
  if (P.story !== 'ch6') return null;
  if (P.ch6DuelTut === 'active') {
    return {
      title: '[임시] 숲의 왕 대치 요령 써 보기',
      next: '[임시] 숲의 왕과 맞서 부위 노리기·긴장 다루기·오른팔 기술 중 하나를 써 본다',
      detail: '[임시] 오른쪽 적 부위 단추, [방어·도주]의 [숨 고르기]·[봉 세워 막기], [재질·기술]의 오른팔 기술 가운데 하나를 쓰면 끝난다.',
    };
  }
  if (P.ch6MindTut && !P.ch6MindTut.done) {
    const winter = seasonOf(dayOf()) === '겨울';
    const left: string[] = [];
    const hints: string[] = [];
    if (!P.ch6MindTut.gossip) {
      left.push('소문 듣기');
      hints.push('주민 둘이 나누는 대화를 가까이(2칸 안)서 엿듣는다');
    }
    if (!P.ch6MindTut.flower) {
      left.push(winter ? '선물 건네기' : '꽃 선물하기');
      hints.push(winter ? '주민에게 말을 걸어 [선물한다]로 물건 하나를 건넨다' : '주민에게 말을 걸어 [선물한다]로 꽃을 건넨다');
    }
    if (!P.ch6MindTut.chronicle) {
      left.push('[연대기] 열기');
      hints.push('메뉴의 [내 정보]·[기록]·[소지품] 위 [연대기] 탭을 누른다');
    }
    return {
      title: '[임시] 마을 소문·선물·연대기 살피기',
      next: `[임시] 남은 일: ${left.join(', ')}`,
      detail: `[임시] ${hints.join(' / ')}`,
    };
  }
  if (P.ch6GatherTut === 'gather') {
    return {
      title: '[임시] 맨손으로 재료 채집하기',
      next: '[임시] 성 안이나 성 밖에서 약초·섬유·풀을 바라보고 [E]로 뜯는다',
      detail: '[임시] 꽃은 팔 수 없다. 약초는 의원이, 섬유와 풀은 재봉사가 사 준다.',
    };
  }
  if (P.ch6GatherTut === 'sell') {
    return {
      title: '[임시] 장인에게 채집물 팔기',
      next: '[임시] 의원이나 재봉사에게 말을 걸어 채집한 재료를 판다',
      detail: '[임시] 의원에게 [약초를 판다], 재봉사에게 [섬유·풀을 판다]를 고른다.',
    };
  }
  if (P.ch6GatherTut === 'buy') {
    return {
      title: '[임시] 장터나 가게에서 물건 사기',
      next: '[임시] 장터 상인이나 잡화점에서 [사기]로 물건 하나를 산다',
      detail: '[임시] 번 닢으로 씨앗이나 먹을 것을 살 수 있다.',
    };
  }
  if (P.ch6BondTut === 'talk') {
    return {
      title: '[임시] 주민에게 말을 걸어 인연 쌓기',
      next: '[임시] 아무 주민에게나 말을 걸어 인연을 올린다',
      detail: '[임시] 주민을 향해 [말 걸기]를 누르면 하루 한 번 인연이 오른다.',
    };
  }
  if (P.ch6BondTut === 'check') {
    return {
      title: '[임시] 인연 확인하기',
      next: '[임시] 주민을 눌러 [정보] 카드를 보거나 [내 정보]를 연다',
      detail: '[임시] 인물 카드나 메뉴의 [내 정보] [인연] 줄에서 오른 인연을 확인할 수 있다.',
    };
  }
  if (P.ch6WeatherTut === 'active') {
    return {
      title: '[임시] 오늘 날씨에 맞춰 밭 돌보기',
      next: '[임시] 집 앞 밭에서 괭이·씨앗·물뿌리개·낫 중 하나를 써 본다',
      detail: '[임시] 왼쪽 위에서 계절과 날씨를 보고 집 앞 밭에 나가 일 한 번 해 본다.',
    };
  }
  return null;
}

// ───────── 본편으로 (world.ts 새해 자정) ─────────

export function endPrologue() {
  if (P.story !== 'ch6') return;
  if (P.ch6WeatherTut === 'active') P.ch6WeatherTut = 'done';
  if (P.ch6BondTut && P.ch6BondTut !== 'done') P.ch6BondTut = 'done';
  if (P.ch6GatherTut && P.ch6GatherTut !== 'done') P.ch6GatherTut = 'done';
  if (P.ch6DuelTut && P.ch6DuelTut !== 'done') P.ch6DuelTut = 'done';
  if (P.ch6MindTut && !P.ch6MindTut.done) P.ch6MindTut.done = true;
  P.story = 'main';
  const name = P.arm?.name ?? '친구';
  say('나레이션', `해가 바뀌었다. 스무 살이다. 이제 주 경계를 넘을 수 있다. 오른팔의 ${J(name, '은', '는')} 오늘도 배가 고프다.`);
  say('나레이션', '프롤로그가 끝났다. 여기서부터는 네 인생이다.');
  log(`(지금 시각 ${Math.floor(hourOf())}시. 등잔주를 떠날지, 남을지는 네가 정한다.)`);
}

export function hiddenLifeTurn(day: number, minute: number) {
  armDay(minute);
  startWeatherTutorial(day, minute);
  hidingTurn(minute);
  classmateTurn(day, minute);
  claraParentsTurn(day, minute);
  startGatherTutorial(minute);
  startMindTutorial(minute);
  scholarTurn(minute);
}
